"""Base entity for Airobot."""
from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import AirobotCoordinator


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
            model="Ventilation unit",
            sw_version=str((coordinator.data or {}).get("firmware", "")),
            configuration_url=f"http://{coordinator.client.host}",
        )
