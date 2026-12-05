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
  });

  static const attributeKeys = ['buzzer_enabled', 'service_state', 'service_request', 'assign_status'];

  // Reads the client attributes the node publishes
  factory NodeControl.fromAttributes(Map<String, LatestValue> attributes) {
    final request = attributes['service_request'];
    final assign = attributes['assign_status'];

    return NodeControl(
      buzzerEnabled: attributes['buzzer_enabled']?.value != 'false',
      serviceState: ServiceState.parse(attributes['service_state']?.value),
      serviceRequest: request == null ? null : ServiceRequest.parse(request.value, request.ts),
      assignStatus: AssignStatus.values.firstWhere(
        (status) => status.name == assign?.value,
        orElse: () => AssignStatus.idle,
      ),
      assignUpdatedAt: assign?.ts,
    );
  }

  final bool buzzerEnabled;
  final ServiceState serviceState;
  final ServiceRequest? serviceRequest;
  final AssignStatus assignStatus;
  final DateTime? assignUpdatedAt;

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
