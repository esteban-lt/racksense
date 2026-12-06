import 'dart:async';
import 'dart:convert';

import 'package:flutter_blue_plus/flutter_blue_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final bleServiceProvider = Provider<BleService>((ref) => const BleService());

typedef BleJson = Map<String, dynamic>;

// GATT service of the node firmware
final _serviceUuid = Guid('7a1e0001-4b5d-4c8a-9f3e-2d6c8b1a5e90');
final _statusUuid = Guid('7a1e0002-4b5d-4c8a-9f3e-2d6c8b1a5e90');
final _commandUuid = Guid('7a1e0003-4b5d-4c8a-9f3e-2d6c8b1a5e90');

class BleService {
  const BleService();

  // Null when Bluetooth is missing, off or not allowed, or the node isn't nearby
  Future<BleNodeLink?> connect(String name, {Duration scanTimeout = const Duration(seconds: 4)}) async {
    try {
      if (!await FlutterBluePlus.isSupported) return null;
      final adapter = await FlutterBluePlus.adapterState
          .firstWhere((state) => state != BluetoothAdapterState.unknown)
          .timeout(const Duration(seconds: 3), onTimeout: () => BluetoothAdapterState.unknown);
      if (adapter != BluetoothAdapterState.on) return null;

      final device = await _find(name, scanTimeout);
      if (device == null) return null;

      try {
        await device.connect(license: License.nonprofit, timeout: const Duration(seconds: 10));
        final services = await device.discoverServices();
        final service = services.firstWhere((service) => service.uuid == _serviceUuid);
        BluetoothCharacteristic characteristic(Guid uuid) =>
            service.characteristics.firstWhere((characteristic) => characteristic.uuid == uuid);

        final status = characteristic(_statusUuid);
        await status.setNotifyValue(true);
        return BleNodeLink(device, status, characteristic(_commandUuid));
      } on Object {
        await device.disconnect();
        return null;
      }
    } on Exception {
      return null;
    }
  }

  Future<BluetoothDevice?> _find(String name, Duration timeout) async {
    final found = Completer<BluetoothDevice?>();
    final subscription = FlutterBluePlus.onScanResults.listen((results) {
      for (final result in results) {
        if (result.advertisementData.advName == name && !found.isCompleted) found.complete(result.device);
      }
    });

    try {
      await FlutterBluePlus.startScan(withNames: [name], timeout: timeout);
      return await found.future.timeout(timeout, onTimeout: () => null);
    } finally {
      await subscription.cancel();
      await FlutterBluePlus.stopScan();
    }
  }
}

class BleCommandUnconfirmed implements Exception {
  const BleCommandUnconfirmed();
}

// An open connection to one node
class BleNodeLink {
  BleNodeLink(this._device, this._status, this._command);

  final BluetoothDevice _device;
  final BluetoothCharacteristic _status;
  final BluetoothCharacteristic _command;

  // Notifications of the status characteristic; a value that can't be read is skipped
  Stream<BleJson> get statuses => _status.onValueReceived.expand((value) => [?_decode(value)]);

  // Completes when the node goes out of range or the connection is closed
  Future<void> get disconnected =>
      _device.connectionState.firstWhere((state) => state == BluetoothConnectionState.disconnected);

  Future<BleJson> read() async => _decode(await _status.read()) ?? {};

  // Writes a command and waits for the status that answers it (the node counts the commands in c).
  // Throws BleCommandUnconfirmed when the write went through but no answer arrived: the node may
  // have run it, so the caller must not send it again over another channel.
  Future<BleJson> send(Map<String, Object?> command) async {
    final before = _countOf(await read());
    final reply = statuses.firstWhere((status) => _countOf(status) > before).timeout(const Duration(seconds: 5));

    try {
      await _command.write(utf8.encode(jsonEncode(command)), allowLongWrite: true);
    } on Object {
      reply.ignore();
      rethrow;
    }

    try {
      return await reply;
    } on TimeoutException {
      throw const BleCommandUnconfirmed();
    }
  }

  Future<void> disconnect() => _device.disconnect();

  static int _countOf(BleJson status) => (status['c'] as num?)?.toInt() ?? 0;

  static BleJson? _decode(List<int> value) {
    try {
      final json = jsonDecode(utf8.decode(value));
      return json is BleJson ? json : null;
    } on FormatException {
      return null;
    }
  }
}
