# Airobot ventilation unit – Modbus register map

Checked on controller firmware **527**, Modbus TCP, unit ID 1.

Legend: **doc** = in Airobot's *Modbus basic* document (10.2023) · **found** = not documented; found by changing settings in the Airobot app and watching the registers, then checked by writing the original values back.

## General

- The unit accepts **one Modbus TCP client at a time**. A second connection is accepted and then dropped on its first request (up to firmware 548); from 549 a new connection takes over the existing one (release notes, not tested).
- Block reads work: FC04 1000–1035, FC03 2000–2025, FC01 4000–4047.
- Writes work with FC05 (coil), FC06 and FC16 (register).
- 32-bit values use two registers, **low word first**.

## Input registers (FC04)

| Reg | Description | Scale / notes | Src |
|---|---|---|---|
| 1000 | Firmware version | | doc |
| 1001 | Extract air temperature | s16 ÷ 10 °C; 32767 = not fitted | doc |
| 1002 | Supply air temperature | s16 ÷ 10 °C | doc |
| 1003 | Outside air temperature | s16 ÷ 10 °C | doc |
| 1004 | Exhaust air temperature | s16 ÷ 10 °C | doc |
| 1005 | Extra temperature sensor | s16 ÷ 10 °C; 32767 = not fitted | doc |
| 1006–1009 | Extract / supply / outside / exhaust RH | ÷ 10 % | doc |
| 1010 | Extra humidity sensor | ÷ 10 %; 65535 = not fitted | doc |
| 1011 | CO₂ | ppm | doc |
| 1014 / 1015 | Supply / extract fan level | 0–10 | doc |
| 1016 / 1017 | Supply / extract fan RPM | | doc |
| 1018–1019 | Operating time since reset | u32 ms | doc |
| 1020–1021 | Preheater operating time | u32 ms | doc |
| 1026–1027 | Error flags | u32, see below | doc |
| 1028 | Cloud server connected | 0/1 | doc |
| 1029 | VOC index | 0–500 | doc |
| 1031–1032 | PM2.5 | u32 µg/m³; 0xFFFFFFFF = not fitted | doc |
| 1034 | Heat-recovery temperature efficiency | % | doc |

Error flags: 1 fire alarm, 2 fan 1, 4 fan 2, 8/16/32/64/128 sensor 1–5, 256 CO₂ sensor, 512 heater, 1024 low supply, 2048 filter (the document says 1048, which looks like a typo).

## Holding registers (FC03 / FC06)

| Reg | Description | Range | Src |
|---|---|---|---|
| 2000 | Mode: 1 auto, 2 manual | 1–8 | doc |
| 2003 | Humidity target / humidity boost threshold | 50–950 (‰, ÷ 10 = %) | doc |
| 2004 | CO₂ target | 450–2000 ppm | doc |
| 2005 | Manual mode fan level | 0–10 | doc |
| 2007 | Overpressure (fireplace) fan level | 0–10 | doc |
| 2009 | Settings flags (mirrored in coils 4000–4015) | | doc |
| 2010 | Boost duration | s (doc: 180–3600; units ship with 10800) | doc |
| 2012 | Fireplace duration | s (doc: 180–3600) | doc |
| 2014 | UI flags (mirrored in coils 4016–4031) | | doc |
| 2015 | UI flags 1 (mirrored in coils 4032–4047) | | doc |
| 2017 | Filter reminder interval | 720–8760 h | doc |
| 2018 | Filter time elapsed; write 0 to reset | h | doc |
| **2021** | Auto mode: minimum fan level while summer bypass is open | 1–10 | found |
| **2022** | Auto mode: minimum fan level while humidity is high | 1–10 | found |
| **2023** | Auto mode: maximum fan level | 1–10 | found |
| **2025** | Auto mode: minimum fan level | 1–10 | found |

Other values seen on firmware 527 whose meaning is unknown: 2001=220, 2002=100, 2006=1, 2008=30, 2016=1, 2019=888, 2020=49320, 2027=1300, 2029=45875, 2031=52429, 2033=70, 2037=274, 2039=65486, 2040=45282, 2042=1; input 1042=20.

## Coils (FC01 / FC05)

The coils mirror the bits of the flag registers: coil `4000 + n` = bit n of 2009, `4016 + n` = bit n of 2014, `4032 + n` = bit n of 2015.

