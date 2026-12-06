import 'dart:convert';

import 'package:rack_monitoring/data/models/rack_status.dart';
import 'package:rack_monitoring/data/services/entity_data.dart';

// How long the node waits for an operator badge or for the rack tag
const nodeWindow = Duration(seconds: 30);
const maxReasonLength = 60;

// Set by an operator badge on the node; independent of the sensor status
enum ServiceState {
  operational('Operativo', RackStatus.ok),
  inspection('En inspección', RackStatus.warning),
  damaged('Dañado', RackStatus.alarm),
  maintenance('En mantenimiento', RackStatus.offline);

  const ServiceState(this.label, this.tone);

  factory ServiceState.parse(String? value) =>
      values.firstWhere((state) => state.name == value, orElse: () => operational);

  final String label;
  final RackStatus tone;
}

enum ServiceRequestStatus { waiting, applied, expired, cancelled }

enum AssignStatus { idle, waiting, done, expired }

// Where a state change was asked from
String channelLabel(String channel) => switch (channel) {
  'web' => 'la web',
  'mobile' => 'la app móvil',
  'ble' => 'Bluetooth',
  'thingsboard' => 'ThingsBoard',
  _ => channel,
};

class ServiceRequest {
  const ServiceRequest({required this.to, required this.channel, required this.status, required this.updatedAt});

  // The node publishes it as a JSON object; null when there is no request or it can't be read
  static ServiceRequest? parse(String? value, DateTime updatedAt) {
    try {
      final json = jsonDecode(value ?? '');
      if (json is! Map) return null;
      final status = ServiceRequestStatus.values.where((status) => status.name == json['status']).firstOrNull;
      if (status == null) return null;

      return ServiceRequest(
        to: ServiceState.parse(json['to'] as String?),
        channel: '${json['channel'] ?? ''}',
        status: status,
        updatedAt: updatedAt,
      );
    } on FormatException {
      return null;
    }
  }

  final ServiceState to;
  final String channel;
  final ServiceRequestStatus status;
  final DateTime updatedAt;
}

class NodeControl {
  const NodeControl({
    this.buzzerEnabled = true,
    this.serviceState = ServiceState.operational,
    this.serviceRequest,
    this.assignStatus = AssignStatus.idle,
    this.assignUpdatedAt,
    this.mac,
  });

  static const attributeKeys = ['buzzer_enabled', 'service_state', 'service_request', 'assign_status', 'mac'];

  // Reads the client attributes the node publishes
  factory NodeControl.fromAttributes(Map<String, LatestValue> attributes) {
    final request = attributes['service_request'];
    final assign = attributes['assign_status'];

    return NodeControl(
      buzzerEnabled: attributes['buzzer_enabled']?.value != 'false',
      serviceState: ServiceState.parse(attributes['service_state']?.value),
      serviceRequest: request == null ? null : ServiceRequest.parse(request.value, request.timestamp),
      assignStatus: AssignStatus.values.firstWhere(
        (status) => status.name == assign?.value,
        orElse: () => AssignStatus.idle,
      ),
      assignUpdatedAt: assign?.timestamp,
      mac: switch (attributes['mac']?.value) {
        final mac? when mac.isNotEmpty => mac,
        _ => null,
      },
    );
  }

  // Over BLE the node reports its state right away, even without Wi-Fi
  NodeControl withBle(BleNodeStatus status) => NodeControl(
    buzzerEnabled: buzzerEnabled,
    serviceState: status.serviceState,
    serviceRequest: status.request,
    assignStatus: assignStatus,
    assignUpdatedAt: assignUpdatedAt,
    mac: mac,
  );

  final bool buzzerEnabled;
  final ServiceState serviceState;
  final ServiceRequest? serviceRequest;
  final AssignStatus assignStatus;
  final DateTime? assignUpdatedAt;
  final String? mac;

  bool get isWaitingForBadge => serviceRequest?.status == ServiceRequestStatus.waiting;

  bool get isAssigning => assignStatus == AssignStatus.waiting;
}

// Seconds left of a window that started at [start], never below zero
int secondsLeft(DateTime start, DateTime now, {Duration window = nodeWindow}) {
  final left = window - now.difference(start);
  return left.isNegative ? 0 : (left.inMilliseconds / 1000).ceil();
}

// A finished request or assignment is shown for a minute
bool isRecent(DateTime? at, DateTime now) => at != null && now.difference(at) < const Duration(minutes: 1);

// The node advertises RackSense-XXXX with the last 4 hex digits of its Wi-Fi MAC
String bleNameForMac(String mac) {
  final digits = mac.replaceAll(RegExp('[^0-9a-fA-F]'), '').toUpperCase();
  return 'RackSense-${digits.substring(digits.length - 4)}';
}

// What the node reports in its BLE status characteristic
class BleNodeStatus {
  const BleNodeStatus({
    required this.serviceState,
    required this.commandCount,
    required this.hasWifi,
    this.request,
    this.error,
  });

  // { s, t, svc, req: { to, st, ch, exp }, c, err, wifi }; a finished request keeps the time it was first seen
  factory BleNodeStatus.fromJson(Map<String, dynamic> json, DateTime now, {BleNodeStatus? previous}) {
    final request = json['req'] as Map<String, dynamic>?;
    final status = ServiceRequestStatus.values.where((status) => status.name == request?['st']).firstOrNull;
    final to = ServiceState.parse(request?['to'] as String?);
    final channel = '${request?['ch'] ?? ''}';
    final last = previous?.request;
    final expiresIn = Duration(seconds: (request?['exp'] as num?)?.toInt() ?? 0);

    final updatedAt = switch (status) {
      ServiceRequestStatus.waiting => now.subtract(nodeWindow - expiresIn),
      _ when last != null && last.status == status && last.to == to && last.channel == channel => last.updatedAt,
      _ => now,
    };

    return BleNodeStatus(
      serviceState: ServiceState.parse(json['svc'] as String?),
      request: status == null ? null : ServiceRequest(to: to, channel: channel, status: status, updatedAt: updatedAt),
      commandCount: (json['c'] as num?)?.toInt() ?? 0,
      error: switch (json['err']) {
        final String error when error.isNotEmpty => error,
        _ => null,
      },
      hasWifi: json['wifi'] == true,
    );
  }

  final ServiceState serviceState;
  final ServiceRequest? request;
  final int commandCount;
  final String? error;
  final bool hasWifi;
}
