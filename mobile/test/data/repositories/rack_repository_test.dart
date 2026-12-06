import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:rack_monitoring/data/models/rack_status.dart';
import 'package:rack_monitoring/data/models/rack_summary.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/services/device_api.dart';
import 'package:rack_monitoring/data/services/entity_data.dart';
import 'package:rack_monitoring/data/services/rack_api.dart';

class MockRackApi extends Mock implements RackApi {}

class MockDeviceApi extends Mock implements DeviceApi {}

final readAt = DateTime(2026, 11, 15, 10);

Map<String, LatestValue> valuesAt(DateTime timestamp, Map<String, String> values) => {
  for (final MapEntry(:key, :value) in values.entries) key: (timestamp: timestamp, value: value),
};

EntityData rack(String id, {String tag = 'AA11', String name = 'A-01'}) => EntityData(
  id: id,
  latest: {
    'SERVER_ATTRIBUTE': valuesAt(readAt, {'rack_name': name, 'location': 'Pasillo A', 'rfid_uid': tag}),
  },
);

EntityData node(
  String id, {
  String tag = 'AA11',
  DateTime? tagReadAt,
  String active = 'true',
  Map<String, String> telemetry = const {'status': 'ok', 'tilt': '0.8', 'vib_rms': '0.02'},
}) => EntityData(
  id: id,
  latest: {
    'ENTITY_FIELD': valuesAt(readAt, {'name': 'Nodo $id'}),
    'ATTRIBUTE': {
      ...valuesAt(tagReadAt ?? readAt, {'rack_uid': tag}),
      ...valuesAt(readAt, {'active': active}),
    },
    'TIME_SERIES': valuesAt(readAt, telemetry),
  },
);

