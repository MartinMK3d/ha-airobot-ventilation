# Airobot ventilation unit – Modbus register map

Checked on controller firmware **527**, Modbus TCP, unit ID 1.

Legend: **doc** = in Airobot's *Modbus basic* document (10.2023) · **found** = not documented; found by changing settings in the Airobot app and watching the registers, then checked by writing the original values back.

## General

- The unit accepts **one Modbus TCP client at a time**. A second connection is accepted and then dropped on its first request.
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
