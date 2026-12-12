"""Constants for the Airobot ventilation integration."""

DOMAIN = "airobot_vent"

CONF_UNIT_ID = "unit_id"
DEFAULT_PORT = 502
DEFAULT_UNIT_ID = 1
DEFAULT_SCAN_INTERVAL = 30  # seconds

# Register blocks verified against firmware 527 (2026-12-11)
IR_START, IR_COUNT = 1000, 36   # FC04 input registers 1000..1035
HR_START, HR_COUNT = 2000, 26   # FC03 holding registers 2000..2025 (2019+ undocumented, verified 12.12.2026)
CO_START, CO_COUNT = 4000, 37   # FC01 coils 4000..4036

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
}

MODES = {1: "auto", 2: "manual"}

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
