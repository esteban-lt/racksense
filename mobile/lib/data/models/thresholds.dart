class Thresholds {
  const Thresholds({required this.tiltWarningDegrees, required this.tiltAlarmDegrees, required this.impactG});

  factory Thresholds.fromAttributes(Map<String, dynamic> attributes) => Thresholds(
    tiltWarningDegrees: (attributes['tilt_warn_deg'] as num? ?? 0).toDouble(),
    tiltAlarmDegrees: (attributes['tilt_alarm_deg'] as num? ?? 0).toDouble(),
    impactG: (attributes['impact_g'] as num? ?? 0).toDouble(),
  );

  static const attributeKeys = ['tilt_warn_deg', 'tilt_alarm_deg', 'impact_g'];

  final double tiltWarningDegrees;
  final double tiltAlarmDegrees;
  final double impactG;
}
