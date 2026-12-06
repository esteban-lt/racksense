import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/node_control_repository.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/services/device_api.dart';

class MockDeviceApi extends Mock implements DeviceApi {}

final at = DateTime(2026, 12, 6, 10);

void main() {
  late MockDeviceApi deviceApi;
  late NodeControlRepository repository;

  setUp(() {
    deviceApi = MockDeviceApi();
    repository = NodeControlRepository(deviceApi);
  });

  test('keeps the values that did not change between updates', () async {
    when(() => deviceApi.watchClientAttributes('node-1', NodeControl.attributeKeys)).thenAnswer(
      (_) => Stream.fromIterable([
        {'service_state': (timestamp: at, value: 'damaged'), 'buzzer_enabled': (timestamp: at, value: 'true')},
        {'buzzer_enabled': (timestamp: at, value: 'false')},
      ]),
    );

    final controls = await repository.watchNodeControl('node-1').toList();

    expect(controls.last.serviceState, ServiceState.damaged);
    expect(controls.last.buzzerEnabled, isFalse);
  });

  test('asks for a state change from the mobile channel', () async {
    when(() => deviceApi.sendCommand(any(), any(), any())).thenAnswer((_) async => {'ok': true, 'pending': true});

    await repository.requestServiceState('node-1', ServiceState.maintenance, 'revisión');

    verify(
      () => deviceApi.sendCommand('node-1', 'requestServiceState', {
        'to': 'maintenance',
        'reason': 'revisión',
        'channel': 'mobile',
      }),
    ).called(1);
  });

  test('sends the buzzer state as a plain boolean', () async {
    when(() => deviceApi.sendCommand(any(), any(), any())).thenAnswer((_) async => {'ok': true});

    await repository.setBuzzer('node-1', enabled: false);

    verify(() => deviceApi.sendCommand('node-1', 'setBuzzer', false)).called(1);
  });

  test('fails when the node rejects the command', () async {
    when(() => deviceApi.sendCommand(any(), any(), any()))
        .thenAnswer((_) async => {'ok': false, 'error': 'no pending request'});

    await expectLater(
      repository.cancelServiceRequest('node-1'),
      throwsA(isA<NodeCommandRejected>().having((error) => error.reason, 'reason', 'no pending request')),
    );
  });
}
