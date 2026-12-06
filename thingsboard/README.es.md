[English](README.md) | **Español**

# RackSense · ThingsBoard

Configuración de ThingsBoard Cloud exportada en JSON. ThingsBoard recibe los datos de los nodos por MQTT, los guarda, crea las alarmas y reenvía a los nodos los comandos de las apps y del dashboard.

## Archivos

| Archivo | Contenido |
|---|---|
| `rack-node-device-profile.json` | Device profile `Rack-Node`, usado por todos los nodos |
| `rack-node-alarm-rules.json` | Reglas de alarma de inclinación e impacto del perfil `Rack-Node` |
| `root-rule-chain.json` | Rule chain raíz, con la alarma de acceso no autorizado |
| `monitoreo-de-racks-dashboard.json` | Dashboard "Monitoreo de Racks" |

Los exports contienen los IDs del tenant original, pero no credenciales ni tokens de devices.

## Entidades

| Entidad | Tipo | Datos |
|---|---|---|
| Nodo | Device con el perfil `Rack-Node`, uno por ESP32 | Telemetría y client attributes que envía el nodo; shared attributes `tilt_warn_deg`, `tilt_alarm_deg`, `impact_g` y `operator_uids`; server attributes `operators` (nombres de los operadores, los guarda la app web) e `inactivityTimeout` |
| Rack | Asset de tipo `Rack` | Server attributes `rack_name`, `location`, `rfid_uid` y `model_config` (el modelo 3D, lo guarda la app web) |

Un rack y su nodo no se vinculan con una relación de ThingsBoard. Las apps cruzan el `rack_uid` del nodo con el `rfid_uid` del rack. La lista completa de claves que envía el nodo está en el [README del firmware](../esp32/README.es.md#datos-mqtt).

## Configuración

1. **Device profile:** importar `rack-node-device-profile.json` en *Profiles → Device profiles*.
2. **Reglas de alarma:** agregar las dos reglas de `rack-node-alarm-rules.json` al perfil `Rack-Node`.
3. **Devices:** crear un device por nodo con el perfil `Rack-Node` y copiar su access token en el `secrets.h` del nodo. En cada device, agregar el server attribute `inactivityTimeout` = `30000` (ms): así ThingsBoard lo marca inactivo a los 30 s sin datos, en lugar de los 10 minutos por defecto.
4. **Operadores y umbrales:** agregar los operadores desde la app web (*Operadores*), que escribe `operators` y `operator_uids` en todos los devices. `operator_uids` también se puede definir a mano (UIDs de las credenciales separados por comas); la app web muestra esas credenciales sin nombre. Los umbrales se pueden definir aquí o desde la app web; mientras tanto el nodo usa sus valores por defecto (3°, 5° y 3 g).
5. **Racks:** crear los racks desde la app web, o como assets de tipo `Rack` con los atributos de arriba.
6. **Rule chain:** importar `root-rule-chain.json` en *Rule chains* y marcarla como raíz.
7. **Dashboard:** importar `monitoreo-de-racks-dashboard.json` en *Dashboards*. El alias `selected_rack` apunta por defecto a un device del tenant original; hay que cambiarlo por uno propio.

Para registrar una credencial nueva, se pasa por un nodo: la lectura denegada aparece en la actividad RFID del rack en la app web, con un botón "Registrar como operador".

## Alarmas

| Alarma | Dónde | Severidad | Cuándo | Se limpia |
|---|---|---|---|---|
| Inclinación | Regla de alarma del perfil | Warning / Critical | `status` es `warning` / `alarm` | Cuando `status` vuelve a `ok` |
| Impacto detectado | Regla de alarma del perfil | Major | Llega un nuevo valor de `impact_g` | Manualmente |
| Acceso no autorizado | Rule chain | Warning | Llega un evento `access` con `granted: false`; el UID va en los detalles | Manualmente |

Las reglas de inclinación e impacto leen el client attribute `service_state`: mientras el rack está en `maintenance` no crean alarmas, y al entrar en `maintenance` se limpia una alarma de inclinación activa.

## Rule chain

Es la rule chain raíz por defecto de ThingsBoard (guarda telemetría y atributos, reenvía los RPC a los devices) con una rama más: cada mensaje de telemetría pasa por el filtro "Acceso denegado", y los que traen un `access` denegado crean la alarma "Acceso no autorizado" en el device.

## Dashboard

Tiene dos estados:

- **Vista general:** tabla de racks, conteos por estado, accesos no autorizados, inclinación de todos los racks, alarmas por tipo, la tabla de alarmas y la actividad reciente de RFID y de estados de servicio.
- **Detalle del rack:** se abre desde la tabla. Muestra el indicador de inclinación, las gráficas de inclinación e impactos, temperatura y humedad, el estado de servicio, las alarmas del rack y su actividad RFID. También tiene los controles: un interruptor del buzzer, un botón por estado de servicio, "Cancelar cambio", "Asignar tag" y una terminal de RPC.

Los botones de estado de servicio envían `requestServiceState` con `channel: "thingsboard"`. Como cualquier otro cambio, solo se aplica cuando un operador pasa su credencial por el nodo.
