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
        'buzzer_enabled': (ts: at, value: 'false'),
        'service_state': (ts: at, value: 'inspection'),
        'service_request': (ts: at, value: '{"to":"damaged","channel":"ble","status":"applied"}'),
        'assign_status': (ts: at, value: 'waiting'),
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
}
