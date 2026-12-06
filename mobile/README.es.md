[English](README.md) | **Español**

# RackSense · Móvil

App en Flutter para consultar el estado de los racks, atender alarmas, identificar un rack por su tag NFC y controlar su nodo. Se comunica con ThingsBoard Cloud igual que la app web, y directamente con los nodos por Bluetooth (BLE) para los cambios de estado de servicio. La interfaz está en español.

## Funciones

- Inicio de sesión con una cuenta de ThingsBoard; la sesión se puede mantener entre aperturas.
- Lista de racks con estado en vivo, búsqueda y filtros.
- Detalle del rack con inclinación, vibración, último impacto, una gráfica de inclinación con los umbrales y las alarmas recientes. Desde ahí se puede silenciar la alarma y reconocer las alarmas.
- Controles del nodo en el detalle del rack:
  - estado de servicio, con una hoja para pedir un cambio y una cuenta regresiva mientras el nodo espera la credencial;
  - activar o desactivar el buzzer;
  - asignar el tag del rack.
- Lista de alarmas agrupadas por día, con deslizar para reconocer y un contador en vivo en la pestaña.
- Escaneo NFC: leer el tag pegado en un rack abre su detalle.
- Lista de dispositivos con la conexión, el rack asignado, la MAC, la IP, el firmware y la señal Wi-Fi de cada nodo.
- Tema claro, oscuro y del sistema, un aviso de sin conexión y un acceso directo "Escanear tag" en el ícono de la app.

Los racks, los umbrales y la calibración se administran desde la app web.

## Cómo funciona

- **API y tiempo real:** un cliente de Dio con un interceptor que agrega el JWT y lo renueva ante un 401, y un WebSocket con ThingsBoard para la telemetría, los atributos y el conteo de alarmas en vivo. Con "mantener sesión" los tokens se guardan en almacenamiento seguro; si no, solo viven en memoria.
- **Estado de servicio por BLE primero:** para pedir un cambio, la app busca el nodo cerca por su nombre BLE (`RackSense-XXXX`, que se obtiene de la MAC del nodo) durante unos segundos. Si lo encuentra, escribe el comando y espera a que el estado del nodo lo confirme. Si el Bluetooth está apagado, no tiene permiso o el nodo no está cerca, envía la misma solicitud como RPC por Wi-Fi. La hoja muestra qué canal se usó. En cualquier caso, el cambio solo se aplica cuando un operador pasa su credencial por el nodo.
- **Buzzer y asignación de tag** van solo por Wi-Fi (RPC).
- **Nodos sin conexión:** un nodo cuenta como sin conexión cuando ThingsBoard lo reporta inactivo o cuando su último estado tiene más de 20 segundos; las listas lo revisan cada 5 segundos mientras el WebSocket está conectado. Si un comando por BLE se escribió pero no llegó la respuesta del nodo, la app lo avisa y no lo reenvía por Wi-Fi, para no repetir la solicitud.
- **NFC:** el UID del tag se lee en hexadecimal, en mayúsculas y sin separadores, el mismo formato que reporta el nodo, y se compara con el `rfid_uid` de los racks.

## Plataformas

- **Android**: plataforma objetivo, probada.
- **iOS**: soportada en el código (incluye los permisos de NFC y Bluetooth), no compilada ni probada.
- **Web**: solo para desarrollo, para ejecutar la app en Chrome. La carpeta `web/` no se versiona y ahí no hay NFC ni BLE.

NFC y BLE necesitan un teléfono real; el emulador y Chrome siempre usan Wi-Fi y muestran el estado "sin NFC".

## Instalación

Requiere Flutter 3.47 (stable).

```bash
flutter pub get
flutter run
```

Para ejecutarla en Chrome, crear la carpeta `web/` una vez:

```bash
flutter create --platforms=web .
flutter run -d chrome
```

Ese comando también restaura algunos archivos de la plantilla. Hay que descartarlos:

```bash
git restore .metadata
rm .gitignore test/widget_test.dart
```

La URL de ThingsBoard es `https://thingsboard.cloud` por defecto. Para cambiarla:

```bash
flutter run --dart-define=TB_API_URL=https://mi-thingsboard.example
```

## Scripts

| Comando | Qué hace |
|---|---|
| `dart format lib test` | Formatea el código |
| `flutter analyze` | Ejecuta el linter |
| `flutter test` | Ejecuta los tests |
| `flutter build apk` | Compila la app de Android |

## Estructura

MVVM, siguiendo la guía de arquitectura de Flutter, con Riverpod para el estado y la inyección de dependencias y go_router para la navegación.

```
lib/
├── core/        # configuración, red, rutas, tema, utilidades
├── data/        # modelos, services (API, WebSocket, NFC, BLE), repositorios
├── features/    # una carpeta por funcionalidad: view_models/ y views/
└── shared/      # widgets que usan varias funcionalidades
test/            # refleja la estructura de lib/
```

Los services envuelven una sola fuente (REST, WebSocket, NFC, BLE, almacenamiento); los repositorios los combinan y son los que usan los view models.

Los pull requests que modifican `mobile/` ejecutan formato, análisis, tests y un build de APK de depuración en GitHub Actions.
