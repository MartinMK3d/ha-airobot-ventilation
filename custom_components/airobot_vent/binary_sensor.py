"""Binary sensors for Airobot."""
from __future__ import annotations

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass, BinarySensorEntity, BinarySensorEntityDescription,
)
from homeassistant.const import EntityCategory

from .entity import AirobotEntity

PARALLEL_UPDATES = 0  # read from the coordinator

B = BinarySensorEntityDescription
BINARY_SENSORS = (
    B(key="preheater_on", device_class=BinarySensorDeviceClass.HEAT, icon="mdi:heating-coil"),
    B(key="filter_alert", device_class=BinarySensorDeviceClass.PROBLEM, icon="mdi:air-filter"),
    B(key="problem", device_class=BinarySensorDeviceClass.PROBLEM),
    B(key="server_connected", device_class=BinarySensorDeviceClass.CONNECTIVITY, entity_category=EntityCategory.DIAGNOSTIC),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    async_add_entities(AirobotBinarySensor(coordinator, d) for d in BINARY_SENSORS)


class AirobotBinarySensor(AirobotEntity, BinarySensorEntity):
    def __init__(self, coordinator, description) -> None:
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def is_on(self):
        if self._key == "problem":
            return self.coordinator.data.get("error_code", 0) != 0
        return self.coordinator.data.get(self._key)

    @property
    def extra_state_attributes(self):
        if self._key == "problem":
            return {"errors": self.coordinator.data.get("errors", [])}
        return None
