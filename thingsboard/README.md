**English** | [Español](README.es.md)

# RackSense · ThingsBoard

ThingsBoard Cloud configuration exported as JSON. ThingsBoard receives the node data over MQTT, stores it, creates the alarms and forwards the commands from the apps and the dashboard to the nodes.

## Files

| File | Content |
|---|---|
| `rack-node-device-profile.json` | `Rack-Node` device profile, used by every node |
| `rack-node-alarm-rules.json` | Tilt and impact alarm rules of the `Rack-Node` profile |
| `root-rule-chain.json` | Root rule chain, with the unauthorized access alarm |
| `monitoreo-de-racks-dashboard.json` | "Monitoreo de Racks" dashboard |

The exports contain the IDs of the original tenant but no credentials or device tokens.

## Entities

| Entity | Type | Data |
|---|---|---|
| Node | Device with the `Rack-Node` profile, one per ESP32 | Telemetry and client attributes sent by the node; shared attributes `tilt_warn_deg`, `tilt_alarm_deg`, `impact_g` and `operator_uids`; server attributes `operators` (names of the operators, saved by the web app) and `inactivityTimeout` |
| Rack | Asset of type `Rack` | Server attributes `rack_name`, `location`, `rfid_uid` and `model_config` (the 3D model, saved by the web app) |

A rack and its node are not linked by a ThingsBoard relation. The apps match the node's `rack_uid` with the rack's `rfid_uid`. The full list of keys sent by the node is in the [firmware README](../esp32/README.md#mqtt-data).

## Setup

1. **Device profile:** import `rack-node-device-profile.json` in *Profiles → Device profiles*.
2. **Alarm rules:** add the two rules of `rack-node-alarm-rules.json` to the `Rack-Node` profile.
3. **Devices:** create one device per node with the `Rack-Node` profile and copy its access token into the node's `secrets.h`. On each device, add the server attribute `inactivityTimeout` = `30000` (ms), so ThingsBoard marks it inactive after 30 s without data instead of the default 10 minutes.
4. **Operators and thresholds:** add the operators from the web app (*Operadores*), which writes `operators` and `operator_uids` on every device. `operator_uids` can also be set by hand (badge UIDs separated by commas); the web app then lists those badges without a name. The thresholds can be set here or from the web app; until then the node uses its defaults (3°, 5° and 3 g).
5. **Racks:** create the racks from the web app, or as assets of type `Rack` with the attributes above.
6. **Rule chain:** import `root-rule-chain.json` in *Rule chains* and make it the root chain.
7. **Dashboard:** import `monitoreo-de-racks-dashboard.json` in *Dashboards*. The `selected_rack` alias points by default to a device of the original tenant; change it to one of yours.

To register a new badge, pass it over a node: the denied read shows up in the rack's RFID activity in the web app, with a "Registrar como operador" button.

## Alarms

| Alarm | Where | Severity | When | Cleared |
|---|---|---|---|---|
| Inclinación | Profile alarm rule | Warning / Critical | `status` is `warning` / `alarm` | When `status` goes back to `ok` |
| Impacto detectado | Profile alarm rule | Major | A new `impact_g` value arrives | Manually |
| Acceso no autorizado | Rule chain | Warning | An `access` event with `granted: false` arrives; the UID goes in the details | Manually |

The tilt and impact rules read the `service_state` client attribute: while the rack is in `maintenance` they don't create alarms, and entering `maintenance` clears an active tilt alarm.

## Rule chain

It is ThingsBoard's default root chain (saves telemetry and attributes, forwards RPC to devices) with one more branch: every telemetry message goes through the "Acceso denegado" filter, and the ones with a denied `access` create the "Acceso no autorizado" alarm on the device.

## Dashboard

It has two states:

- **Overview:** rack table, counts by status, unauthorized accesses, tilt of all the racks, alarms by type, the alarm table and recent RFID and service state activity.
- **Rack detail:** opens from the table. It shows the tilt gauge, tilt and impact charts, temperature and humidity, the service state, the rack alarms and its RFID activity. It also has the controls: a buzzer switch, one button per service state, "Cancelar cambio", "Asignar tag" and an RPC terminal.

The service state buttons send `requestServiceState` with `channel: "thingsboard"`. Like any other change, it is only applied when an operator passes a badge over the node.
