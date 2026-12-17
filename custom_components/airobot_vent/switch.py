"""Switches for Airobot (coils)."""
from __future__ import annotations

from dataclasses import dataclass

from homeassistant.components.switch import SwitchEntity, SwitchEntityDescription
from homeassistant.const import EntityCategory

from .entity import AirobotEntity

PARALLEL_UPDATES = 1  # one Modbus connection: send writes one at a time


@dataclass(frozen=True, kw_only=True)
class AirobotSwitchDescription(SwitchEntityDescription):
    coil: int
    requires: str | None = None  # optional register block the unit must have


S = AirobotSwitchDescription
CFG = EntityCategory.CONFIG
SWITCHES = (
    S(key="power_on", coil=4000, icon="mdi:power"),
    S(key="boost_on", coil=4004, icon="mdi:rocket-launch"),
    S(key="fireplace_on", coil=4005, icon="mdi:fireplace"),
    # 4027 HUMIDITYCONTROLENABLE: humidity setpoint control (key kept for entity IDs)
    S(key="humidity_boost", coil=4027, icon="mdi:water-percent-alert", entity_category=CFG),
    S(key="voc_control", coil=4030, icon="mdi:chemical-weapon", entity_category=CFG, requires="voc_target"),
    S(key="pm_control", coil=4031, icon="mdi:blur", entity_category=CFG, requires="pm_target"),
    S(key="presence_detection", coil=4034, icon="mdi:account-search", entity_category=CFG),
    S(key="summer_bypass_auto", coil=4003, icon="mdi:sun-snowflake-variant", entity_category=CFG),
    S(key="smart_preheat", coil=4025, icon="mdi:radiator", entity_category=CFG),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    async_add_entities(AirobotSwitch(coordinator, d) for d in SWITCHES if coordinator.has(d.requires))


class AirobotSwitch(AirobotEntity, SwitchEntity):
    entity_description: AirobotSwitchDescription

    def __init__(self, coordinator, description: AirobotSwitchDescription) -> None:
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def is_on(self):
        return self.coordinator.data.get(self._key)

    async def async_turn_on(self, **kwargs) -> None:
        await self.coordinator.async_write_coil(self.entity_description.coil, True, self._key)

    async def async_turn_off(self, **kwargs) -> None:
        await self.coordinator.async_write_coil(self.entity_description.coil, False, self._key)
