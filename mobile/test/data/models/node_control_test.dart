import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:rack_monitoring/data/models/node_control.dart';

final at = DateTime(2026, 12, 6, 10);

void main() {
  group('ServiceState.parse', () {
    test('keeps a known state and falls back to operational', () {
      expect(ServiceState.parse('maintenance'), ServiceState.maintenance);
      expect(ServiceState.parse('broken'), ServiceState.operational);
      expect(ServiceState.parse(null), ServiceState.operational);
    });
  });

  group('ServiceRequest.parse', () {
    final request = {'to': 'damaged', 'channel': 'web', 'status': 'waiting', 'ts': 0};

    test('reads the JSON the node publishes', () {
      final parsed = ServiceRequest.parse(jsonEncode(request), at)!;

      expect(parsed.to, ServiceState.damaged);
      expect(parsed.channel, 'web');
      expect(parsed.status, ServiceRequestStatus.waiting);
      expect(parsed.updatedAt, at);
    });

    test('ignores missing, invalid or idle requests', () {
      expect(ServiceRequest.parse(null, at), isNull);
      expect(ServiceRequest.parse('', at), isNull);
      expect(ServiceRequest.parse('not json', at), isNull);
      expect(ServiceRequest.parse(jsonEncode({...request, 'status': 'none'}), at), isNull);
    });
  });

  group('NodeControl.fromAttributes', () {
    test('reads every attribute with its update time', () {
      final control = NodeControl.fromAttributes({
        'buzzer_enabled': (timestamp: at, value: 'false'),
        'service_state': (timestamp: at, value: 'inspection'),
        'service_request': (timestamp: at, value: '{"to":"damaged","channel":"ble","status":"applied"}'),
        'assign_status': (timestamp: at, value: 'waiting'),
      });

      expect(control.buzzerEnabled, isFalse);
      expect(control.serviceState, ServiceState.inspection);
      expect(control.serviceRequest?.status, ServiceRequestStatus.applied);
      expect(control.isWaitingForBadge, isFalse);
      expect(control.isAssigning, isTrue);
      expect(control.assignUpdatedAt, at);
    });

    test('falls back to the defaults when the node has not reported yet', () {
      final control = NodeControl.fromAttributes({});

      expect(control.buzzerEnabled, isTrue);
      expect(control.serviceState, ServiceState.operational);
      expect(control.serviceRequest, isNull);
      expect(control.assignStatus, AssignStatus.idle);
    });
  });

  test('secondsLeft counts down from the start and stops at zero', () {
    expect(secondsLeft(at, at), 30);
    expect(secondsLeft(at, at.add(const Duration(milliseconds: 15500))), 15);
    expect(secondsLeft(at, at.add(const Duration(minutes: 1))), 0);
  });

  test('isRecent is true only within a minute', () {
    expect(isRecent(at, at.add(const Duration(seconds: 20))), isTrue);
    expect(isRecent(at, at.add(const Duration(minutes: 2))), isFalse);
    expect(isRecent(null, at), isFalse);
  });

  test('bleNameForMac uses the last 4 hex digits of the MAC', () {
    expect(bleNameForMac('24:6f:28:a1:b2:c3'), 'RackSense-B2C3');
  });

  group('BleNodeStatus.fromJson', () {
    test('reads the state and a waiting request with the time left', () {
      final status = BleNodeStatus.fromJson({
        's': 'ok',
        'svc': 'operational',
        'req': {'to': 'maintenance', 'st': 'waiting', 'ch': 'ble', 'exp': 24},
        'c': 3,
        'wifi': false,
      }, at);

      expect(status.serviceState, ServiceState.operational);
      expect(status.request?.status, ServiceRequestStatus.waiting);
      expect(status.request?.channel, 'ble');
      expect(secondsLeft(status.request!.updatedAt, at), 24);
      expect(status.commandCount, 3);
      expect(status.error, isNull);
      expect(status.hasWifi, isFalse);
    });

    test('keeps the time a finished request was first seen', () {
      final json = {
        'svc': 'maintenance',
        'req': {'to': 'maintenance', 'st': 'applied', 'ch': 'ble'},
        'c': 3,
        'err': 'already in that state',
      };
      final first = BleNodeStatus.fromJson(json, at);
      final later = BleNodeStatus.fromJson(json, at.add(const Duration(seconds: 5)), previous: first);

      expect(later.request?.updatedAt, at);
      expect(later.error, 'already in that state');
    });

    test('has no request when the node has none', () {
      expect(BleNodeStatus.fromJson({'svc': 'damaged', 'c': 0}, at).request, isNull);
    });
  });

  test('withBle takes the service state from BLE and keeps the rest', () {
    final control = NodeControl(buzzerEnabled: false, mac: '24:6F:28:A1:B2:C3', assignUpdatedAt: at);
    final ble = BleNodeStatus.fromJson({'svc': 'damaged', 'c': 1}, at);

    final merged = control.withBle(ble);

    expect(merged.serviceState, ServiceState.damaged);
    expect(merged.buzzerEnabled, isFalse);
    expect(merged.mac, control.mac);
  });
}
