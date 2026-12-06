import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/data/models/node_summary.dart';
import 'package:rack_monitoring/data/models/rack.dart';
import 'package:rack_monitoring/data/models/rack_status.dart';
import 'package:rack_monitoring/data/models/rack_summary.dart';
import 'package:rack_monitoring/data/models/thresholds.dart';
import 'package:rack_monitoring/data/services/device_api.dart';
import 'package:rack_monitoring/data/services/entity_data.dart';
import 'package:rack_monitoring/data/services/rack_api.dart';
import 'package:rack_monitoring/data/services/thingsboard_socket.dart';

final rackRepositoryProvider = Provider<RackRepository>((ref) {
  final socket = ref.watch(thingsboardSocketProvider);
  return RackRepository(
    ref.watch(rackApiProvider),
    ref.watch(deviceApiProvider),
    // Without the socket, old values say nothing about the nodes
    staleChecks: () => Stream<void>.periodic(staleCheckInterval).where((_) => !socket.isReconnecting.value),
  );
});

const staleCheckInterval = Duration(seconds: 5);

class RackRepository {
  const RackRepository(
    this._rackApi,
    this._deviceApi, {
    Stream<void> Function()? staleChecks,
    DateTime Function()? clock,
  }) : _staleChecks = staleChecks ?? Stream<void>.empty,
       _clock = clock ?? DateTime.now;

  final RackApi _rackApi;
  final DeviceApi _deviceApi;

  // A node that stops publishing sends nothing, so the nodes are checked again on these ticks
  final Stream<void> Function() _staleChecks;
  final DateTime Function() _clock;

  // Emits every rack with its node values, and again on each live change
  Stream<List<RackSummary>> watchRackSummaries() => _watchRacksAndNodes(buildRackSummaries);

  // Emits every node with its assigned rack, and again on each live change
  Stream<List<NodeSummary>> watchNodeSummaries() => _watchRacksAndNodes(buildNodeSummaries);

  Stream<T> _watchRacksAndNodes<T>(
    T Function(List<EntityData> racks, Iterable<EntityData> nodes, {DateTime? now}) build,
  ) async* {
    while (true) {
      final (racks, nodes) = await (_rackApi.getRacks(), _deviceApi.getNodes()).wait;
      final nodeById = {for (final node in nodes) node.id: node};
      var staleIds = _staleNodeIds(nodeById.values);
      yield build(racks, nodes, now: _clock());

      var hasNewLinks = false;
      await for (final changes in _changesAndStaleChecks()) {
        // A tick: only rebuild when a node went stale since the last time
        if (changes == null) {
          final nextStaleIds = _staleNodeIds(nodeById.values);
          if (nextStaleIds.length == staleIds.length && nextStaleIds.containsAll(staleIds)) continue;
          staleIds = nextStaleIds;
          yield build(racks, nodeById.values, now: _clock());
          continue;
        }

        for (final change in changes) {
          final previous = nodeById[change.id];
          final merged = mergeNodeValues(previous, change);
          hasNewLinks = hasNewLinks || previous == null || rackTagChanged(previous, merged);
          nodeById[change.id] = merged;
        }

        // A node moved to another rack: load everything again
        if (hasNewLinks) break;
        staleIds = _staleNodeIds(nodeById.values);
        yield build(racks, nodeById.values, now: _clock());
      }

      if (!hasNewLinks) return;
    }
  }

  Set<String> _staleNodeIds(Iterable<EntityData> nodes) {
    final now = _clock();
    return {
      for (final node in nodes)
        if (isStale(_statusAt(node), now)) node.id,
    };
  }

  // Live changes, with a null in between on every stale check
  Stream<List<EntityData>?> _changesAndStaleChecks() {
    StreamSubscription<List<EntityData>>? changes;
    StreamSubscription<void>? checks;
    late final StreamController<List<EntityData>?> controller;

    controller = StreamController(
      onListen: () {
        changes = _deviceApi.watchNodes().listen(
          controller.add,
          onError: controller.addError,
          onDone: controller.close,
        );
        checks = _staleChecks().listen((_) => controller.add(null));
      },
      onCancel: () async {
        await checks?.cancel();
        await changes?.cancel();
      },
    );
    return controller.stream;
  }

  Future<Thresholds> getThresholds(String nodeId) async =>
      Thresholds.fromAttributes(await _deviceApi.getAttributes(nodeId, Thresholds.attributeKeys));

  // Turns the buzzer off until the rack is back to normal
  Future<void> silenceAlarm(String nodeId) async {
    throwIfRejected(await _deviceApi.sendCommand(nodeId, 'silenceAlarm'));
  }
}

class NodeCommandRejected implements Exception {
  const NodeCommandRejected(this.reason);

  final String reason;
}

// The node answers an RPC with { ok: false, error } when it refuses the command
void throwIfRejected(Object? reply) {
  if (reply is Map && reply['ok'] == false) throw NodeCommandRejected('${reply['error'] ?? 'rejected'}');
}

