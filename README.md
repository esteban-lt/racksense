**English** | [Español](README.es.md)

# RackSense

IoT system to monitor warehouse racks. Each rack has a sensor node (ESP32) that measures its tilt, vibration and impacts, and sends the data to ThingsBoard Cloud over MQTT. A web app and an Android app read that data in real time, show the alarms and send commands back to the nodes.

## How it works

```mermaid
flowchart LR
    node["ESP32 node<br/>(one per rack)"] -- "MQTT: telemetry, attributes, RPC" --> tb["ThingsBoard Cloud"]
    tb -- "REST + WebSocket" --> web["Web app"]
    tb -- "REST + WebSocket" --> mobile["Mobile app"]
    mobile -. "BLE: service state changes" .-> node
```

- **Node:** reads an MPU6050 accelerometer (tilt, vibration, impacts) and a DHT11 (temperature and humidity). It computes the rack status (`ok`, `warning`, `alarm`) locally, drives the LEDs and the buzzer, and keeps working without network.
- **ThingsBoard:** stores the telemetry, creates the alarms and forwards commands (RPC) to the nodes. Racks are assets and nodes are devices.
- **Web and mobile apps:** talk to the ThingsBoard API directly; there is no backend of our own. They use the REST API for the initial data and the WebSocket API for live updates.

### Racks and nodes

A rack and its node are linked by an RFID tag stuck on the rack. The node reads the tag with its RC522 and publishes the UID as `rack_uid`; the rack asset stores the same UID in `rfid_uid`. The apps match both values, so no relations have to be created in ThingsBoard. The mobile app uses the same tag over NFC to open the rack detail.

### Service states

Besides the sensor status, each rack has a service state: `operational`, `inspection`, `damaged` or `maintenance`. The node owns this state and stores it in flash. A change can be requested from the web, the mobile app (BLE or Wi-Fi) or the ThingsBoard dashboard, but it is only applied when an operator passes a valid RFID badge over the node within 30 seconds. In `maintenance` the buzzer is off and ThingsBoard doesn't raise tilt or impact alarms.

## Repository

| Folder | Content |
|---|---|
| [`esp32/`](esp32/README.md) | Node firmware (Arduino) |
| [`thingsboard/`](thingsboard/README.md) | Exported ThingsBoard configuration: dashboard, rule chain, device profile and alarm rules |
| [`web/`](web/README.md) | Web app (React + Vite) |
| [`mobile/`](mobile/README.md) | Mobile app (Flutter, Android) |

Each folder has its own README with the setup and the technical details.

## Getting started

1. Set up ThingsBoard: create the device profile, the devices and the rack assets, and import the dashboard and the rule chain ([`thingsboard/`](thingsboard/README.md)).
2. Flash each node with its Wi-Fi credentials and device token ([`esp32/`](esp32/README.md)).
3. Run the web app ([`web/`](web/README.md)) and the mobile app ([`mobile/`](mobile/README.md)) and log in with the ThingsBoard account.

## CI

Pull requests that touch `web/` or `mobile/` run lint, tests and a build on GitHub Actions (`.github/workflows/`).
