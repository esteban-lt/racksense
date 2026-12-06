**English** | [Español](README.es.md)

# RackSense · ESP32 firmware

Firmware for the rack node. It measures the rack tilt, vibration and impacts, reads the ambient temperature and humidity, and talks to ThingsBoard over MQTT. It also identifies the rack and the operators with RFID and accepts service state requests over Bluetooth (BLE).

The detection, the LEDs, the buzzer and the badge validation run on the node itself, so they keep working when the Wi-Fi or ThingsBoard are down.

## Hardware

| Component | Use | ESP32 pins |
|---|---|---|
| MPU6050 (I2C) | Accelerometer: tilt, vibration and impacts | SDA 21, SCL 22 |
| RC522 (SPI) | Reads the rack tag and the operator badges | SS 5, RST 4, SCK 18, MISO 19, MOSI 23 |
| DHT11 (3-pin module) | Temperature and humidity | 32 |
| Green, yellow and red LEDs | Status | 27, 26, 33 |
| Active buzzer | Alarm and feedback | 25 |

## Setup

1. Install the ESP32 board package in the Arduino IDE and these libraries:
   - PubSubClient
   - MFRC522
   - ArduinoJson (v7)
   - DHT sensor library and Adafruit Unified Sensor
   - NimBLE-Arduino (2.x)
2. Copy `firmware/secrets.example.h` to `firmware/secrets.h` and fill it in. `secrets.h` is ignored by git.

   | Constant | Value |
   |---|---|
   | `WIFI_SSID`, `WIFI_PASS` | 2.4 GHz Wi-Fi network |
   | `TB_HOST`, `TB_PORT` | `thingsboard.cloud` and `1883` (`eu.thingsboard.cloud` for EU accounts) |
   | `TB_TOKEN` | Access token of the node's device in ThingsBoard (one per node) |

3. Open `firmware/firmware.ino`, select the ESP32 board and upload. If the sketch doesn't fit in the default partition, choose the *Huge APP* partition scheme.
4. Open the serial monitor at 115200 baud to follow the boot, the connections and every message sent.

On first boot the node runs an LED and buzzer test and, if it has no calibration stored, calibrates itself after 3 seconds: the rack must be still and plumb.

## How it works

### Measurement

The MPU6050 is read every 20 ms in the ±4 g range.

- **Tilt:** uses the low-pass filtered acceleration, so short knocks barely move it. It is measured against a reference taken during calibration, so the node can be mounted in any orientation. It reports the total angle (`tilt`), front/back (`tilt_x`) and side (`tilt_y`).
- **Status:** `ok`, `warning` or `alarm`, from the tilt and the `tilt_warn_deg` and `tilt_alarm_deg` thresholds. Raising the level requires the tilt to last 800 ms, and lowering it has a 0.5° hysteresis.
- **Vibration:** RMS of the raw acceleration around 1 g, sent as `vib_rms`.
- **Impacts:** when the raw acceleration goes over `impact_g`, the node sends an impact event right away (at most one every 2 s).
- **Temperature and humidity:** DHT11, read every 2 s.

If the MPU6050 can't be read, the node logs it on the serial monitor (at most every 5 s) and keeps working: it still publishes the last values, the DHT11 and the signal, and serves RFID, RPC and BLE.

Telemetry is sent every 5 seconds, and also right away when the status changes.

### Calibration

Calibration averages the acceleration for 2 seconds and saves the "up" direction in flash. It is rejected if the rack is moving or the reading is not close to 1 g. It runs on first boot, after a new rack tag is assigned, and when the `calibrate` RPC arrives.

### Thresholds and badges

The thresholds and the operator badge list (`operator_uids`, managed from the web app) are ThingsBoard shared attributes. The node requests them on connect, receives every change live and caches them in flash. Thresholds out of range are ignored.

### RFID cards

| Situation | Operator badge | Any other card |
|---|---|---|
| Service change pending | Applies the change (long beep) | Short beep if it's the rack's own tag, otherwise rejected (double beep) |
| Assign window open | Ignored (double beep): a badge never becomes a rack tag | Becomes the rack tag (`rack_uid`); if the tag changed, the node recalibrates |
| Nothing pending | Short beep | Short beep if it's the rack's own tag, otherwise rejected (double beep) |

