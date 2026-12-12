"""Minimal asyncio Modbus TCP client for Airobot (no external deps).

The Airobot controller accepts only ONE Modbus TCP client at a time, so we
open a connection per poll, do all reads in it and close it again.
"""
from __future__ import annotations

import asyncio
import struct


class AirobotModbusError(Exception):
    """Raised on communication or protocol errors."""


class AirobotModbusClient:
    def __init__(self, host: str, port: int, unit_id: int, timeout: float = 5.0) -> None:
        self.host = host
        self.port = port
        self.unit_id = unit_id
        self.timeout = timeout
        self._lock = asyncio.Lock()
        self._tid = 0

    async def _transact(self, reader, writer, fc: int, pdu_body: bytes) -> bytes:
        self._tid = (self._tid + 1) & 0xFFFF
        pdu = bytes([fc]) + pdu_body
        writer.write(struct.pack(">HHHB", self._tid, 0, len(pdu) + 1, self.unit_id) + pdu)
        await writer.drain()
        hdr = await asyncio.wait_for(reader.readexactly(7), self.timeout)
        tid, _pid, length, _unit = struct.unpack(">HHHB", hdr)
        body = await asyncio.wait_for(reader.readexactly(length - 1), self.timeout)
        if tid != self._tid:
            raise AirobotModbusError(f"transaction id mismatch {tid} != {self._tid}")
        if body[0] & 0x80:
            raise AirobotModbusError(f"modbus exception {body[1]} for fc {fc}")
        return body

    async def _session(self, ops):
        """Run a list of (fc, body) ops in one TCP session; return bodies."""
        async with self._lock:
            try:
                reader, writer = await asyncio.wait_for(
                    asyncio.open_connection(self.host, self.port), self.timeout
                )
            except (OSError, asyncio.TimeoutError) as err:
                raise AirobotModbusError(f"connect failed: {err}") from err
            try:
                out = []
                for fc, body in ops:
                    out.append(await self._transact(reader, writer, fc, body))
                return out
            except (OSError, asyncio.TimeoutError, asyncio.IncompleteReadError) as err:
                raise AirobotModbusError(f"io error: {err}") from err
            finally:
                writer.close()
                try:
                    await writer.wait_closed()
                except Exception:  # noqa: BLE001
                    pass

    @staticmethod
    def _regs(body: bytes, count: int) -> list[int]:
        return list(struct.unpack(f">{count}H", body[2 : 2 + 2 * count]))

    @staticmethod
    def _bits(body: bytes, count: int) -> list[int]:
        data = body[2:]
        return [(data[i // 8] >> (i % 8)) & 1 for i in range(count)]

    async def read_blocks(self, ir: tuple[int, int], hr: tuple[int, int], co: tuple[int, int]):
        b_ir, b_hr, b_co = await self._session(
            [
                (4, struct.pack(">HH", *ir)),
                (3, struct.pack(">HH", *hr)),
                (1, struct.pack(">HH", *co)),
            ]
        )
        return self._regs(b_ir, ir[1]), self._regs(b_hr, hr[1]), self._bits(b_co, co[1])

    async def read_input(self, address: int, count: int) -> list[int]:
        (body,) = await self._session([(4, struct.pack(">HH", address, count))])
        return self._regs(body, count)

    async def write_register(self, address: int, value: int) -> None:
        await self._session([(6, struct.pack(">HH", address, value & 0xFFFF))])

    async def write_coil(self, address: int, on: bool) -> None:
        await self._session([(5, struct.pack(">HH", address, 0xFF00 if on else 0x0000))])
