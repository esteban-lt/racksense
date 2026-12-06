**English** | [Español](README.es.md)

# RackSense · Mobile

Flutter app to check the rack status, handle alarms, identify a rack by its NFC tag and control its node. It talks to ThingsBoard Cloud like the web app, and to the nodes directly over Bluetooth (BLE) for service state changes. The UI is in Spanish.

## Features

- Login with a ThingsBoard account; the session can be kept between launches.
- Rack list with live status, search and filters.
- Rack detail with tilt, vibration, last impact, a tilt chart with the thresholds and the recent alarms. From there the alarm can be silenced and the alarms acknowledged.
- Node controls in the rack detail:
  - service state, with a sheet to request a change and a countdown while the node waits for a badge;
  - buzzer on/off;
  - assign the rack tag.
- Alarm list grouped by day, with swipe to acknowledge and a live badge on the tab.
- NFC scan: reading the tag stuck on a rack opens its detail.
- Device list with the connection, assigned rack, MAC, IP, firmware and Wi-Fi signal of each node.
- Light, dark and system themes, an offline banner and a "Escanear tag" shortcut on the app icon.

Racks, thresholds and calibration are managed from the web app.

## How it works

- **API and real time:** a Dio client with an interceptor that adds the JWT and refreshes it on a 401, and a WebSocket to ThingsBoard for live telemetry, attributes and alarm counts. With "keep session" the tokens are saved in secure storage; otherwise they only live in memory.
- **Service state over BLE first:** to request a change, the app looks for the node nearby by its BLE name (`RackSense-XXXX`, taken from the node's MAC) for a few seconds. If it finds it, it writes the command and waits for the node's status to confirm it. If Bluetooth is off, not allowed, or the node isn't nearby, it sends the same request as an RPC over Wi-Fi. The sheet shows which channel was used. Either way, the change is applied only when an operator passes a badge over the node.
- **Buzzer and tag assignment** go over Wi-Fi (RPC) only.
- **Offline nodes:** a node counts as offline when ThingsBoard reports it inactive or when its last status is more than 20 seconds old; the lists check it again every 5 seconds while the WebSocket is connected. If a BLE command was written but the node's answer didn't arrive, the app says so and doesn't resend it over Wi-Fi, so the request isn't repeated.
- **NFC:** the tag UID is read in uppercase hex without separators, the same format the node reports, and matched with the racks' `rfid_uid`.

## Platforms

- **Android**: target platform, tested.
- **iOS**: supported by the code (NFC and Bluetooth permissions included), not built or tested.
- **Web**: development only, to run the app in Chrome. The `web/` folder is not versioned and NFC and BLE are not available there.

NFC and BLE need a real phone; the emulator and Chrome always use Wi-Fi and show the "no NFC" state.

## Setup

Requires Flutter 3.47 (stable).

```bash
flutter pub get
flutter run
```

To run it in Chrome, create the `web/` folder once:

```bash
flutter create --platforms=web .
flutter run -d chrome
```

That command also restores some template files. Discard them:

```bash
git restore .metadata
rm .gitignore test/widget_test.dart
```

The ThingsBoard URL defaults to `https://thingsboard.cloud`. To change it:

```bash
flutter run --dart-define=TB_API_URL=https://my-thingsboard.example
```

## Scripts

| Command | What it does |
|---|---|
| `dart format lib test` | Formats the code |
| `flutter analyze` | Runs the linter |
| `flutter test` | Runs the tests |
| `flutter build apk` | Builds the Android app |

## Structure

MVVM, following the Flutter architecture guide, with Riverpod for state and dependency injection and go_router for navigation.

```
lib/
├── core/        # config, network, router, theme, utils
├── data/        # models, services (API, WebSocket, NFC, BLE), repositories
├── features/    # one folder per feature: view_models/ and views/
└── shared/      # widgets used by several features
test/            # mirrors lib/
```

Services wrap a single source (REST, WebSocket, NFC, BLE, storage); repositories combine them and are what the view models use.

Pull requests that touch `mobile/` run format, analyze, tests and a debug APK build on GitHub Actions.
