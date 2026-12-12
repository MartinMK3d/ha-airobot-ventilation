"""Base entity for Airobot."""
from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import CONF_HEAT_EXCHANGER, CONF_MODEL, DEFAULT_HEAT_EXCHANGER, DOMAIN, MODEL_UNKNOWN
from .coordinator import AirobotCoordinator


def model_name(options) -> str:
    model = options.get(CONF_MODEL, MODEL_UNKNOWN)
    exchanger = options.get(CONF_HEAT_EXCHANGER, DEFAULT_HEAT_EXCHANGER).upper()
    if model == MODEL_UNKNOWN:
        return f"Ventilation unit ({exchanger})"
    return f"Airobot {model.upper()} {exchanger}"


class AirobotEntity(CoordinatorEntity[AirobotCoordinator]):
    _attr_has_entity_name = True

    def __init__(self, coordinator: AirobotCoordinator, key: str) -> None:
        super().__init__(coordinator)
        entry = coordinator.config_entry
        self._key = key
        self._attr_unique_id = f"{entry.unique_id}_{key}"
        self._attr_translation_key = key
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.unique_id)},
            name="Airobot",
            manufacturer="Airobot",
            model=model_name(entry.options),
            sw_version=str((coordinator.data or {}).get("firmware", "")),
            configuration_url=f"http://{coordinator.client.host}",
        )