| Coil | Flag bit | Description | Src |
|---|---|---|---|
| 4000 | 2009 b0 | POWER_ON – 1 = ventilation **running** (the document says the opposite) | doc |
| 4003 | 2009 b3 | Summer bypass automatic mode | found |
| 4004 | 2009 b4 | Boost | doc |
| 4005 | 2009 b5 | Overpressure / fireplace | doc |
| 4006 | 2009 b6 | Reboot | doc |
| 4020 | 2014 b4 | Filter alert (read only) | doc |
| 4025 | 2014 b9 | Smart preheat control (beta) | found |
| 4027 | 2014 b11 | Humidity boost enabled | found |
| 4034 | 2015 b2 | Smart presence detection (CO₂ based) | found |
| 4036 | 2015 b4 | Modbus TCP enabled | doc |

## Firmware 549 (9.12.2026)

According to Airobot's release notes the AUTO targets have new ranges, and an update moves a value outside them to the nearest limit: 2003 humidity 45–80 %, 2004 CO₂ 600–1200 ppm, 2034 VOC 200–400, 2064 PM 25–100 µg/m³. Not tested on a unit yet.

## Datasheet of 12.11.2026

Airobot's current *Ventilation Unit — Modbus* datasheet (12.11.2026) covers all models (L, L5, S1, S2, V3, V4, V6, V8) with one map. Compared with the 2023 document it adds the following. The integration probes the optional blocks at setup (a unit without one answers with exception 02; some older units answer a setpoint register with 0, so a setpoint must also be inside its range to count).

| Reg | Description | Notes |
|---|---|---|
| 1026–1027 | Error bits extended | FILTER is 2048 (the 2023 document said 1048); new: EXCHEMPTY 4096, MODELEMPTY 8192, PRESSURESENSUP 16384, PRESSURESENSEXH 32768, ZONALVENTNOEXTCONNECTED 65536, CONFIGTYPENOTSELECT 131072, EXTSENSOR1 2^27, EXTSENSOR2 2^28, EXTNTC1 2^29, EXTNTC2 2^30, EXTWDRESET 2^31 |
| 1034 | Heat-recovery efficiency | reads 0 while the bypass is open |
| 1051 / 1052 | Supply / extract airflow, m³/h | constant-flow units only · probed |
| 1100 | Reason code 0–19 | unit software 548+; read 1100–1106 in one request that stays inside the block · probed |
| 1101–1102 | Reason detail (u32, low word first) | |
| 1103 | Time until the state ends, s | |
| 1104 | AUTO driver 0–11 | what sets the fan level in AUTO |
| 1105 | Fan level the current mode asks for | |
| 1106 | Lowest fan level cap in force (10 = none) | |
| 2034 | VOC setpoint 150–500 (default 200) | probed |
| 2064 | PM2.5 setpoint 10–500 (default 100) | probed |
| 2084 | Temporary stop time, s | service only; not used |
| coil 4003 | BYPASSON — automatic bypass | matches the *found* coil above |
| coil 4006 | REBOOT | *Restart unit* button |
| coil 4027 | HUMIDITYCONTROLENABLE | humidity setpoint control (entity key `humidity_boost`) |
| coil 4030 / 4031 | VOC / PM2.5 setpoint control | created with the setpoints |

Communication advice from the datasheet: timeout of at least 3000 ms, 100–500 ms between requests (the integration waits 100 ms), close the connection after each poll or keep one open.

Reason codes: 0 starting, 1 fire alarm, 2 duct air above 50 °C, 3 setup not finished, 4 waiting for a sensor, 5 stopped by an error, 6 fan fault retry, 7 switched off, 8 disabled, 9 temporary stop, 10 fan check, 11 waiting for the damper, 12 test mode, 13 commissioning airflow, 14 stopped by frost protection, 15 short stop against condensation, 16 boost, 17 overpressure, 18 running below the requested level, 19 running at the requested level.

AUTO drivers: 0 not in AUTO, 1 minimum level, 2 unit CO₂, 3 room CO₂ sensors, 4 humidity, 5 VOC, 6 PM2.5, 7 excess humidity, 8 bypass cooling, 9 humidifier minimum, 10 energy saving, 11 held by the maximum level.