void main() {
  group('buildRackSummaries', () {
    test('links a rack to the node that read its tag, ignoring letter case', () {
      final [summary] = buildRackSummaries([rack('rack-1', tag: 'aa11')], [node('node-1')], now: readAt);

      expect(summary.rack.nodeId, 'node-1');
      expect(summary.rack.nodeName, 'Nodo node-1');
      expect(summary.status, RackStatus.ok);
      expect(summary.latest?.tilt, 0.8);
    });

    test('gives the rack to the node that read the tag last', () {
      final nodes = [node('old'), node('new', tagReadAt: readAt.add(const Duration(minutes: 5)))];

      expect(buildRackSummaries([rack('rack-1')], nodes, now: readAt).single.rack.nodeId, 'new');
    });

    test('marks a rack without node as offline', () {
      final [summary] = buildRackSummaries([rack('rack-1')], [node('node-1', tag: 'BB22')], now: readAt);

      expect(summary.rack.nodeId, isNull);
      expect(summary.status, RackStatus.offline);
    });

    test('hides the reading of an inactive node but keeps when it was last seen', () {
      final [summary] = buildRackSummaries([rack('rack-1')], [node('node-1', active: 'false')], now: readAt);

      expect(summary.status, RackStatus.offline);
      expect(summary.latest, isNull);
      expect(summary.lastSeen, readAt);
    });

    test('marks the rack offline when the node stopped reporting, even if ThingsBoard still sees it active', () {
      RackSummary rackAt(DateTime now) => buildRackSummaries([rack('rack-1')], [node('node-1')], now: now).single;

      expect(rackAt(readAt.add(staleAfter)).status, RackStatus.ok);
      final stale = rackAt(readAt.add(staleAfter + const Duration(seconds: 1)));
      expect(stale.status, RackStatus.offline);
      expect(stale.lastSeen, readAt);
    });

    test('treats empty values as missing', () {
      final silentNode = node('node-1', telemetry: {'status': '', 'impact_g': ''});
      final [summary] = buildRackSummaries([rack('rack-1')], [silentNode], now: readAt);

      expect(summary.status, RackStatus.offline);
      expect(summary.lastSeen, isNull);
      expect(summary.lastImpact, isNull);
    });
  });

  group('buildNodeSummaries', () {
    test('reads the node details and its rack', () {
      final details = node('node-1', telemetry: {'status': 'ok', 'rssi': '-61'});
      details.latest['ATTRIBUTE']!.addAll(
        valuesAt(readAt, {'mac': '24:6F:28:AA:BB:CC', 'ip': '192.168.1.20', 'firmware_version': '1.2.0'}),
      );

      final [summary] = buildNodeSummaries([rack('rack-1')], [details], now: readAt);

      expect(summary.name, 'Nodo node-1');
      expect(summary.isOnline, isTrue);
      expect((summary.mac, summary.ip, summary.firmwareVersion), ('24:6F:28:AA:BB:CC', '192.168.1.20', '1.2.0'));
      expect(summary.signalDbm, -61);
      expect(summary.lastSeen, readAt);
      expect((summary.rackId, summary.rackName), ('rack-1', 'A-01'));
    });

    test('leaves unassigned the node that lost its rack to a newer reading', () {
      final nodes = [node('old'), node('new', tagReadAt: readAt.add(const Duration(minutes: 5)))];

      final summaries = {
        for (final summary in buildNodeSummaries([rack('rack-1')], nodes, now: readAt)) summary.id: summary,
      };

      expect(summaries['new']?.rackId, 'rack-1');
      expect(summaries['old']?.rackId, isNull);
    });

    test('hides the signal of an offline node and falls back to its last activity', () {
      final lastActivity = DateTime(2026, 11, 14, 22);
      final silentNode = node('node-1', active: 'false', telemetry: {'rssi': '-70'});
      silentNode.latest['ATTRIBUTE']!.addAll(
        valuesAt(readAt, {'lastActivityTime': '${lastActivity.millisecondsSinceEpoch}'}),
      );

      final [summary] = buildNodeSummaries([], [silentNode], now: readAt);

      expect(summary.isOnline, isFalse);
      expect(summary.signalDbm, isNull);
      expect(summary.lastSeen, lastActivity);
    });
  });

  group('watchRackSummaries', () {
    late MockRackApi rackApi;
    late MockDeviceApi deviceApi;
    late StreamController<List<EntityData>> changes;

    setUp(() {
      rackApi = MockRackApi();
      deviceApi = MockDeviceApi();
      changes = StreamController();

      when(rackApi.getRacks).thenAnswer((_) async => [rack('rack-1')]);
      when(deviceApi.getNodes).thenAnswer((_) async => [node('node-1')]);
      when(deviceApi.watchNodes).thenAnswer((_) => changes.stream);
    });

    test('applies live changes on top of the loaded values', () async {
      final summaries = StreamIterator(RackRepository(rackApi, deviceApi, clock: () => readAt).watchRackSummaries());

      await summaries.moveNext();
      expect(summaries.current.single.status, RackStatus.ok);

      final later = readAt.add(const Duration(seconds: 5));
      changes.add([
        EntityData(
          id: 'node-1',
          latest: {
            'TIME_SERIES': valuesAt(later, {'status': 'alarm', 'tilt': '9.5'}),
          },
        ),
      ]);

      await summaries.moveNext();
      final summary = summaries.current.single;
      expect(summary.status, RackStatus.alarm);
      expect(summary.latest, (timestamp: later, tilt: 9.5, vibrationRms: 0.02));
      expect(summary.rack.nodeId, 'node-1');

      await summaries.cancel();
    });

    test('marks the rack offline on a stale check once the node stops reporting', () async {
      var now = readAt;
      final checks = StreamController<void>();
      final repository = RackRepository(rackApi, deviceApi, staleChecks: () => checks.stream, clock: () => now);
      final summaries = StreamIterator(repository.watchRackSummaries());

      await summaries.moveNext();
      expect(summaries.current.single.status, RackStatus.ok);

      // Nothing new until the node goes stale; then one rebuild
      checks.add(null);
      now = readAt.add(staleAfter + const Duration(seconds: 1));
      checks.add(null);

      await summaries.moveNext();
      expect(summaries.current.single.status, RackStatus.offline);

      await summaries.cancel();
      await checks.close();
    });

    test('loads everything again when a node reads another tag', () async {
      // The reload finds the node on another rack and no more changes
      final loadedNodes = [node('node-1'), node('node-1', tag: 'BB22')];
      final liveChanges = [changes.stream, const Stream<List<EntityData>>.empty()];
      when(deviceApi.getNodes).thenAnswer((_) async => [loadedNodes.removeAt(0)]);
      when(deviceApi.watchNodes).thenAnswer((_) => liveChanges.removeAt(0));

      final summaries = StreamIterator(RackRepository(rackApi, deviceApi, clock: () => readAt).watchRackSummaries());
      await summaries.moveNext();
      expect(summaries.current.single.rack.nodeId, 'node-1');

      changes.add([
        EntityData(
          id: 'node-1',
          latest: {
            'ATTRIBUTE': valuesAt(readAt, {'rack_uid': 'BB22'}),
          },
        ),
      ]);

      await summaries.moveNext();
      expect(summaries.current.single.rack.nodeId, isNull);
      verify(rackApi.getRacks).called(2);
    });
  });

  group('silenceAlarm', () {
    late MockDeviceApi deviceApi;

    setUp(() => deviceApi = MockDeviceApi());

    test('completes when the node accepts the command', () async {
      when(() => deviceApi.sendCommand('node-1', 'silenceAlarm')).thenAnswer((_) async => {'ok': true});

      await expectLater(RackRepository(MockRackApi(), deviceApi).silenceAlarm('node-1'), completes);
    });

    test('fails when the node rejects the command', () async {
      when(() => deviceApi.sendCommand(any(), any())).thenAnswer((_) async => {'ok': false, 'error': 'busy'});

      await expectLater(
        RackRepository(MockRackApi(), deviceApi).silenceAlarm('node-1'),
        throwsA(isA<NodeCommandRejected>().having((error) => error.reason, 'reason', 'busy')),
      );
    });
  });
}
