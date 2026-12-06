[English](README.md) | **Español**

# RackSense · Firmware ESP32

Firmware del nodo de cada rack. Mide la inclinación, la vibración y los impactos del rack, lee la temperatura y la humedad del ambiente, y se comunica con ThingsBoard por MQTT. También identifica el rack y a los operadores con RFID y acepta solicitudes de cambio de estado de servicio por Bluetooth (BLE).

La detección, los LEDs, el buzzer y la validación de credenciales se ejecutan en el propio nodo, así que siguen funcionando cuando el Wi-Fi o ThingsBoard no están disponibles.

## Hardware

| Componente | Uso | Pines del ESP32 |
|---|---|---|
| MPU6050 (I2C) | Acelerómetro: inclinación, vibración e impactos | SDA 21, SCL 22 |
| RC522 (SPI) | Lee el tag del rack y las credenciales de los operadores | SS 5, RST 4, SCK 18, MISO 19, MOSI 23 |
| DHT11 (módulo de 3 pines) | Temperatura y humedad | 32 |
| LEDs verde, amarillo y rojo | Estado | 27, 26, 33 |
| Buzzer activo | Alarma y avisos | 25 |

## Instalación

1. Instalar el paquete de placas ESP32 en el Arduino IDE y estas librerías:
   - PubSubClient
   - MFRC522
   - ArduinoJson (v7)
   - DHT sensor library y Adafruit Unified Sensor
   - NimBLE-Arduino (2.x)
2. Copiar `firmware/secrets.example.h` a `firmware/secrets.h` y completarlo. `secrets.h` está ignorado por git.

   | Constante | Valor |
   |---|---|
   | `WIFI_SSID`, `WIFI_PASS` | Red Wi-Fi de 2.4 GHz |
   | `TB_HOST`, `TB_PORT` | `thingsboard.cloud` y `1883` (`eu.thingsboard.cloud` para cuentas de la UE) |
   | `TB_TOKEN` | Access token del device del nodo en ThingsBoard (uno por nodo) |

3. Abrir `firmware/firmware.ino`, seleccionar la placa ESP32 y cargar el sketch. Si no cabe en la partición por defecto, elegir el esquema de partición *Huge APP*.
4. Abrir el monitor serial a 115200 baudios para seguir el arranque, las conexiones y cada mensaje enviado.

En el primer arranque el nodo hace una prueba de LEDs y buzzer y, si no tiene una calibración guardada, se calibra solo a los 3 segundos: el rack debe estar quieto y a plomo.

## Cómo funciona

### Medición

El MPU6050 se lee cada 20 ms en el rango de ±4 g.

- **Inclinación:** usa la aceleración con un filtro pasa bajas, así que los golpes cortos casi no la mueven. Se mide respecto a una referencia tomada en la calibración, por lo que el nodo se puede montar en cualquier orientación. Reporta el ángulo total (`tilt`), frente/atrás (`tilt_x`) y lateral (`tilt_y`).
- **Estado:** `ok`, `warning` o `alarm`, según la inclinación y los umbrales `tilt_warn_deg` y `tilt_alarm_deg`. Para subir de nivel la inclinación debe mantenerse 800 ms, y para bajar hay una histéresis de 0.5°.
- **Vibración:** RMS de la aceleración sin filtrar alrededor de 1 g, enviada como `vib_rms`.
- **Impactos:** cuando la aceleración sin filtrar supera `impact_g`, el nodo envía un evento de impacto de inmediato (como máximo uno cada 2 s).
- **Temperatura y humedad:** DHT11, leído cada 2 s.

Si no se puede leer el MPU6050, el nodo lo indica en el monitor serial (como máximo cada 5 s) y sigue funcionando: publica los últimos valores, el DHT11 y la señal, y atiende RFID, RPC y BLE.

La telemetría se envía cada 5 segundos y, además, en cuanto cambia el estado.

### Calibración

La calibración promedia la aceleración durante 2 segundos y guarda la dirección "arriba" en la memoria flash. Se rechaza si el rack se está moviendo o si la lectura no se acerca a 1 g. Se ejecuta en el primer arranque, después de asignar un tag de rack nuevo y al recibir el RPC `calibrate`.

### Umbrales y credenciales

Los umbrales y la lista de credenciales de operador (`operator_uids`, que se administra desde la app web) son shared attributes de ThingsBoard. El nodo los pide al conectarse, recibe cada cambio en vivo y los guarda en flash. Los umbrales fuera de rango se ignoran.

### Tarjetas RFID

| Situación | Credencial de operador | Cualquier otra tarjeta |
|---|---|---|
| Cambio de servicio pendiente | Aplica el cambio (pitido largo) | Pitido corto si es el tag del propio rack; si no, se rechaza (pitido doble) |
| Ventana de asignación abierta | Se ignora (pitido doble): una credencial nunca se vuelve tag de rack | Se vuelve el tag del rack (`rack_uid`); si el tag cambió, el nodo se recalibra |
| Nada pendiente | Pitido corto | Pitido corto si es el tag del propio rack; si no, se rechaza (pitido doble) |

