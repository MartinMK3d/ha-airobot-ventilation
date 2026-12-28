# Airobot Ventilation for Home Assistant

Local, cloud-free Home Assistant integration for **Airobot heat-recovery ventilation units** (L, L5, S1, S2, V3, V4, V6, V8) over **Modbus TCP**.

> Not affiliated with Airobot. Home Assistant's built-in `airobot` integration is for the Airobot TE1 *thermostat*; this one is for the *ventilation units* and uses the domain `airobot_vent`, so both can run side by side.

![Ventilation card](docs/images/card-light.png)

| Wall panel (`layout: panel`) | Wall display (`layout: display`) |
|---|---|
| ![Wall panel layout](docs/images/wall-panel-dark.png) | ![Wall display layout](docs/images/wall-display-dark.png) |

*Screenshots use demo data. Both wall layouts have light and dark themes.*

## Features

- **Sensors:** outdoor, supply, extract and exhaust air temperature and humidity, CO₂, VOC (and PM2.5 if fitted), heat-recovery efficiency, fan levels and RPM, filter time, operating and preheater hours, error flags and cloud connection.
- **Controls:** auto/manual mode, manual fan level, boost and fireplace (overpressure) mode, ventilation on/off, humidity and CO₂ targets, boost and fireplace durations, filter interval, filter timer reset and unit restart (disabled by default).
- **Automatic mode settings** (same as the Airobot app): minimum and maximum fan level, minimum level when the summer bypass is open or humidity is high, humidity control, smart presence detection, automatic summer bypass and smart preheat (beta).
- **Model and heat exchanger** (HRV/ERV) are chosen at setup and can be changed later under *Configure*.
- **Feature detection:** all models share one Modbus map (Airobot datasheet of 12.11.2026), but some registers depend on the unit's software and hardware. They are probed at setup, and their entities are only created when the unit has them:

  | Registers | Entities | Units |
  |---|---|---|
  | 1051–1052 | Supply / extract airflow (m³/h) | Constant-flow units |
  | 1100–1106 | Ventilation status, auto mode driver, status timer, requested level, level cap | Unit software 548+ |
  | 2034 + coil 4030 | VOC target, VOC control | Units with VOC control |
  | 2064 + coil 4031 | PM2.5 target, PM2.5 control | Units with PM2.5 control |

  *Settings → Devices & services → Airobot Ventilation → ⋮ → Download diagnostics* shows what was detected.
