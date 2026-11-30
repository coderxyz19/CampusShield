# CampusShield – Physical Panic Button Hardware Integration & Schematic

This guide documents the physical hardware architecture, wiring diagram, GPIO pinouts, and Bill of Materials (BOM) for deploying physical **CampusShield** emergency panic button nodes across college and university campuses.

---

## 1. System Architecture & Block Diagram

Each physical station consists of an industrial wall-mounted vandal-resistant station housing:
1. **Microcontroller**: ESP32 dual-core Wi-Fi & Bluetooth SoC with SPIFFS flash storage.
2. **Camera Sensor**: OV2640 2-Megapixel wide-angle camera module.
3. **Audible Deterrent**: 105dB 12V/5V high-volume piezo siren with transistor driver.
4. **Visual Indicator**: Ultra-bright 360-degree flashing red emergency LED strobe.
5. **Actuator**: 40mm industrial mushroom red push button (normally open, momentary with mechanical spring return).
6. **Power Subsystem**: 5V/2A DC power supply with onboard 18650 Li-ion battery backup and charging circuit (TP4056 + Boost converter).

```
 +-------------------------------------------------------------------------+
 |                           CAMPUSSHIELD NODE                             |
 |                                                                         |
 |  [40mm Red Mushroom Button] ---> GPIO 13 (ISR Debounce)                 |
 |                                                                         |
 |  [ESP32 Microcontroller]    ---> GPIO 14 (PWM Buzzer Driver) -> [Siren] |
 |    (Wi-Fi / Flash SPIFFS)   ---> GPIO 15 (Transistor Switch) -> [Strobe]|
 |                             ---> GPIO 34 (Analog Voltage Div) <-[Battery|
 |                             ---> Camera Bus (D0-D7, PCLK, XCLK) <-[OV2640]
 |                                                                         |
 |  [TP4056 Charger + 18650 Li-Ion UPS] ---> 5V / 3.3V Power Rails        |
 +-------------------------------------------------------------------------+
                                    |
                             Wi-Fi 802.11 b/g/n
                                    v
                     [CampusShield Backend Server]
```

---

## 2. Pinout & GPIO Mapping Table

| Component | Pin / Terminal | ESP32 GPIO | Description / Mode |
|---|---|---|---|
| **Emergency Button** | Terminal 1 (NO) | `GPIO 13` | Digital Input with internal pull-up (`INPUT_PULLUP`). Falling-edge hardware ISR. |
| **Emergency Button** | Terminal 2 (COM) | `GND` | Ground reference. |
| **Piezo Buzzer (105dB)** | Gate of 2N2222 / MOSFET | `GPIO 14` | PWM output (Channel 0, 2400Hz alternating tone). Drives transistor for 5V/12V horn. |
| **Emergency Strobe LED** | Anode driver / Gate | `GPIO 15` | Digital Output. Flashes high-intensity beacon during emergency. |
| **Battery Voltage ADC** | Center of voltage divider | `GPIO 34` | Analog input (ADC1_CH6). Reads Li-Ion battery percentage (3.2V - 4.2V). |
| **OLED Display (Optional)**| `SDA` | `GPIO 21` | I2C Data line for SSD1306 0.96" display. |
| **OLED Display (Optional)**| `SCL` | `GPIO 22` | I2C Clock line for SSD1306 0.96" display. |
| **Camera (OV2640)** | `XCLK` | `GPIO 0` | Master Clock for camera sensor. |
| **Camera (OV2640)** | `PCLK` | `GPIO 22` | Pixel Clock for camera sensor. |

---

## 3. Bill of Materials (BOM) & Estimated Costs

| Item | Component | Specification | Quantity | Estimated Unit Cost (USD) |
|---|---|---|---|---|
| 1 | Microcontroller Module | ESP32-WROOM-32 or ESP32-CAM | 1 | $4.50 |
| 2 | Camera Sensor | OV2640 2MP 160° Fisheye Lens | 1 | $2.80 |
| 3 | Push Button | 40mm Red Mushroom Emergency Switch | 1 | $3.20 |
| 4 | Alarm Siren | 105dB Piezo Electric Buzzer (5V-12V) | 1 | $1.90 |
| 5 | Strobe Beacon | 12-LED High-Intensity Red Flashing Array | 1 | $2.10 |
| 6 | Transistor Driver | 2N2222 NPN or IRLZ44N MOSFET | 2 | $0.30 |
| 7 | Battery Cell | 18650 3.7V 2600mAh Li-ion Rechargeable | 1 | $2.50 |
| 8 | Charger & Boost Module | TP4056 + MT3608 5V Step-Up Combo | 1 | $1.10 |
| 9 | Enclosure | IP65 Weatherproof Industrial ABS Box (Yellow/Red) | 1 | $5.50 |
| 10 | Resistors & Capacitors | 10k, 1k, 100k, 100nF, 10µF | 1 kit | $0.60 |
| **Total** | | **Complete Station Hardware** | | **~$24.50** |

---

## 4. Hardware Assembly & Installation Steps

1. **Enclosure Preparation**:
   - Drill a 22mm hole on the front face of the yellow ABS enclosure for the 40mm mushroom button.
   - Drill a 12mm aperture for the camera lens and a circular perforation pattern for the piezo horn.
   - Install acrylic transparent window for weatherproofing the camera sensor.

2. **Electrical Wiring**:
   - Connect the normally-open (NO) contacts of the push button between `GPIO 13` and `GND`.
   - Wire the piezo buzzer positive terminal to the 5V rail and negative terminal to the drain/collector of the transistor driven by `GPIO 14`.
   - Wire the battery voltage divider (two 100kΩ 1% resistors) between battery positive and ground, connecting the midpoint to `GPIO 34`.

3. **Flashing Firmware**:
   - Open `hardware-esp32/campus_shield_esp32.ino` in Arduino IDE or VS Code with PlatformIO.
   - Set board to `ESP32 Dev Module` or `AI Thinker ESP32-CAM`.
   - Enter local campus Wi-Fi credentials (`WIFI_SSID`, `WIFI_PASSWORD`) and the backend server IP (`SERVER_HOST`).
   - Assign the registered device ID (e.g., `PB001`, `PB002`) and corresponding `DEVICE_API_KEY`.
   - Upload via USB-UART bridge at 115200 baud.

4. **Campus Mounting**:
   - Mount stations at an accessible height of 1.2m (4 feet) from floor level in compliance with accessibility standards.
   - Install adjacent to building entrances, library corridors, hostel gates, and canteen areas.
