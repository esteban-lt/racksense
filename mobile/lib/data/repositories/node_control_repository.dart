import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/services/device_api.dart';
import 'package:rack_monitoring/data/services/entity_data.dart';

final nodeControlRepositoryProvider = Provider<NodeControlRepository>(
  (ref) => NodeControlRepository(ref.watch(deviceApiProvider)),
);

// Buzzer, service state and rack tag of a node, all through RPC over Wi-Fi
class NodeControlRepository {
  const NodeControlRepository(this._deviceApi);

  final DeviceApi _deviceApi;

  // Emits the node control again each time the node reports a change
  Stream<NodeControl> watchNodeControl(String nodeId) async* {
    final attributes = <String, LatestValue>{};
    await for (final changes in _deviceApi.watchClientAttributes(nodeId, NodeControl.attributeKeys)) {
      attributes.addAll(changes);
      yield NodeControl.fromAttributes(attributes);
    }
  }

  Future<void> setBuzzer(String nodeId, {required bool enabled}) => _send(nodeId, 'setBuzzer', enabled);

  // The node answers at once; the result arrives later in service_request
  Future<void> requestServiceState(String nodeId, ServiceState to, String reason) =>
      _send(nodeId, 'requestServiceState', {'to': to.name, 'reason': reason, 'channel': 'mobile'});

  Future<void> cancelServiceRequest(String nodeId) => _send(nodeId, 'cancelServiceRequest');

  // Opens the window to read the rack tag; the result arrives later in assign_status
  Future<void> assignRack(String nodeId) => _send(nodeId, 'assignRack');

  Future<void> _send(String nodeId, String method, [Object? params = const <String, dynamic>{}]) async {
    final reply = await _deviceApi.sendCommand(nodeId, method, params);
    if (reply is Map && reply['ok'] == false) throw NodeCommandRejected('${reply['error'] ?? 'rejected'}');
  }
}