- **No dependencies:** a small built-in asyncio Modbus TCP client.
- **Dashboard card** (`custom:airobot-vent-card`): an animated schematic of the unit with all four air streams, plus the main controls. See [Dashboard card](#dashboard-card).
- Translations: English, Estonian.

## Requirements

- Airobot ventilation unit with controller firmware **527 or newer**.
- **Modbus TCP turned on** on the unit (it is off by default):
  - VE1 controller (since 07.2022): *Menu → Settings → Other → Modbus TCP → ON*. The unit reboots and keeps its current IP address as a static one.
  - Older VB2 controller: *MENU → SYSTEM → MODBUS*, set the IP address, press *Set Ip*, then turn Modbus ON.
- The unit connected to your LAN by Ethernet.

> ⚠️ **The unit accepts only one Modbus TCP client at a time.** Up to firmware 548 a second client can connect, but the unit drops it on its first request. From firmware 549 a new connection takes over the existing one, so two clients keep cutting each other off. Stop any other Modbus client (Node-RED, the core `modbus` integration, scripts) before you add this integration. The integration opens a connection for each poll (every 30 s) and closes it straight away.

## Installation

### HACS

1. Open HACS / Marketplace and search for **Airobot Ventilation**.
2. Install it and restart Home Assistant.

If the search does not find it, add it as a custom repository first: ⋮ → **Custom repositories** → `https://github.com/MartinMK3d/ha-airobot-ventilation`, category **Integration**.

### Manual

Copy `custom_components/airobot_vent` to `<config>/custom_components/` and restart Home Assistant.

### Set up

*Settings → Devices & services → Add integration → Airobot Ventilation*, then enter the unit's IP address (port `502` and unit ID `1` are the defaults), the model from the identification plate and the heat exchanger type (HRV or ERV).

The unit is read every 30 seconds. To change that, open *Configure* on the integration and set *Update interval* (10–300 s). Controls are sent straight away whatever the interval.

From firmware 549 the unit accepts narrower targets in AUTO mode: CO₂ 600–1200 ppm, humidity 45–80 %, VOC 200–400 and PM2.5 25–100 µg/m³. The integration reads the firmware version and sets the limits to match; older firmware keeps the wider ranges.

Heat-recovery efficiency reads 0 % while the summer bypass is open.

## Dashboard card

The card comes with the integration and is loaded on every dashboard automatically, so it is updated together with the integration. There is no file to copy and no dashboard resource to add. After installing or updating, reload the browser page once.

> **Upgrading from 0.5.x:** remove the old `/local/airobot-vent-card.js` dashboard resource (*Settings → Dashboards → ⋮ → Resources*) and delete `<config>/www/airobot-vent-card.js`. Otherwise the old copy may load first.

Add the card:

```yaml
type: custom:airobot-vent-card
prefix: airobot          # entity ID prefix, default "airobot"
language: en             # en / et, default: HA language
entities:                # optional overrides
  power_sensor: sensor.ventilation_plug_power      # optional, see below
  cost_sensor: sensor.ventilation_cost_this_month  # optional, see below
```

### Layouts and themes

The card has three layouts. The two wall-screen layouts keep a 16:9 shape and scale with the card width, so they suit a wall tablet or a kiosk screen; put them in a *Panel* view to fill the screen. On narrow screens they stack.

| `layout` | What it shows |
|---|---|
| `schematic` (default) | Unit drawing with animated air flows, readings, controls |
| `panel` | Large fan-level dial with +/-, Auto / Low / Normal / High, air quality summary, CO₂ / humidity / room temperature, Boost / Fireplace / Pause |
| `display` | Clock and date, status line, tiles for indoor, outdoor, CO₂, humidity, VOC and heat recovery (or PM2.5), electricity price for the next 24 h |

```yaml
type: custom:airobot-vent-card
layout: display        # schematic / panel / display
theme: dark            # auto (follow HA) / light / dark
aspect: 16/9           # wall layouts: 16/9, 16/10, 4/3, auto, or fill (fills the screen in a Panel view)
presets: { low: 2, normal: 5, high: 8 }   # panel layout buttons
entities:
  weather: weather.home                          # display: outdoor conditions and today's min/max
  price_sensor: sensor.nordpool_kwh_ee_eur_3_10_0  # display: Nord Pool sensor with raw_today / raw_tomorrow
  pm25: sensor.airobot_pm25                      # shown instead of heat recovery when present
```

### Power use and cost (optional)

The Airobot unit does not report its own power use over Modbus, so the integration has no power or energy sensor. The power tile on the card is optional and uses sensors you add yourself:

- `power_sensor`: a power sensor in W, for example from a smart plug or an energy meter that the unit is connected to.
- `cost_sensor`: a monetary sensor, for example this month's cost. You can make one from the plug's energy sensor with a *Utility meter* helper (monthly reset) and a template sensor that multiplies it by your electricity price.

Set both under `entities:` with your own entity IDs. Without `power_sensor` the tile shows the fan level instead.

### Unit drawing

The schematic draws the unit's front panel as a vector graphic, with the animated air flows on top. It follows the light or dark theme and scales to any screen width.

If you would rather show your own picture of the unit, put it in `<config>/www/` and point the card to it. Use a straight front view cropped to the unit body, at an aspect ratio of about 1.52 : 1. The duct rows sit at about 25 % and 80 % of the height.

```yaml
image_light: /local/my-unit-light.webp   # optional
image_dark: /local/my-unit-dark.webp     # optional
```

## Entities

| Platform | Entities |
|---|---|
| sensor | outside / supply / extract / exhaust temperature and humidity, CO₂, VOC index, heat-recovery efficiency, supply / extract fan level and speed, filter time remaining / elapsed, operating time, preheater operating time, error code, firmware |
| binary_sensor | preheater running, filter replacement, fault, cloud connection |
| select | mode (auto / manual) |
| number | manual fan level, target humidity, target CO₂, fireplace fan level, boost duration, fireplace duration, filter interval, auto minimum / maximum fan level, bypass-open minimum level, high-humidity minimum level |
| switch | ventilation, boost, fireplace mode, humidity boost, smart presence detection, summer bypass auto, smart preheat (beta) |
| button | reset filter timer |

The unit has no register that says the preheater is on. The *Preheater* binary sensor is on while the preheater run-time counter (input register 1020) keeps growing, and stays on for 90 seconds after it stops. Register 1020 is not in the 2026 register list, so on some units the counter may stay at 0.

## Modbus register map

See [docs/registers.md](docs/registers.md). It covers the registers in Airobot's *Modbus basic* document and the automatic mode registers this project found and checked on firmware 527.

`tools/airobot_probe.py` is a stand-alone, **read-only** script that needs only Python 3. Use it to check a unit before you install the integration:

```bash
python3 tools/airobot_probe.py 192.168.1.50
```

## Disclaimer

The automatic mode registers are **not documented by Airobot**. They were found by changing settings in the Airobot app and watching which registers changed, then checked by writing the original values back. Airobot may change them in a later firmware. The integration writes only within the ranges the Airobot app allows. Use it at your own risk.

## Support

This integration is free and always will be. If it is useful to you and you would like to say thanks, you can buy me a coffee:

[![Support me on Ko-fi](https://img.shields.io/badge/Ko--fi-Support%20me-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/nitrammk)

Bug reports, register findings from other Airobot models and pull requests are just as welcome.

## License

[MIT](LICENSE)
