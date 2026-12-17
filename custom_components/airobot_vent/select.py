"""Mode select for Airobot."""
from __future__ import annotations

from homeassistant.components.select import SelectEntity

from .entity import AirobotEntity

PARALLEL_UPDATES = 1  # one Modbus connection: send writes one at a time

OPTIONS = {"auto": 1, "manual": 2}


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    async_add_entities([AirobotModeSelect(entry.runtime_data)])


class AirobotModeSelect(AirobotEntity, SelectEntity):
    _attr_options = list(OPTIONS)
    _attr_icon = "mdi:fan-auto"

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator, "mode")

    @property
    def current_option(self) -> str | None:
        mode = self.coordinator.data.get("mode")
        return mode if mode in OPTIONS else None

    async def async_select_option(self, option: str) -> None:
        await self.coordinator.async_write_register(2000, OPTIONS[option], "mode", option)