Cada lectura de credencial se envía como un evento `access`. Una tarjeta rechazada crea la alarma "Acceso no autorizado" en ThingsBoard. La misma tarjeta se ignora durante 2 segundos después de leerla.

> El UID de un tag RFID se puede clonar. Las credenciales registran quién confirmó cada cambio; no son un control de acceso fuerte.

### Estado de servicio

Una solicitud de cambio (por RPC o BLE) queda pendiente durante 30 segundos, esperando una credencial de operador. Solo puede haber una solicitud pendiente a la vez. Al aplicarse, el nodo guarda el nuevo estado en flash y envía un `service_event` con el estado anterior, el nuevo, la credencial, el canal y el motivo. Si en ese momento no hay red, el evento se guarda en flash y se envía cuando el nodo se reconecta.

### LEDs y buzzer

De mayor a menor prioridad:

| Situación | LEDs | Buzzer |
|---|---|---|
| Alarma de inclinación (salvo en `maintenance`) | Rojo fijo | Encendido, hasta silenciarlo |
| Cambio de servicio pendiente | Secuencia verde → amarillo → rojo | |
| Ventana de asignación abierta | Verde parpadeando rápido | |
| `inspection` | Verde y amarillo alternando | |
| `damaged` | Rojo parpadeando lento | |
| `maintenance` | Amarillo y rojo alternando | Apagado |
| Sin conexión MQTT | Amarillo parpadeando | |
| `warning` | Amarillo fijo | |
| `ok` | Verde fijo | |

### Conexión

- El Wi-Fi usa DHCP y reconexión automática. Si sigue caído después de 10 segundos, el nodo fuerza una reconexión. MQTT reintenta cada 5 segundos.
- El client id de MQTT se arma con la MAC, así que varios nodos nunca se desconectan entre sí.
- Al conectarse, el nodo sincroniza la hora por NTP y vuelve a publicar su información y su estado actual.

### Bluetooth (BLE)

El nodo se anuncia como `RackSense-XXXX`, con los últimos 4 dígitos hexadecimales de su MAC de Wi-Fi. Expone un servicio GATT (`7a1e0001-4b5d-4c8a-9f3e-2d6c8b1a5e90`) con dos características en JSON compacto:

| Característica | UUID | Propiedades | Contenido |
|---|---|---|---|
| `status` | `7a1e0002-…` | read, notify | `{ s, t, svc, req: { to, st, ch, exp }, c, err, wifi }` |
| `command` | `7a1e0003-…` | write | `{ "cmd": "request", "to": "maintenance", "reason": "..." }` o `{ "cmd": "cancel" }` |

`status` se notifica cuando algo cambia y al menos cada 5 segundos. `c` cuenta los comandos recibidos y `err` guarda el error del último, para que la app sepa si su escritura se aceptó. No hace falta emparejar: cualquiera cerca puede pedir un cambio, pero solo una credencial lo aplica.

## Datos MQTT

**Telemetría** (`v1/devices/me/telemetry`)

| Clave | Contenido |
|---|---|
| `tilt`, `tilt_x`, `tilt_y` | Inclinación en grados |
| `vib_rms` | Vibración (g) |
| `ax`, `ay`, `az` | Aceleración sin filtrar (g) |
| `temperature`, `humidity` | DHT11 (no se envía si la lectura falla) |
| `status` | `ok`, `warning` o `alarm` |
| `rssi` | Señal Wi-Fi (dBm) |
| `impact`, `impact_g` | Evento de impacto y su pico (g) |
| `access` | Lectura de tarjeta: `{ uid, granted, action }` |
| `service_event` | Cambio aplicado: `{ from, to, badge_uid, channel, reason }` |

**Client attributes** (`v1/devices/me/attributes`)

`mac`, `ip`, `firmware_version`, `rack_uid`, `calibrated`, `calib_status`, `calib_ts`, `buzzer_enabled`, `service_state`, `service_request` (`{ to, channel, status, ts }`) y `assign_status`.

**Shared attributes** (los lee el nodo)

`tilt_warn_deg`, `tilt_alarm_deg`, `impact_g` y `operator_uids` (UIDs separados por comas, en hexadecimal y mayúsculas).

**RPC** (de dos vías; el nodo siempre responde)

| Método | Parámetros | Efecto |
|---|---|---|
| `silenceAlarm` | | Silencia el buzzer hasta que el rack vuelve a `ok` |
| `setBuzzer` | `true` / `false` | Activa o desactiva el buzzer (se guarda en flash) |
| `calibrate` | | Inicia una calibración; el resultado llega en `calib_status` |
| `requestServiceState` | `{ to, reason, channel }` | Abre una solicitud de 30 s; el resultado llega en `service_request` |
| `cancelServiceRequest` | | Cancela la solicitud pendiente |
| `assignRack` | | Abre una ventana de 30 s para leer el tag del rack; el resultado llega en `assign_status` |

Los comandos que tardan responden de inmediato y reportan su resultado después en un atributo, porque ThingsBoard solo espera unos segundos la respuesta de un RPC de dos vías.
