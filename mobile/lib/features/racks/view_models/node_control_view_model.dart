import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/node_control_repository.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/data/repositories/service_state_repository.dart';

final nodeControlProvider = StreamProvider.autoDispose.family<NodeControl, String>(
  (ref, nodeId) => ref.watch(nodeControlRepositoryProvider).watchNodeControl(nodeId),
);

// The node status over BLE while the app is connected to it; null otherwise
final bleStatusProvider = StreamProvider.autoDispose.family<BleNodeStatus?, String>((ref, nodeId) {
  final repository = ref.watch(serviceStateRepositoryProvider);
  ref.onDispose(() => repository.disconnect(nodeId));
  return repository.watchBleStatus(nodeId);
});

final nodeControlActionsProvider = AsyncNotifierProvider.autoDispose.family<NodeControlViewModel, void, String>(
  NodeControlViewModel.new,
);

// Commands to a node; each one returns a message to show, or null when there is nothing to say
class NodeControlViewModel extends AsyncNotifier<void> {
  NodeControlViewModel(this.nodeId);

  final String nodeId;

  NodeControlRepository get _repository => ref.read(nodeControlRepositoryProvider);

  ServiceStateRepository get _serviceState => ref.read(serviceStateRepositoryProvider);

  @override
  void build() {}

  Future<String?> setBuzzer({required bool enabled}) => _run(() => _repository.setBuzzer(nodeId, enabled: enabled));

  // Tries BLE first, so it also works when the node has no Wi-Fi
  Future<String?> requestServiceState(ServiceState to, String reason) async {
    final mac = ref.read(nodeControlProvider(nodeId)).value?.mac;
    CommandChannel? channel;
    final error = await _run(
      () async => channel = await _serviceState.requestServiceState(nodeId, mac, to, reason.trim()),
    );
    return error ?? sentMessage(channel!);
  }

  Future<String?> cancelServiceRequest() => _run(() => _serviceState.cancelServiceRequest(nodeId));

  Future<String?> assignRack() => _run(() => _repository.assignRack(nodeId));

  Future<String?> _run(Future<void> Function() command) async {
    state = const AsyncLoading();
    final result = await AsyncValue.guard(command);
    if (ref.mounted) state = result;
    return result.hasError ? nodeCommandErrorMessage(result.error) : null;
  }
}

String sentMessage(CommandChannel channel) => switch (channel) {
  CommandChannel.ble => 'Solicitud enviada por Bluetooth.',
  CommandChannel.bleUnconfirmed => 'Solicitud enviada por Bluetooth, pero el nodo no confirmó que la recibió.',
  CommandChannel.wifi => 'Solicitud enviada por Wi-Fi.',
};

// Errors the firmware answers with
const _rejectedMessages = {
  'calibration in progress': 'Ya hay una calibración en curso.',
  'already in that state': 'El rack ya está en ese estado.',
  'no pending request': 'No hay un cambio pendiente.',
  'unknown state': 'El estado no es válido.',
  'invalid command': 'El nodo no entendió el comando.',
  'unknown command': 'El nodo no entendió el comando.',
};

String nodeCommandErrorMessage(Object? error) => switch (error) {
  NodeCommandRejected(:final reason) => _rejectedMessages[reason] ?? 'El nodo rechazó el comando.',
  DioException(response: Response(statusCode: 409)) => 'El nodo está sin conexión.',
  DioException(response: Response(statusCode: 408 || 504)) => 'El nodo no respondió a tiempo.',
  DioException(type: DioExceptionType.receiveTimeout) => 'El nodo no respondió a tiempo.',
  _ => 'No se pudo enviar el comando.',
};
