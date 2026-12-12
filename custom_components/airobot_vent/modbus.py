"""Minimal asyncio Modbus TCP client for Airobot (no external deps).

The Airobot controller accepts only ONE Modbus TCP client at a time, so we
open a connection per poll, do all reads in it and close it again.
"""
from __future__ import annotations

import asyncio
import struct

# Pause between requests in one session; the datasheet asks for 100-500 ms.
REQUEST_GAP = 0.1


class AirobotModbusError(Exception):
    """Raised on communication or protocol errors."""


class AirobotModbusException(AirobotModbusError):
    """The unit answered with a Modbus exception (e.g. 02 = illegal address)."""

    def __init__(self, fc: int, code: int) -> None:
        super().__init__(f"modbus exception {code} for fc {fc}")
        self.fc = fc
        self.code = code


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
            raise AirobotModbusException(fc, body[1])
        return body

    async def _session(self, ops, optional_from: int | None = None):
        """Run a list of (fc, body) ops in one TCP session; return bodies.

        Ops from index ``optional_from`` on may fail with a Modbus exception:
        their result is then None instead of aborting the whole session.
        """
        async with self._lock:
            try:
                reader, writer = await asyncio.wait_for(
                    asyncio.open_connection(self.host, self.port), self.timeout
                )
            except (OSError, asyncio.TimeoutError) as err:
                raise AirobotModbusError(f"connect failed: {err}") from err
            try:
                out = []
                for i, (fc, body) in enumerate(ops):
                    if i:
                        await asyncio.sleep(REQUEST_GAP)
                    try:
                        out.append(await self._transact(reader, writer, fc, body))
                    except AirobotModbusException:
                        if optional_from is None or i < optional_from:
                            raise
                        out.append(None)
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

    def _decode(self, fc: int, count: int, body: bytes | None):
        if body is None:
            return None
        return self._bits(body, count) if fc in (1, 2) else self._regs(body, count)

    async def read(self, required: list[tuple[int, int, int]], optional: list[tuple[int, int, int]] | None = None):
        """Read (fc, start, count) blocks in one session.

        Required blocks raise on any error; optional blocks give None when the
        unit answers with a Modbus exception.
        """
        optional = optional or []
        blocks = [*required, *optional]
        bodies = await self._session(
            [(fc, struct.pack(">HH", start, count)) for fc, start, count in blocks],
            optional_from=len(required),
        )
        return [self._decode(fc, count, b) for (fc, _s, count), b in zip(blocks, bodies)]

    async def read_blocks(self, ir: tuple[int, int], hr: tuple[int, int], co: tuple[int, int]):
        return await self.read([(4, *ir), (3, *hr), (1, *co)])

    async def read_input(self, address: int, count: int) -> list[int]:
        (body,) = await self._session([(4, struct.pack(">HH", address, count))])
        return self._regs(body, count)

    async def write_register(self, address: int, value: int) -> None:
        await self._session([(6, struct.pack(">HH", address, value & 0xFFFF))])

    async def write_coil(self, address: int, on: bool) -> None:
        await self._session([(5, struct.pack(">HH", address, 0xFF00 if on else 0x0000))])