Each badge read is sent as an `access` event. A rejected card creates the "Acceso no autorizado" alarm in ThingsBoard. The same card is ignored for 2 seconds after a read.

> The UID of an RFID tag can be cloned. The badges record who confirmed each change; they are not strong access control.

### Service state

A change request (by RPC or BLE) stays pending for 30 seconds, waiting for an operator badge. Only one request can be pending at a time. When it is applied, the node saves the new state in flash and sends a `service_event` with the previous state, the new one, the badge, the channel and the reason. If there is no network at that moment, the event is kept in flash and sent when the node reconnects.

### LEDs and buzzer

From highest to lowest priority:

| Situation | LEDs | Buzzer |
|---|---|---|
| Tilt alarm (except in `maintenance`) | Solid red | On, until silenced |
| Service change pending | Green → yellow → red chase | |
| Assign window open | Fast blinking green | |
| `inspection` | Green and yellow alternating | |
| `damaged` | Slow blinking red | |
| `maintenance` | Yellow and red alternating | Off |
| No MQTT connection | Blinking yellow | |
| `warning` | Solid yellow | |
| `ok` | Solid green | |

### Connection

- Wi-Fi uses DHCP and auto-reconnect. If it is still down after 10 seconds, the node forces a reconnect. MQTT retries every 5 seconds.
- The MQTT client id is built from the MAC, so several nodes never disconnect each other.
- On connect the node syncs the time with NTP and publishes its device info and current state again.

### Bluetooth (BLE)

The node advertises as `RackSense-XXXX`, with the last 4 hex digits of its Wi-Fi MAC. It exposes a GATT service (`7a1e0001-4b5d-4c8a-9f3e-2d6c8b1a5e90`) with two characteristics that use compact JSON:

| Characteristic | UUID | Properties | Content |
|---|---|---|---|
| `status` | `7a1e0002-…` | read, notify | `{ s, t, svc, req: { to, st, ch, exp }, c, err, wifi }` |
| `command` | `7a1e0003-…` | write | `{ "cmd": "request", "to": "maintenance", "reason": "..." }` or `{ "cmd": "cancel" }` |

`status` is notified when something changes and at least every 5 seconds. `c` counts the commands received and `err` holds the error of the last one, so the app can tell if its write was accepted. No pairing is needed: anyone nearby can request a change, but only a badge applies it.

## MQTT data

**Telemetry** (`v1/devices/me/telemetry`)

| Key | Content |
|---|---|
| `tilt`, `tilt_x`, `tilt_y` | Tilt in degrees |
| `vib_rms` | Vibration (g) |
| `ax`, `ay`, `az` | Raw acceleration (g) |
| `temperature`, `humidity` | DHT11 (not sent if the read fails) |
| `status` | `ok`, `warning` or `alarm` |
| `rssi` | Wi-Fi signal (dBm) |
| `impact`, `impact_g` | Impact event and its peak (g) |
| `access` | Card read: `{ uid, granted, action }` |
| `service_event` | Applied change: `{ from, to, badge_uid, channel, reason }` |

**Client attributes** (`v1/devices/me/attributes`)

`mac`, `ip`, `firmware_version`, `rack_uid`, `calibrated`, `calib_status`, `calib_ts`, `buzzer_enabled`, `service_state`, `service_request` (`{ to, channel, status, ts }`) and `assign_status`.

**Shared attributes** (read by the node)

`tilt_warn_deg`, `tilt_alarm_deg`, `impact_g` and `operator_uids` (comma-separated UIDs in uppercase hex).

**RPC** (two-way; the node always replies)

| Method | Params | Effect |
|---|---|---|
| `silenceAlarm` | | Silences the buzzer until the rack goes back to `ok` |
| `setBuzzer` | `true` / `false` | Enables or disables the buzzer (saved in flash) |
| `calibrate` | | Starts a calibration; the result arrives in `calib_status` |
| `requestServiceState` | `{ to, reason, channel }` | Opens a 30 s request; the result arrives in `service_request` |
| `cancelServiceRequest` | | Cancels the pending request |
| `assignRack` | | Opens a 30 s window to read the rack tag; the result arrives in `assign_status` |

Commands that take time reply right away and report their result later in an attribute, because ThingsBoard only waits a few seconds for a two-way RPC reply.
