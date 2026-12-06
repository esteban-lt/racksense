import 'package:rack_monitoring/data/models/rack.dart';
import 'package:rack_monitoring/data/models/rack_status.dart';

typedef TelemetrySample = ({DateTime timestamp, double tilt, double vibrationRms});
typedef ImpactEvent = ({DateTime timestamp, double impactG});

class RackSummary {
  const RackSummary({required this.rack, required this.status, this.latest, this.lastSeen, this.lastImpact});

  final Rack rack;
  final RackStatus status;

  // Current reading; missing while the rack is offline
  final TelemetrySample? latest;

  // Last time the node sent data, kept while offline
  final DateTime? lastSeen;
  final ImpactEvent? lastImpact;
}
