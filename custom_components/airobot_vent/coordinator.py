"""Data coordinator for Airobot."""
from __future__ import annotations

from datetime import timedelta
import logging
import time
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryNotReady, HomeAssistantError
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import (
    AUTO_DRIVERS, CO_COUNT, CO_START, DEFAULT_SCAN_INTERVAL, DOMAIN, ERROR_FLAGS,
    HR_COUNT, HR_START, IR_COUNT, IR_START, MODES, OPTIONAL_BLOCKS,
    OPTIONAL_VALID_RANGE, REASONS,
)
from .modbus import AirobotModbusClient, AirobotModbusError

_LOGGER = logging.getLogger(__name__)


def _s16(v: int) -> int:
    return v - 0x10000 if v & 0x8000 else v


def _temp(v: int) -> float | None:
    if v in (0x7FFF, 0x8000, 0xFFFF):
        return None
    return round(_s16(v) / 10, 1)


def _rh(v: int) -> float | None:
    if v in (0x7FFF, 0xFFFF) or v > 1000:
        return None
    return round(v / 10, 1)


def _u16(v: int) -> int | None:
    return None if v == 0xFFFF else v


def _u32(regs: list[int], i: int) -> int:
    # word order verified: low word first
    return regs[i] | (regs[i + 1] << 16)


def parse(ir: list[int], hr: list[int], co: list[int]) -> dict[str, Any]:
    r = lambda a: ir[a - IR_START]  # noqa: E731
    h = lambda a: hr[a - HR_START]  # noqa: E731
    c = lambda a: bool(co[a - CO_START])  # noqa: E731

    errors = _u32(ir, 1026 - IR_START)
    pm25 = _u32(ir, 1031 - IR_START)
    filter_interval = h(2017)
    filter_elapsed = h(2018)
    efficiency = r(1034)
    return {
        "firmware": r(1000),
        "extract_temp": _temp(r(1001)),
        "supply_temp": _temp(r(1002)),
        "outside_temp": _temp(r(1003)),
        "exhaust_temp": _temp(r(1004)),
        "extra_temp": _temp(r(1005)),
        "extract_humidity": _rh(r(1006)),
        "supply_humidity": _rh(r(1007)),
        "outside_humidity": _rh(r(1008)),
        "exhaust_humidity": _rh(r(1009)),
        "extra_humidity": _rh(r(1010)),
        "co2": _u16(r(1011)),
        "supply_fan_level": r(1014),
        "extract_fan_level": r(1015),
        "supply_fan_rpm": r(1016),
        "extract_fan_rpm": r(1017),
        "work_time_h": round(_u32(ir, 1018 - IR_START) / 3_600_000, 1),
        "preheater_time_h": round(_u32(ir, 1020 - IR_START) / 3_600_000, 1),
        "preheater_ms": _u32(ir, 1020 - IR_START),
        "error_code": errors,
        "errors": [name for bit, name in ERROR_FLAGS.items() if errors & bit],
        "server_connected": bool(r(1028)),
        "voc": _u16(r(1029)),
        "pm25": None if pm25 == 0xFFFFFFFF else pm25,
        # The unit reports 0 while the bypass is open: no heat is recovered.
        "heat_recovery_efficiency": efficiency,
        "mode_raw": h(2000),
        "mode": MODES.get(h(2000), str(h(2000))),
        "target_humidity": round(h(2003) / 10, 1),
        "target_co2": h(2004),
        "manual_fan_level": h(2005),
        "fireplace_fan_level": h(2007),
        "settings_flags": h(2009),
        "boost_timeout": h(2010),
        "fireplace_timeout": h(2012),
        "ui_flags": h(2014),
        "ui_flags1": h(2015),
        "filter_interval_h": filter_interval,
        "filter_elapsed_h": filter_elapsed,
        "filter_remaining_h": filter_interval - filter_elapsed,
        "auto_min_fan_level": h(2025),
        "auto_max_fan_level": h(2023),
        "bypass_min_fan_level": h(2021),
        "humidity_min_fan_level": h(2022),
        "summer_bypass_auto": c(4003),
        "smart_preheat": c(4025),
        "humidity_boost": c(4027),
        "voc_control": c(4030),
        "pm_control": c(4031),
        "presence_detection": c(4034),
        "power_on": c(4000),
        "boost_on": c(4004),
        "fireplace_on": c(4005),
        "filter_alert": c(4020),
        "modbus_tcp_on": c(4036),
    }


