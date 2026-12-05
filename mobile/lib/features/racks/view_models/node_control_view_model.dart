import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/data/repositories/node_control_repository.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';

final nodeControlProvider = StreamProvider.autoDispose.family<NodeControl, String>(
  (ref, nodeId) => ref.watch(nodeControlRepositoryProvider).watchNodeControl(nodeId),
);

final nodeControlActionsProvider = AsyncNotifierProvider.autoDispose.family<NodeControlViewModel, void, String>(
  NodeControlViewModel.new,
);

// Commands to a node; each one returns an error message, or null when the node took it
class NodeControlViewModel extends AsyncNotifier<void> {
  NodeControlViewModel(this.nodeId);

  final String nodeId;

  NodeControlRepository get _repository => ref.read(nodeControlRepositoryProvider);

  @override
  void build() {}

  Future<String?> setBuzzer({required bool enabled}) => _run(() => _repository.setBuzzer(nodeId, enabled: enabled));

  Future<String?> requestServiceState(ServiceState to, String reason) =>
      _run(() => _repository.requestServiceState(nodeId, to, reason.trim()));

  Future<String?> cancelServiceRequest() => _run(() => _repository.cancelServiceRequest(nodeId));

  Future<String?> assignRack() => _run(() => _repository.assignRack(nodeId));

  Future<String?> _run(Future<void> Function() command) async {
    state = const AsyncLoading();
    final result = await AsyncValue.guard(command);
    if (ref.mounted) state = result;
    return result.hasError ? nodeCommandErrorMessage(result.error) : null;
  }
}

// Errors the firmware answers with
const _rejectedMessages = {
  'calibration in progress': 'Ya hay una calibración en curso.',
  'already in that state': 'El rack ya está en ese estado.',
  'no pending request': 'No hay un cambio pendiente.',
  'unknown state': 'El estado no es válido.',
};

String nodeCommandErrorMessage(Object? error) => switch (error) {
  NodeCommandRejected(:final reason) => _rejectedMessages[reason] ?? 'El nodo rechazó el comando.',
  DioException(response: Response(statusCode: 409)) => 'El nodo está sin conexión.',
  DioException(response: Response(statusCode: 408 || 504)) => 'El nodo no respondió a tiempo.',
  DioException(type: DioExceptionType.receiveTimeout) => 'El nodo no respondió a tiempo.',
  _ => 'No se pudo enviar el comando.',
};
