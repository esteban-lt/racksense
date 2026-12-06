[English](README.md) | **Español**

# RackSense

Sistema IoT para monitorear racks de almacén. Cada rack tiene un nodo sensor (ESP32) que mide su inclinación, vibración e impactos, y envía los datos a ThingsBoard Cloud por MQTT. Una app web y una app Android leen esos datos en tiempo real, muestran las alarmas y envían comandos de vuelta a los nodos.

## Cómo funciona

```mermaid
flowchart LR
    node["Nodo ESP32<br/>(uno por rack)"] -- "MQTT: telemetría, atributos, RPC" --> tb["ThingsBoard Cloud"]
    tb -- "REST + WebSocket" --> web["App web"]
    tb -- "REST + WebSocket" --> mobile["App móvil"]
    mobile -. "BLE: cambios de estado de servicio" .-> node
```

- **Nodo:** lee un acelerómetro MPU6050 (inclinación, vibración e impactos) y un DHT11 (temperatura y humedad). Calcula el estado del rack (`ok`, `warning`, `alarm`) de forma local, controla los LEDs y el buzzer, y sigue funcionando sin red.
- **ThingsBoard:** guarda la telemetría, crea las alarmas y reenvía los comandos (RPC) a los nodos. Los racks son assets y los nodos son devices.
- **Apps web y móvil:** hablan directamente con la API de ThingsBoard; no hay un backend propio. Usan la API REST para los datos iniciales y la API de WebSocket para las actualizaciones en vivo.

### Racks y nodos

Un rack y su nodo se vinculan con un tag RFID pegado en el rack. El nodo lee el tag con su RC522 y publica el UID como `rack_uid`; el asset del rack guarda el mismo UID en `rfid_uid`. Las apps cruzan ambos valores, así que no hace falta crear relaciones en ThingsBoard. La app móvil usa el mismo tag por NFC para abrir el detalle del rack.

### Estados de servicio

Además del estado del sensor, cada rack tiene un estado de servicio: `operational`, `inspection`, `damaged` o `maintenance`. El nodo es dueño de este estado y lo guarda en su memoria flash. Un cambio se puede pedir desde la web, la app móvil (por BLE o Wi-Fi) o el dashboard de ThingsBoard, pero solo se aplica cuando un operador pasa una credencial RFID válida por el nodo en menos de 30 segundos. En `maintenance` el buzzer se apaga y ThingsBoard no genera alarmas de inclinación ni de impacto.

## Repositorio

| Carpeta | Contenido |
|---|---|
| [`esp32/`](esp32/README.es.md) | Firmware del nodo (Arduino) |
| [`thingsboard/`](thingsboard/README.es.md) | Configuración exportada de ThingsBoard: dashboard, rule chain, device profile y reglas de alarma |
| [`web/`](web/README.es.md) | App web (React + Vite) |
| [`mobile/`](mobile/README.es.md) | App móvil (Flutter, Android) |

Cada carpeta tiene su propio README con la instalación y los detalles técnicos.

## Primeros pasos

1. Configurar ThingsBoard: crear el device profile, los devices y los assets de los racks, e importar el dashboard y la rule chain ([`thingsboard/`](thingsboard/README.es.md)).
2. Cargar el firmware en cada nodo con sus credenciales de Wi-Fi y el token de su device ([`esp32/`](esp32/README.es.md)).
3. Ejecutar la app web ([`web/`](web/README.es.md)) y la app móvil ([`mobile/`](mobile/README.es.md)) e iniciar sesión con la cuenta de ThingsBoard.

## CI

Los pull requests que modifican `web/` o `mobile/` ejecutan lint, tests y build en GitHub Actions (`.github/workflows/`).
