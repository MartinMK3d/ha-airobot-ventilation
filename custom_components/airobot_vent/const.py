"""Constants for the Airobot ventilation integration."""

DOMAIN = "airobot_vent"

CONF_UNIT_ID = "unit_id"
CONF_MODEL = "model"
CONF_HEAT_EXCHANGER = "heat_exchanger"

DEFAULT_PORT = 502
DEFAULT_UNIT_ID = 1
CONF_SCAN_INTERVAL = "scan_interval"
DEFAULT_SCAN_INTERVAL = 30  # seconds
MIN_SCAN_INTERVAL = 10
MAX_SCAN_INTERVAL = 300

# Register blocks verified against firmware 527 (2026-12-11)
IR_START, IR_COUNT = 1000, 36   # FC04 input registers 1000..1035
HR_START, HR_COUNT = 2000, 26   # FC03 holding registers 2000..2025 (2019+ undocumented, verified 12.12.2026)
CO_START, CO_COUNT = 4000, 37   # FC01 coils 4000..4036

# Optional blocks from the Modbus datasheet of 12.11.2026. They depend on the
# unit's software and fitted hardware, not on the model, so they are probed
# once at setup. A unit that lacks a block answers with Modbus exception 02;
# some older units answer a setpoint register with 0 instead, so a setpoint
# also has to lie inside its documented range to count.
#   key: (function code, start, count)
OPTIONAL_BLOCKS = {
    "airflow": (4, 1051, 2),        # supply / extract airflow m3/h, constant-flow units
    "reason": (4, 1100, 7),         # ventilation reason block, unit software 548+
    "voc_target": (3, 2034, 1),     # VOC setpoint
    "pm_target": (3, 2064, 1),      # PM2.5 setpoint
}
OPTIONAL_VALID_RANGE = {
    "voc_target": (150, 500),
    "pm_target": (10, 500),
}

# From this firmware on the unit moves AUTO targets into narrower ranges
# (release notes of 549, 9.12.2026).
FW_NARROW_TARGETS = 549

# Ventilation unit models. One Modbus map covers all of them (datasheet
# 12.11.2026); the model is used for the device name, the maximum airflow and
# the bypass type. Keys are lower case (Home Assistant translation keys);
# max_airflow in m3/h (HRV), None = not known yet.
MODEL_UNKNOWN = "unknown"
MODELS = {
    "l": {"max_airflow": 250, "bypass": "partial"},
    "l5": {"max_airflow": 500, "bypass": "partial"},
    "s1": {"max_airflow": 396, "bypass": "full"},
    "s2": {"max_airflow": 462, "bypass": "full"},
    "v3": {"max_airflow": None, "bypass": "partial"},
    "v4": {"max_airflow": None, "bypass": "full"},
    "v6": {"max_airflow": None, "bypass": "full"},
    "v8": {"max_airflow": None, "bypass": "full"},
}
MODEL_OPTIONS = [MODEL_UNKNOWN, *MODELS]
HEAT_EXCHANGERS = ["hrv", "erv"]
DEFAULT_HEAT_EXCHANGER = "hrv"

ERROR_FLAGS = {
    1: "fire_alarm",
    2: "fan1",
    4: "fan2",
    8: "sensor_1",
    16: "sensor_2",
    32: "sensor_3",
    64: "sensor_4",
    128: "sensor_5",
    256: "sensor_co2",
    512: "heater",
    1024: "low_supply",
    2048: "filter",
    4096: "exchanger_empty",
    8192: "model_empty",
    16384: "pressure_sensor_supply",
    32768: "pressure_sensor_exhaust",
    65536: "zonal_ext_not_connected",
    131072: "config_type_not_selected",
    134217728: "ext_sensor_1",
    268435456: "ext_sensor_2",
    536870912: "ext_ntc_1",
    1073741824: "ext_ntc_2",
    2147483648: "ext_watchdog_reset",
}

MODES = {1: "auto", 2: "manual"}

# Ventilation reason (input register 1100), unit software 548+
REASONS = {
    0: "starting", 1: "fire_alarm", 2: "duct_overheat", 3: "setup_incomplete",
    4: "waiting_for_sensor", 5: "error", 6: "fan_fault_retry", 7: "switched_off",
    8: "disabled", 9: "temporary_stop", 10: "fan_check", 11: "damper_wait",
    12: "test_mode", 13: "commissioning", 14: "frost_protection_stop",
    15: "condensation_stop", 16: "boost", 17: "overpressure",
    18: "limited", 19: "running",
}
# What drives the fan level in AUTO mode (input register 1104)
AUTO_DRIVERS = {
    0: "none", 1: "minimum_level", 2: "co2_unit", 3: "co2_rooms", 4: "humidity",
    5: "voc", 6: "pm25", 7: "excess_humidity", 8: "bypass_cooling",
    9: "humidifier_minimum", 10: "energy_saving", 11: "maximum_level",
}

# Unit constants: HA 2026.7 added UnitOfRatio/UnitOfDensity and deprecated the
# CONCENTRATION_* constants (removal in 2027.8). Fall back to plain strings on
# older cores so the integration keeps working from 2025.1 onwards.
try:
    from homeassistant.const import UnitOfDensity, UnitOfRatio

    UNIT_PPM = UnitOfRatio.PARTS_PER_MILLION
    UNIT_UG_M3 = UnitOfDensity.MICROGRAMS_PER_CUBIC_METER
except ImportError:  # HA < 2026.7
    UNIT_PPM = "ppm"
    UNIT_UG_M3 = "μg/m³"
