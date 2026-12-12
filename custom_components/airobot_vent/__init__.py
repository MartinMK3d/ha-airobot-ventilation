"""Airobot ventilation unit integration (Modbus TCP)."""
from __future__ import annotations

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_HOST, CONF_PORT, Platform
from homeassistant.core import HomeAssistant

from .const import CONF_UNIT_ID
from .coordinator import AirobotCoordinator
from .modbus import AirobotModbusClient

PLATFORMS = [
    Platform.SENSOR, Platform.BINARY_SENSOR, Platform.SELECT,
    Platform.NUMBER, Platform.SWITCH, Platform.BUTTON,
]

type AirobotConfigEntry = ConfigEntry[AirobotCoordinator]


async def async_setup_entry(hass: HomeAssistant, entry: AirobotConfigEntry) -> bool:
    client = AirobotModbusClient(
        entry.data[CONF_HOST], entry.data[CONF_PORT], entry.data[CONF_UNIT_ID]
    )
    coordinator = AirobotCoordinator(hass, client)
    await coordinator.async_probe()
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def _async_options_updated(hass: HomeAssistant, entry: AirobotConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: AirobotConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
