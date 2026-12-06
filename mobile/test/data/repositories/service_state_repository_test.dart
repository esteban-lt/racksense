import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/node_control_repository.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/repositories/service_state_repository.dart';
import 'package:rack_monitoring/data/services/ble_service.dart';

class MockBleService extends Mock implements BleService {}

class MockBleNodeLink extends Mock implements BleNodeLink {}

class MockNodeControlRepository extends Mock implements NodeControlRepository {}

const mac = '24:6F:28:A1:B2:C3';

void main() {
  late MockBleService ble;
  late MockNodeControlRepository wifi;
  late MockBleNodeLink link;
  late ServiceStateRepository repository;

  setUp(() {
    ble = MockBleService();
    wifi = MockNodeControlRepository();
    link = MockBleNodeLink();
    repository = ServiceStateRepository(ble, wifi);

    when(() => link.statuses).thenAnswer((_) => const Stream.empty());
    when(() => link.disconnected).thenAnswer((_) => Completer<void>().future);
    when(() => link.read()).thenAnswer((_) async => {'svc': 'operational', 'c': 0});
    when(() => link.disconnect()).thenAnswer((_) async {});
    when(() => wifi.requestServiceState(any(), any(), any())).thenAnswer((_) async {});
    when(() => wifi.cancelServiceRequest(any())).thenAnswer((_) async {});
  });

  setUpAll(() => registerFallbackValue(ServiceState.operational));

  test('sends the request over BLE when the node is nearby', () async {
    when(() => ble.connect('RackSense-B2C3')).thenAnswer((_) async => link);
    when(() => link.send(any())).thenAnswer((_) async => {'svc': 'operational', 'c': 1});

    final channel = await repository.requestServiceState('node-1', mac, ServiceState.maintenance, 'revisión');

    expect(channel, CommandChannel.ble);
    verify(() => link.send({'cmd': 'request', 'to': 'maintenance', 'reason': 'revisión'})).called(1);
    verifyNever(() => wifi.requestServiceState(any(), any(), any()));
  });

  test('falls back to Wi-Fi when the node is not found over BLE', () async {
    when(() => ble.connect(any())).thenAnswer((_) async => null);

    final channel = await repository.requestServiceState('node-1', mac, ServiceState.damaged, '');

    expect(channel, CommandChannel.wifi);
    verify(() => wifi.requestServiceState('node-1', ServiceState.damaged, '')).called(1);
  });

  test('falls back to Wi-Fi without a MAC to look for', () async {
    final channel = await repository.requestServiceState('node-1', null, ServiceState.damaged, '');

    expect(channel, CommandChannel.wifi);
    verifyNever(() => ble.connect(any()));
  });

  test('falls back to Wi-Fi when the BLE link breaks', () async {
    when(() => ble.connect(any())).thenAnswer((_) async => link);
    when(() => link.send(any())).thenThrow(TimeoutException('no answer'));

    final channel = await repository.requestServiceState('node-1', mac, ServiceState.damaged, '');

    expect(channel, CommandChannel.wifi);
    expect(repository.isLinked('node-1'), isFalse);
  });

  test('does not repeat the request over Wi-Fi when the BLE write went through without an answer', () async {
    when(() => ble.connect(any())).thenAnswer((_) async => link);
    when(() => link.send(any())).thenThrow(const BleCommandUnconfirmed());

    final channel = await repository.requestServiceState('node-1', mac, ServiceState.maintenance, '');

    expect(channel, CommandChannel.bleUnconfirmed);
    verifyNever(() => wifi.requestServiceState(any(), any(), any()));
  });

  test('fails without trying Wi-Fi when the node rejects the command', () async {
    when(() => ble.connect(any())).thenAnswer((_) async => link);
    when(() => link.send(any())).thenAnswer((_) async => {'c': 1, 'err': 'already in that state'});

    await expectLater(
      repository.requestServiceState('node-1', mac, ServiceState.operational, ''),
      throwsA(isA<NodeCommandRejected>().having((error) => error.reason, 'reason', 'already in that state')),
    );
    verifyNever(() => wifi.requestServiceState(any(), any(), any()));
  });

  test('cancels over the open BLE link, or over Wi-Fi without one', () async {
    expect(await repository.cancelServiceRequest('node-1'), CommandChannel.wifi);
    verifyNever(() => ble.connect(any()));

    when(() => ble.connect(any())).thenAnswer((_) async => link);
    when(() => link.send(any())).thenAnswer((_) async => {'c': 1});
    await repository.requestServiceState('node-1', mac, ServiceState.damaged, '');

    expect(await repository.cancelServiceRequest('node-1'), CommandChannel.ble);
    verify(() => link.send({'cmd': 'cancel'})).called(1);
  });

  test('reports the BLE status while connected and null after disconnecting', () async {
    when(() => ble.connect(any())).thenAnswer((_) async => link);
    when(() => link.send(any())).thenAnswer((_) async => {'c': 1});
    final statuses = <BleNodeStatus?>[];
    final subscription = repository.watchBleStatus('node-1').listen(statuses.add);

    await repository.requestServiceState('node-1', mac, ServiceState.damaged, '');
    await repository.disconnect('node-1');
    await pumpEventQueue();

    expect(statuses.first?.serviceState, ServiceState.operational);
    expect(statuses.last, isNull);
    await subscription.cancel();
  });
}
