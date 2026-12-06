import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/node_control_repository.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/services/ble_service.dart';

final serviceStateRepositoryProvider = Provider<ServiceStateRepository>((ref) {
  final repository = ServiceStateRepository(ref.watch(bleServiceProvider), ref.watch(nodeControlRepositoryProvider));
  ref.onDispose(repository.disconnectAll);
  return repository;
});

// bleUnconfirmed: written over BLE, but the node's answer never arrived
enum CommandChannel { ble, bleUnconfirmed, wifi }

typedef _BleUpdate = ({String nodeId, BleNodeStatus? status});

// Service state changes go to the node over BLE when it is nearby, and over Wi-Fi (RPC) otherwise
class ServiceStateRepository {
  ServiceStateRepository(this._ble, this._wifi);

  final BleService _ble;
  final NodeControlRepository _wifi;
  final _links = <String, BleNodeLink>{};
  final _subscriptions = <String, StreamSubscription<void>>{};
  final _lastStatus = <String, BleNodeStatus>{};
  final _updates = StreamController<_BleUpdate>.broadcast();

  // What the node reports over BLE while it is connected; null once the connection closes
  Stream<BleNodeStatus?> watchBleStatus(String nodeId) =>
      _updates.stream.where((update) => update.nodeId == nodeId).map((update) => update.status);

  bool isLinked(String nodeId) => _links.containsKey(nodeId);

  // Looks for the node over BLE first; the mac gives its advertised name
  Future<CommandChannel> requestServiceState(String nodeId, String? mac, ServiceState to, String reason) => _send(
    nodeId,
    mac,
    {'cmd': 'request', 'to': to.name, 'reason': reason},
    viaWifi: () => _wifi.requestServiceState(nodeId, to, reason),
  );

  // Uses BLE only if the node is already connected, so cancelling doesn't wait for a scan
  Future<CommandChannel> cancelServiceRequest(String nodeId) =>
      _send(nodeId, null, {'cmd': 'cancel'}, viaWifi: () => _wifi.cancelServiceRequest(nodeId));

  Future<CommandChannel> _send(
    String nodeId,
    String? mac,
    Map<String, Object?> command, {
    required Future<void> Function() viaWifi,
  }) async {
    final link = _links[nodeId] ?? (mac == null ? null : await _connect(nodeId, mac));

    if (link != null) {
      try {
        final reply = await link.send(command);
        if (reply['err'] case final String error when error.isNotEmpty) throw NodeCommandRejected(error);
        return CommandChannel.ble;
      } on NodeCommandRejected {
        rethrow;
      } on BleCommandUnconfirmed {
        return CommandChannel.bleUnconfirmed; // sending it again over Wi-Fi could repeat it
      } on Exception {
        await disconnect(nodeId); // the link broke: try Wi-Fi
      }
    }

    await viaWifi();
    return CommandChannel.wifi;
  }

  Future<BleNodeLink?> _connect(String nodeId, String mac) async {
    final link = await _ble.connect(bleNameForMac(mac));
    if (link == null) return null;

    _links[nodeId] = link;
    _subscriptions[nodeId] = link.statuses.listen((json) => _emit(nodeId, json));
    unawaited(link.disconnected.then((_) => _forget(nodeId, link)));
    try {
      _emit(nodeId, await link.read());
    } on Exception {
      // the notifications bring the status anyway
    }
    return link;
  }

  void _emit(String nodeId, BleJson json) {
    final status = BleNodeStatus.fromJson(json, DateTime.now(), previous: _lastStatus[nodeId]);
    _lastStatus[nodeId] = status;
    _updates.add((nodeId: nodeId, status: status));
  }

  void _forget(String nodeId, BleNodeLink link) {
    if (!identical(_links[nodeId], link)) return;
    _links.remove(nodeId);
    _lastStatus.remove(nodeId);
    unawaited(_subscriptions.remove(nodeId)?.cancel());
    _updates.add((nodeId: nodeId, status: null));
  }

  Future<void> disconnect(String nodeId) async {
    final link = _links[nodeId];
    if (link == null) return;
    _forget(nodeId, link);
    try {
      await link.disconnect();
    } on Exception {
      // already gone
    }
  }

  Future<void> disconnectAll() async {
    for (final nodeId in [..._links.keys]) {
      await disconnect(nodeId);
    }
  }
}
