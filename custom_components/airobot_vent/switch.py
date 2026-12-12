"""Switches for Airobot (coils)."""
from __future__ import annotations

from dataclasses import dataclass

from homeassistant.components.switch import SwitchEntity, SwitchEntityDescription
from homeassistant.const import EntityCategory

from .entity import AirobotEntity


@dataclass(frozen=True, kw_only=True)
class AirobotSwitchDescription(SwitchEntityDescription):
    coil: int


S = AirobotSwitchDescription
SWITCHES = (
    S(key="power_on", coil=4000, icon="mdi:power"),
    S(key="boost_on", coil=4004, icon="mdi:rocket-launch"),
    S(key="fireplace_on", coil=4005, icon="mdi:fireplace"),
    S(key="humidity_boost", coil=4027, icon="mdi:water-percent-alert", entity_category=EntityCategory.CONFIG),
    S(key="presence_detection", coil=4034, icon="mdi:account-search", entity_category=EntityCategory.CONFIG),
    S(key="summer_bypass_auto", coil=4003, icon="mdi:sun-snowflake-variant", entity_category=EntityCategory.CONFIG),
    S(key="smart_preheat", coil=4025, icon="mdi:radiator", entity_category=EntityCategory.CONFIG),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    async_add_entities(AirobotSwitch(entry.runtime_data, d) for d in SWITCHES)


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
