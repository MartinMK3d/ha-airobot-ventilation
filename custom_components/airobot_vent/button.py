"""Buttons for Airobot."""
from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.const import EntityCategory

from .entity import AirobotEntity


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    async_add_entities([AirobotFilterResetButton(entry.runtime_data)])


class AirobotFilterResetButton(AirobotEntity, ButtonEntity):
    _attr_icon = "mdi:air-filter"
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator, "filter_reset")

    async def async_press(self) -> None:
        await self.coordinator.async_write_register(2018, 0, "filter_elapsed_h", 0)
