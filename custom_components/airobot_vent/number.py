"""Number entities (setpoints) for Airobot."""
from __future__ import annotations

from dataclasses import dataclass

from homeassistant.components.number import NumberEntity, NumberEntityDescription, NumberMode
from homeassistant.const import PERCENTAGE, EntityCategory, UnitOfTime
from homeassistant.exceptions import HomeAssistantError

from .const import FW_NARROW_TARGETS, UNIT_PPM, UNIT_UG_M3
from .entity import AirobotEntity

PARALLEL_UPDATES = 1  # one Modbus connection: send writes one at a time


@dataclass(frozen=True, kw_only=True)
class AirobotNumberDescription(NumberEntityDescription):
    register: int
    scale: float = 1.0  # raw = value * scale
    requires: str | None = None  # optional register block the unit must have
    range_549: tuple[float, float] | None = None  # (min, max) from firmware 549 on


N = AirobotNumberDescription
CFG = EntityCategory.CONFIG
NUMBERS = (
    N(key="manual_fan_level", register=2005, native_min_value=0, native_max_value=10, native_step=1,
      mode=NumberMode.SLIDER, icon="mdi:fan"),
    N(key="target_humidity", register=2003, scale=10, native_min_value=5, native_max_value=95, native_step=1,
      native_unit_of_measurement=PERCENTAGE, mode=NumberMode.SLIDER, icon="mdi:water-percent",
      range_549=(45, 80)),
    N(key="target_co2", register=2004, native_min_value=450, native_max_value=2000, native_step=50,
      native_unit_of_measurement=UNIT_PPM, mode=NumberMode.SLIDER, icon="mdi:molecule-co2",
      range_549=(600, 1200)),
    N(key="target_voc", register=2034, native_min_value=150, native_max_value=500, native_step=10,
      mode=NumberMode.SLIDER, icon="mdi:chemical-weapon", requires="voc_target",
      range_549=(200, 400)),
    N(key="target_pm25", register=2064, native_min_value=10, native_max_value=500, native_step=5,
      native_unit_of_measurement=UNIT_UG_M3, mode=NumberMode.SLIDER, icon="mdi:blur", requires="pm_target",
      range_549=(25, 100)),
    N(key="auto_min_fan_level", register=2025, native_min_value=1, native_max_value=10, native_step=1,
      mode=NumberMode.BOX, icon="mdi:fan-chevron-down", entity_category=CFG),
    N(key="auto_max_fan_level", register=2023, native_min_value=1, native_max_value=10, native_step=1,
      mode=NumberMode.BOX, icon="mdi:fan-chevron-up", entity_category=CFG),
    N(key="bypass_min_fan_level", register=2021, native_min_value=1, native_max_value=10, native_step=1,
      mode=NumberMode.BOX, icon="mdi:sun-thermometer", entity_category=CFG),
    N(key="humidity_min_fan_level", register=2022, native_min_value=1, native_max_value=10, native_step=1,
      mode=NumberMode.BOX, icon="mdi:water-alert", entity_category=CFG),
    N(key="fireplace_fan_level", register=2007, native_min_value=0, native_max_value=10, native_step=1,
      mode=NumberMode.SLIDER, icon="mdi:fireplace", entity_category=CFG),
    N(key="boost_timeout", register=2010, scale=60, native_min_value=3, native_max_value=180, native_step=1,
      native_unit_of_measurement=UnitOfTime.MINUTES, mode=NumberMode.BOX, icon="mdi:timer-outline", entity_category=CFG),
    N(key="fireplace_timeout", register=2012, scale=60, native_min_value=3, native_max_value=180, native_step=1,
      native_unit_of_measurement=UnitOfTime.MINUTES, mode=NumberMode.BOX, icon="mdi:timer-outline", entity_category=CFG),
    N(key="filter_interval_h", register=2017, native_min_value=720, native_max_value=8760, native_step=24,
      native_unit_of_measurement=UnitOfTime.HOURS, mode=NumberMode.BOX, icon="mdi:air-filter", entity_category=CFG),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    async_add_entities(AirobotNumber(coordinator, d) for d in NUMBERS if coordinator.has(d.requires))


class AirobotNumber(AirobotEntity, NumberEntity):
    entity_description: AirobotNumberDescription

    def __init__(self, coordinator, description: AirobotNumberDescription) -> None:
        super().__init__(coordinator, description.key)
        self.entity_description = description

    def _limits(self) -> tuple[float, float]:
        """Range for the firmware the unit runs now; it can update by itself."""
        d = self.entity_description
        firmware = (self.coordinator.data or {}).get("firmware") or 0
        if d.range_549 is not None and firmware >= FW_NARROW_TARGETS:
            return d.range_549
        return d.native_min_value, d.native_max_value

    @property
    def native_min_value(self) -> float:
        return self._limits()[0]

    @property
    def native_max_value(self) -> float:
        return self._limits()[1]

    @property
    def native_value(self):
        v = self.coordinator.data.get(self._key)
        if v is None:
            return None
        # boost/fireplace timeouts are stored in seconds in coordinator data
        if self.entity_description.scale == 60:
            return round(v / 60)
        return v

    async def async_set_native_value(self, value: float) -> None:
        d = self.entity_description
        data = self.coordinator.data or {}
        if d.key == "auto_min_fan_level" and value > (data.get("auto_max_fan_level") or 10):
            raise HomeAssistantError("Minimum fan level cannot be higher than the maximum")
        if d.key == "auto_max_fan_level" and value < (data.get("auto_min_fan_level") or 0):
            raise HomeAssistantError("Maximum fan level cannot be lower than the minimum")
        raw = int(round(value * d.scale))
        local = raw if d.scale == 60 else value
        await self.coordinator.async_write_register(d.register, raw, self._key, local)
