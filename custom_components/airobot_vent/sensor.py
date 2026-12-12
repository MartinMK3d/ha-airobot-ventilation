"""Sensors for Airobot."""
from __future__ import annotations

from dataclasses import dataclass

from homeassistant.components.sensor import (
    SensorDeviceClass, SensorEntity, SensorEntityDescription, SensorStateClass,
)
from homeassistant.const import (
    PERCENTAGE, REVOLUTIONS_PER_MINUTE, EntityCategory, UnitOfTemperature, UnitOfTime,
    UnitOfVolumeFlowRate,
)

from .const import AUTO_DRIVERS, REASONS, UNIT_PPM, UNIT_UG_M3
from .entity import AirobotEntity

T, RH, MEAS = SensorDeviceClass.TEMPERATURE, SensorDeviceClass.HUMIDITY, SensorStateClass.MEASUREMENT
DIAG = EntityCategory.DIAGNOSTIC
FLOW = UnitOfVolumeFlowRate.CUBIC_METERS_PER_HOUR


@dataclass(frozen=True, kw_only=True)
class AirobotSensorDescription(SensorEntityDescription):
    optional: bool = False  # skip entity if value is None at setup (sensor not fitted)
    requires: str | None = None  # optional register block the unit must have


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
    D(key="co2", device_class=SensorDeviceClass.CO2, native_unit_of_measurement=UNIT_PPM, state_class=MEAS),
    D(key="voc", state_class=MEAS, icon="mdi:chemical-weapon", optional=True),
    D(key="pm25", device_class=SensorDeviceClass.PM25, native_unit_of_measurement=UNIT_UG_M3, state_class=MEAS, optional=True),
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
    # Constant-flow units only (input registers 1051-1052)
    D(key="supply_airflow", device_class=SensorDeviceClass.VOLUME_FLOW_RATE, native_unit_of_measurement=FLOW,
      state_class=MEAS, icon="mdi:weather-windy", requires="airflow"),
    D(key="extract_airflow", device_class=SensorDeviceClass.VOLUME_FLOW_RATE, native_unit_of_measurement=FLOW,
      state_class=MEAS, icon="mdi:weather-windy", requires="airflow"),
    # Unit software 548+ (input registers 1100-1106)
    D(key="reason", device_class=SensorDeviceClass.ENUM, options=[*REASONS.values(), "other"],
      icon="mdi:information-outline", requires="reason"),
    D(key="auto_driver", device_class=SensorDeviceClass.ENUM, options=[*AUTO_DRIVERS.values(), "other"],
      icon="mdi:fan-auto", requires="reason"),
    D(key="reason_timer_s", device_class=SensorDeviceClass.DURATION, native_unit_of_measurement=UnitOfTime.SECONDS,
      icon="mdi:timer-sand", entity_category=DIAG, requires="reason"),
    D(key="requested_fan_level", state_class=MEAS, icon="mdi:fan", entity_category=DIAG, requires="reason"),
    D(key="fan_level_cap", state_class=MEAS, icon="mdi:fan-alert", entity_category=DIAG, requires="reason"),
)


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    coordinator = entry.runtime_data
    data = coordinator.data or {}
    async_add_entities(
        AirobotSensor(coordinator, d) for d in SENSORS
        if coordinator.has(d.requires) and not (d.optional and data.get(d.key) is None)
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
        data = self.coordinator.data
        if self._key == "error_code":
            return {"errors": data.get("errors", [])}
        if self._key == "reason":
            return {"code": data.get("reason_code"), "detail": data.get("reason_detail")}
        if self._key == "auto_driver":
            return {"code": data.get("auto_driver_code")}
        if self._key == "heat_recovery_efficiency":
            return {"raw": data.get("heat_recovery_raw")}
        return None
