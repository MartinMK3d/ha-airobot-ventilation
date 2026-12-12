"""Sensors for Airobot."""
from __future__ import annotations

from dataclasses import dataclass

from homeassistant.components.sensor import (
    SensorDeviceClass, SensorEntity, SensorEntityDescription, SensorStateClass,
)
from homeassistant.const import (
    CONCENTRATION_MICROGRAMS_PER_CUBIC_METER, CONCENTRATION_PARTS_PER_MILLION,
    PERCENTAGE, REVOLUTIONS_PER_MINUTE, EntityCategory, UnitOfTemperature, UnitOfTime,
)

from .entity import AirobotEntity

T, RH, MEAS = SensorDeviceClass.TEMPERATURE, SensorDeviceClass.HUMIDITY, SensorStateClass.MEASUREMENT
DIAG = EntityCategory.DIAGNOSTIC


@dataclass(frozen=True, kw_only=True)
class AirobotSensorDescription(SensorEntityDescription):
    optional: bool = False  # skip entity if value is None at setup (sensor not fitted)


D = AirobotSensorDescription
SENSORS: tuple[AirobotSensorDescription, ...] = (
    D(key="outside_temp", device_class=T, native_unit_of_measurement=UnitOfTemperature.CELSIUS, state_class=MEAS),
    D(key="supply_temp", device_class=T, native_unit_of_measurement=UnitOfTemperature.CELSIUS, state_class=MEAS),
    D(key="extract_temp", device_class=T, native_unit_of_measurement=UnitOfTemperature.CELSIUS, state_class=MEAS),
    D(key="exhaust_temp", device_class=T, native_unit_of_measurement=UnitOfTemperature.CELSIUS, state_class=MEAS),
    D(key="extra_temp", device_class=T, native_unit_of_measurement=UnitOfTemperature.CELSIUS, state_class=MEAS, optional=True),
    D(key="outside_humidity", device_class=RH, native_unit_of_measurement=PERCENTAGE, state_class=MEAS),
    D(key="supply_humidity", device_class=RH, native_unit_of_measurement=PERCENTAGE, state_class=MEAS),
    D(key="extract_humidity", device_class=RH, native_unit_of_measurement=PERCENTAGE, state_class=MEAS),
    D(key="exhaust_humidity", device_class=RH, native_unit_of_measurement=PERCENTAGE, state_class=MEAS),
    D(key="extra_humidity", device_class=RH, native_unit_of_measurement=PERCENTAGE, state_class=MEAS, optional=True),
    D(key="co2", device_class=SensorDeviceClass.CO2, native_unit_of_measurement=CONCENTRATION_PARTS_PER_MILLION, state_class=MEAS),
    D(key="voc", state_class=MEAS, icon="mdi:chemical-weapon", optional=True),
    D(key="pm25", device_class=SensorDeviceClass.PM25, native_unit_of_measurement=CONCENTRATION_MICROGRAMS_PER_CUBIC_METER, state_class=MEAS, optional=True),
    D(key="heat_recovery_efficiency", native_unit_of_measurement=PERCENTAGE, state_class=MEAS, icon="mdi:heat-wave"),
    D(key="supply_fan_level", state_class=MEAS, icon="mdi:fan-chevron-up"),
    D(key="extract_fan_level", state_class=MEAS, icon="mdi:fan-chevron-down"),
    D(key="supply_fan_rpm", native_unit_of_measurement=REVOLUTIONS_PER_MINUTE, state_class=MEAS, icon="mdi:fan"),
    D(key="extract_fan_rpm", native_unit_of_measurement=REVOLUTIONS_PER_MINUTE, state_class=MEAS, icon="mdi:fan"),
    D(key="filter_remaining_h", device_class=SensorDeviceClass.DURATION, native_unit_of_measurement=UnitOfTime.HOURS, icon="mdi:air-filter"),
    D(key="filter_elapsed_h", device_class=SensorDeviceClass.DURATION, native_unit_of_measurement=UnitOfTime.HOURS, entity_category=DIAG),
    D(key="work_time_h", device_class=SensorDeviceClass.DURATION, native_unit_of_measurement=UnitOfTime.HOURS, state_class=SensorStateClass.TOTAL_INCREASING, entity_category=DIAG),
    D(key="preheater_time_h", device_class=SensorDeviceClass.DURATION, native_unit_of_measurement=UnitOfTime.HOURS, state_class=SensorStateClass.TOTAL_INCREASING, entity_category=DIAG),
    D(key="error_code", icon="mdi:alert-circle-outline", entity_category=DIAG),
    D(key="firmware", entity_category=DIAG, icon="mdi:chip"),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    data = coordinator.data or {}
    async_add_entities(
        AirobotSensor(coordinator, d) for d in SENSORS
        if not (d.optional and data.get(d.key) is None)
    )


class AirobotSensor(AirobotEntity, SensorEntity):
    entity_description: AirobotSensorDescription

    def __init__(self, coordinator, description: AirobotSensorDescription) -> None:
        super().__init__(coordinator, description.key)
        self.entity_description = description

    @property
    def native_value(self):
        return self.coordinator.data.get(self._key)

    @property
    def extra_state_attributes(self):
        if self._key == "error_code":
            return {"errors": self.coordinator.data.get("errors", [])}
        return None