EntityData mergeNodeValues(EntityData? previous, EntityData change) => EntityData(
  id: change.id,
  latest: {
    for (final type in {...?previous?.latest.keys, ...change.latest.keys})
      type: {...?previous?.latest[type], ...?change.latest[type]},
  },
);

bool rackTagChanged(EntityData previous, EntityData next) => _rackTagOf(previous) != _rackTagOf(next);

String? _rackTagOf(EntityData node) => node.valueOf('ATTRIBUTE', 'rack_uid')?.toUpperCase();

// A rack belongs to the node that read its RFID tag last
Map<String, EntityData> _nodeByTag(Iterable<EntityData> nodes) {
  final readings = nodes.where((node) => _rackTagOf(node) != null).toList()
    ..sort((first, second) => _rackTagReadAt(second).compareTo(_rackTagReadAt(first)));

  final nodeByTag = <String, EntityData>{};
  for (final node in readings) {
    nodeByTag.putIfAbsent(_rackTagOf(node)!, () => node);
  }
  return nodeByTag;
}

String? _tagOfRack(EntityData rack) => rack.valueOf('SERVER_ATTRIBUTE', 'rfid_uid')?.toUpperCase();

String _nameOfRack(EntityData rack) =>
    rack.valueOf('SERVER_ATTRIBUTE', 'rack_name') ?? rack.valueOf('ENTITY_FIELD', 'name') ?? '';

DateTime? _statusAt(EntityData node) => node.latest['TIME_SERIES']?['status']?.timestamp;

List<RackSummary> buildRackSummaries(Iterable<EntityData> racks, Iterable<EntityData> nodes, {DateTime? now}) {
  final nodeByTag = _nodeByTag(nodes);
  return [for (final rack in racks) _toRackSummary(rack, nodeByTag[_tagOfRack(rack)], now ?? DateTime.now())];
}

List<NodeSummary> buildNodeSummaries(Iterable<EntityData> racks, Iterable<EntityData> nodes, {DateTime? now}) {
  final nodeByTag = _nodeByTag(nodes);
  final rackByNodeId = {
    for (final rack in racks)
      if (nodeByTag[_tagOfRack(rack)] case final node?) node.id: rack,
  };

  return [for (final node in nodes) _toNodeSummary(node, rackByNodeId[node.id], now ?? DateTime.now())];
}

NodeSummary _toNodeSummary(EntityData node, EntityData? rack, DateTime now) {
  final isOnline = node.valueOf('ATTRIBUTE', 'active') == 'true' && !isStale(_statusAt(node), now);
  final lastActivity = int.tryParse(node.valueOf('ATTRIBUTE', 'lastActivityTime') ?? '');
  final signal = node.valueOf('TIME_SERIES', 'rssi');

  return NodeSummary(
    id: node.id,
    name: node.valueOf('ENTITY_FIELD', 'name') ?? '',
    isOnline: isOnline,
    mac: node.valueOf('ATTRIBUTE', 'mac'),
    ip: node.valueOf('ATTRIBUTE', 'ip'),
    firmwareVersion: node.valueOf('ATTRIBUTE', 'firmware_version'),
    signalDbm: isOnline && signal != null ? double.parse(signal).round() : null,
    lastSeen: switch ((node.latest['TIME_SERIES']?['status'], lastActivity)) {
      (final status?, _) when node.valueOf('TIME_SERIES', 'status') != null => status.timestamp,
      (_, final milliseconds?) => DateTime.fromMillisecondsSinceEpoch(milliseconds),
      _ => null,
    },
    rackId: rack?.id,
    rackName: rack == null ? null : _nameOfRack(rack),
  );
}

DateTime _rackTagReadAt(EntityData node) => node.latest['ATTRIBUTE']!['rack_uid']!.timestamp;

RackSummary _toRackSummary(EntityData rack, EntityData? node, DateTime now) {
  final telemetry = node?.latest['TIME_SERIES'] ?? {};
  final reported = node?.valueOf('TIME_SERIES', 'status');
  final status = RackStatus.resolve(
    reported,
    isActive: node?.valueOf('ATTRIBUTE', 'active') == 'true',
    reportedAt: node == null ? null : _statusAt(node),
    now: now,
  );
  final impact = node?.valueOf('TIME_SERIES', 'impact_g');

  double valueOf(String key) => double.tryParse(telemetry[key]?.value ?? '') ?? 0;

  return RackSummary(
    rack: Rack(
      id: rack.id,
      name: _nameOfRack(rack),
      location: rack.valueOf('SERVER_ATTRIBUTE', 'location') ?? '',
      rfidUid: rack.valueOf('SERVER_ATTRIBUTE', 'rfid_uid'),
      nodeId: node?.id,
      nodeName: node?.valueOf('ENTITY_FIELD', 'name'),
    ),
    status: status,
    latest: status == RackStatus.offline
        ? null
        : (timestamp: telemetry['status']!.timestamp, tilt: valueOf('tilt'), vibrationRms: valueOf('vib_rms')),
    lastSeen: reported == null ? null : telemetry['status']!.timestamp,
    lastImpact: impact == null ? null : (timestamp: telemetry['impact_g']!.timestamp, impactG: double.parse(impact)),
  );
}
