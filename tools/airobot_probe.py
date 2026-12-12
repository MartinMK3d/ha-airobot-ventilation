#!/usr/bin/env python3
"""Read-only Modbus TCP probe for Airobot ventilation units.

Needs only Python 3.8+ (no extra packages).

Usage:
    python3 airobot_probe.py 192.168.x.x            # port 502, unit 1
    python3 airobot_probe.py 192.168.x.x --unit 1 --port 502

The script NEVER writes to the unit. It tries:
  * registers 1000..1035 with both FC03 (holding) and FC04 (input)
  * holding registers 2000..2018 (FC03)
  * coils 4000..4036 (FC01)
  * both address 1000 and 999, to detect an address offset
Note: the unit accepts one Modbus TCP client at a time - stop other clients first.
"""
import argparse
import socket
import struct

_tid = 0


def _request(sock, unit, fc, addr, count):
    global _tid
    _tid = (_tid + 1) & 0xFFFF
    pdu = struct.pack(">BHH", fc, addr, count)
    mbap = struct.pack(">HHHB", _tid, 0, len(pdu) + 1, unit)
    sock.sendall(mbap + pdu)
    hdr = _recv_exact(sock, 7)
    tid, _pid, length, _unit = struct.unpack(">HHHB", hdr)
    body = _recv_exact(sock, length - 1)
    if tid != _tid:
        raise IOError(f"transaction id mismatch {tid} != {_tid}")
    rfc = body[0]
    if rfc & 0x80:
        codes = {1: "ILLEGAL FUNCTION", 2: "ILLEGAL DATA ADDRESS", 3: "ILLEGAL DATA VALUE", 4: "DEVICE FAILURE"}
        raise IOError(f"Modbus exception {body[1]} ({codes.get(body[1], '?')})")
    bytecount = body[1]
    return body[2 : 2 + bytecount]


def _recv_exact(sock, n):
    buf = b""
    while len(buf) < n:
        chunk = sock.recv(n - len(buf))
        if not chunk:
            raise IOError("connection closed")
        buf += chunk
    return buf


def read_regs(sock, unit, fc, addr, count):
    data = _request(sock, unit, fc, addr, count)
    return list(struct.unpack(f">{count}H", data))


def read_coils(sock, unit, addr, count):
    data = _request(sock, unit, 1, addr, count)
    return [(data[i // 8] >> (i % 8)) & 1 for i in range(count)]


def s16(v):
    return v - 0x10000 if v & 0x8000 else v


INPUT_MAP = {
    1000: "Firmware",
    1001: "Extract temp (x0.1?)",
    1002: "Supply temp (x0.1?)",
    1003: "Outside temp (x0.1?)",
    1004: "Exhaust temp (x0.1?)",
    1005: "Extra temp (x0.1?)",
    1006: "Extract RH (x0.1?)",
    1007: "Supply RH (x0.1?)",
    1008: "Outside RH (x0.1?)",
    1009: "Exhaust RH (x0.1?)",
    1010: "Extra RH (x0.1?)",
    1011: "CO2 ppm",
    1014: "Supply fan level",
    1015: "Extract fan level",
    1016: "Supply fan RPM",
    1017: "Extract fan RPM",
    1018: "Work time ms (32bit, 1018-1019)",
    1020: "Preheater time ms (32bit, 1020-1021)",
    1026: "Error flags (32bit, 1026-1027)",
    1028: "Server connected",
    1029: "VOC index",
    1031: "PM2.5 (32bit?, 1031-1032)",
    1034: "Heat recovery eff %",
}

HOLD_MAP = {
    2000: "Working mode (1 auto, 2 manual)",
    2003: "Wish humidity (x0.1?)",
    2004: "Wish CO2",
    2005: "Manual fan level",
    2007: "Fireplace fan level",
    2009: "Settings flags",
    2010: "Boost timeout s",
    2012: "Fireplace timeout s",
    2014: "UI flags",
    2015: "UI flags1",
    2017: "Filter interval h",
    2018: "Filter elapsed",
}

COIL_MAP = {
    4000: "POWER_ON",
    4004: "BOOST_ON",
    4005: "OVERPRESSURE_ON",
    4006: "REBOOT",
    4020: "FILTER_ALERT",
    4036: "MODBUS_ON",
}


def dump(title, start, values, names):
    print(f"\n=== {title} ===")
    for i, v in enumerate(values):
        a = start + i
        name = names.get(a, "")
        nxt = values[i + 1] if i + 1 < len(values) else None
        extra = ""
        if nxt is not None and ("32bit" in name):
            extra = f"  hi-lo={(v << 16) | nxt}  lo-hi={(nxt << 16) | v}"
        print(f"{a:5d}  raw={v:6d}  s16={s16(v):6d}  hex=0x{v:04X}  {name}{extra}")


def try_block(sock, unit, label, fn):
    try:
        return fn()
    except Exception as e:  # noqa: BLE001
        print(f"\n--- {label}: {e}")
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("host")
    ap.add_argument("--port", type=int, default=502)
    ap.add_argument("--unit", type=int, default=1)
    ap.add_argument("--timeout", type=float, default=3.0)
    a = ap.parse_args()

    sock = socket.create_connection((a.host, a.port), timeout=a.timeout)
    sock.settimeout(a.timeout)
    print(f"Connected to {a.host}:{a.port}, unit {a.unit}")

    for offset in (0, -1):
        tag = "address as documented" if offset == 0 else "address -1 (offset)"
        for fc, fcname in ((4, "FC04 input"), (3, "FC03 holding")):
            start = 1000 + offset
            vals = try_block(sock, a.unit, f"{fcname} 1000..1035 [{tag}]",
                             lambda: read_regs(sock, a.unit, fc, start, 36))
            if vals:
                dump(f"{fcname} 1000..1035 [{tag}]", 1000, vals, INPUT_MAP)

        vals = try_block(sock, a.unit, f"FC03 2000..2018 [{tag}]",
                         lambda: read_regs(sock, a.unit, 3, 2000 + offset, 19))
        if vals:
            dump(f"FC03 holding 2000..2018 [{tag}]", 2000, vals, HOLD_MAP)

        vals = try_block(sock, a.unit, f"FC01 coils 4000..4036 [{tag}]",
                         lambda: read_coils(sock, a.unit, 4000 + offset, 37))
        if vals:
            print(f"\n=== FC01 coils 4000..4036 [{tag}] ===")
            for i, v in enumerate(vals):
                if (4000 + i) in COIL_MAP or v:
                    print(f"{4000 + i:5d}  {v}  {COIL_MAP.get(4000 + i, '')}")

    sock.close()


if __name__ == "__main__":
    main()