def parse_optional(blocks: dict[str, list[int] | None]) -> dict[str, Any]:
    """Values from the optional blocks; a missing block gives no keys."""
    out: dict[str, Any] = {}
    if (v := blocks.get("airflow")) is not None:
        out["supply_airflow"] = _u16(v[0])
        out["extract_airflow"] = _u16(v[1])
    if (v := blocks.get("reason")) is not None:
        out["reason_code"] = v[0]
        out["reason"] = REASONS.get(v[0], "other")
        out["reason_detail"] = _u32(v, 1)
        out["reason_timer_s"] = v[3]
        out["auto_driver_code"] = v[4]
        out["auto_driver"] = AUTO_DRIVERS.get(v[4], "other")
        out["requested_fan_level"] = v[5]
        out["fan_level_cap"] = v[6]
    if (v := blocks.get("voc_target")) is not None:
        out["target_voc"] = v[0]
    if (v := blocks.get("pm_target")) is not None:
        out["target_pm25"] = v[0]
    return out


def _block_ok(key: str, values: list[int] | None) -> bool:
    if values is None:
        return False
    if (rng := OPTIONAL_VALID_RANGE.get(key)) is not None:
        return all(rng[0] <= v <= rng[1] for v in values)
    return True


class AirobotCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    def __init__(
        self, hass: HomeAssistant, client: AirobotModbusClient,
        scan_interval: int = DEFAULT_SCAN_INTERVAL,
    ) -> None:
        super().__init__(
            hass, _LOGGER, name=DOMAIN,
            update_interval=timedelta(seconds=scan_interval),
        )
        self.scan_interval = scan_interval
        self.client = client
        # Optional blocks the unit answered at setup; filled by async_probe().
        self.capabilities: dict[str, bool] = {}
        self.probe_raw: dict[str, list[int] | None] = {}
        # The unit has no 'preheater on' flag, only a run-time counter.
        self._ph_prev: int | None = None
        self._ph_hold_until = 0.0

    async def async_probe(self) -> None:
        """Find out once which optional register blocks this unit has.

        A block the unit does not have is a normal answer. Without any answer
        setup must be retried: the entities are only created during setup.
        """
        keys = list(OPTIONAL_BLOCKS)
        try:
            results = await self.client.read([], [OPTIONAL_BLOCKS[k] for k in keys])
        except AirobotModbusError as err:
            raise ConfigEntryNotReady(f"Airobot probe failed: {err}") from err
        self.probe_raw = dict(zip(keys, results))
        self.capabilities = {k: _block_ok(k, v) for k, v in self.probe_raw.items()}
        _LOGGER.info("Airobot optional registers: %s (raw %s)", self.capabilities, self.probe_raw)

    async def async_write_register(self, address: int, value: int, key: str | None = None, local=None) -> None:
        try:
            await self.client.write_register(address, value)
        except AirobotModbusError as err:
            raise HomeAssistantError(f"Airobot write failed: {err}") from err
        if key is not None and self.data is not None:
            self.async_set_updated_data({**self.data, key: local if local is not None else value})
        await self.async_request_refresh()

    def _with_preheater(self, data: dict[str, Any]) -> dict[str, Any]:
        """Preheater counts as on while its run-time counter keeps growing."""
        now = time.monotonic()
        ms = data["preheater_ms"]
        if self._ph_prev is not None and ms > self._ph_prev:
            # Hold for three polls so a short gap between counts does not flicker.
            self._ph_hold_until = now + 3 * self.scan_interval
        self._ph_prev = ms
        data["preheater_on"] = now < self._ph_hold_until
        return data

    def has(self, capability: str | None) -> bool:
        """True when the entity needs no optional block or the unit has it."""
        return capability is None or self.capabilities.get(capability, False)

    async def async_write_coil(self, address: int, on: bool, key: str | None = None, retry: bool = True) -> None:
        try:
            await self.client.write_coil(address, on, retry)
        except AirobotModbusError as err:
            raise HomeAssistantError(f"Airobot write failed: {err}") from err
        if key is not None and self.data is not None:
            self.async_set_updated_data({**self.data, key: on})
        await self.async_request_refresh()

    async def _async_update_data(self) -> dict[str, Any]:
        opt_keys = [k for k, ok in self.capabilities.items() if ok]
        try:
            ir, hr, co, *opt = await self.client.read(
                [(4, IR_START, IR_COUNT), (3, HR_START, HR_COUNT), (1, CO_START, CO_COUNT)],
                [OPTIONAL_BLOCKS[k] for k in opt_keys],
            )
        except AirobotModbusError as err:
            raise UpdateFailed(f"Airobot read failed: {err}") from err
        return self._with_preheater(
            {**parse(ir, hr, co), **parse_optional(dict(zip(opt_keys, opt)))}
        )
