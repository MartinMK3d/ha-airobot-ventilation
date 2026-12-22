"""Buttons for Airobot."""
from __future__ import annotations

from homeassistant.components.button import ButtonDeviceClass, ButtonEntity
from homeassistant.const import EntityCategory

from .entity import AirobotEntity

PARALLEL_UPDATES = 1  # one Modbus connection: send writes one at a time


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    async_add_entities([AirobotFilterResetButton(coordinator), AirobotRestartButton(coordinator)])


class AirobotFilterResetButton(AirobotEntity, ButtonEntity):
    _attr_icon = "mdi:air-filter"
    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator, "filter_reset")

    async def async_press(self) -> None:
        await self.coordinator.async_write_register(2018, 0, "filter_elapsed_h", 0)


class AirobotRestartButton(AirobotEntity, ButtonEntity):
    """Coil 4006 REBOOT. The unit restarts and runs its fan check (up to 2 min)."""

    _attr_device_class = ButtonDeviceClass.RESTART
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator) -> None:
        super().__init__(coordinator, "restart")

    async def async_press(self) -> None:
        await self.coordinator.async_write_coil(4006, True, retry=False)
