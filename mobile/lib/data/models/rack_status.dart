enum RackStatus {
  ok('Normal'),
  warning('Advertencia'),
  alarm('Alarma'),
  offline('Sin conexión');

  const RackStatus(this.label);

  // The node reports ok, warning or alarm; a node that is not active or stopped reporting counts as offline
  factory RackStatus.resolve(String? reported, {required bool isActive, DateTime? reportedAt, DateTime? now}) {
    if (!isActive || isStale(reportedAt, now ?? DateTime.now())) return offline;
    return values.firstWhere((status) => status.name == reported, orElse: () => offline);
  }

  final String label;
}

// The node publishes its status every 5 s; ThingsBoard's "active" flag takes much longer to drop
const staleAfter = Duration(seconds: 20);

bool isStale(DateTime? reportedAt, DateTime now) => reportedAt != null && now.difference(reportedAt) > staleAfter;
