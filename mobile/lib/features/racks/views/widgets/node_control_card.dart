import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:rack_monitoring/core/theme/app_theme.dart';
import 'package:rack_monitoring/data/models/node_control.dart';
import 'package:rack_monitoring/features/racks/view_models/node_control_view_model.dart';
import 'package:rack_monitoring/features/racks/views/widgets/service_state_sheet.dart';
import 'package:rack_monitoring/shared/widgets/status_badge.dart';

// Service state, rack tag and buzzer of the node, followed live
class NodeControlCard extends ConsumerStatefulWidget {
  const NodeControlCard({super.key, required this.nodeId, required this.isOffline});

  final String nodeId;
  final bool isOffline;

  @override
  ConsumerState<NodeControlCard> createState() => _NodeControlCardState();
}

class _NodeControlCardState extends ConsumerState<NodeControlCard> {
  // Ticks every second so the countdowns stay current
  late final Timer _ticker;
  DateTime _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) => setState(() => _now = DateTime.now()));
  }

  @override
  void dispose() {
    _ticker.cancel();
    super.dispose();
  }

  NodeControlViewModel get _actions => ref.read(nodeControlActionsProvider(widget.nodeId).notifier);

  Future<void> _run(Future<String?> Function() command) async {
    final messenger = ScaffoldMessenger.of(context);
    final error = await command();
    if (error != null) messenger.showSnackBar(SnackBar(content: Text(error)));
  }

  Future<void> _changeState(ServiceState current) async {
    final change = await showServiceStateSheet(context, current);
    if (change != null) await _run(() => _actions.requestServiceState(change.to, change.reason));
  }

  Future<void> _assignTag() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Asignar tag del rack'),
        content: Text(
          'El nodo esperará ${nodeWindow.inSeconds} segundos a que acerques el tag NFC del rack a su lector. '
          'Si el tag cambia, el nodo se recalibra: deja el rack quieto y a plomo.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancelar')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Abrir ventana')),
        ],
      ),
    );
    if (confirmed ?? false) await _run(_actions.assignRack);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final reported = ref.watch(nodeControlProvider(widget.nodeId)).value;
    final bleStatus = ref.watch(bleStatusProvider(widget.nodeId)).value;
    final control = bleStatus == null ? reported : reported?.withBle(bleStatus);
    final isBusy = ref.watch(nodeControlActionsProvider(widget.nodeId)).isLoading;
    final state = control?.serviceState ?? ServiceState.operational;

    // Buzzer and tag go over Wi-Fi only; a state change can also go over BLE when the node is nearby
    final isDisabled = widget.isOffline || isBusy || control == null;
    final canReachOverBle = bleStatus != null || control?.mac != null;
    final canChangeState = !isBusy && control != null && (!widget.isOffline || canReachOverBle);
    // Without Wi-Fi or BLE the last request ThingsBoard saw may be stale
    final isWaiting = (control?.isWaitingForBadge ?? false) && !(widget.isOffline && bleStatus == null);
    final canCancel = !isBusy && control != null && (!widget.isOffline || bleStatus != null);
    final mutedStyle = theme.mutedBodySmall;

    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 12,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 8,
                children: [
                  Row(
                    children: [
                      Expanded(child: Text('Estado de servicio', style: theme.textTheme.titleMedium)),
                      if (control != null) StatusBadge(state.tone, label: state.label),
                    ],
                  ),
                  Text(
                    'Cada cambio se confirma pasando una credencial de operador por el lector del nodo.',
                    style: mutedStyle,
                  ),
                  if (control != null) ..._progressMessages(control, theme),
                  if (bleStatus != null)
                    Row(
                      spacing: 6,
                      children: [
                        Icon(Icons.bluetooth_connected, size: 16, color: theme.colorScheme.primary),
                        Text('Conectado al nodo por Bluetooth', style: mutedStyle),
                      ],
                    )
                  else if (widget.isOffline)
                    Text(
                      canReachOverBle
                          ? 'El nodo está sin conexión a ThingsBoard. Cerca del nodo puedes cambiar su estado por Bluetooth.'
                          : 'El nodo está sin conexión; los cambios no están disponibles.',
                      style: mutedStyle,
                    ),
                  if (isBusy) const LinearProgressIndicator(),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (isWaiting)
                        OutlinedButton(
                          onPressed: canCancel ? () => _run(_actions.cancelServiceRequest) : null,
                          child: const Text('Cancelar cambio'),
                        )
                      else
                        OutlinedButton(
                          onPressed: canChangeState ? () => _changeState(state) : null,
                          child: const Text('Cambiar estado'),
                        ),
                      OutlinedButton(
                        onPressed: isDisabled || control.isAssigning ? null : _assignTag,
                        child: const Text('Asignar tag'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const Divider(height: 1),
            SwitchListTile(
              title: const Text('Buzzer'),
              subtitle: const Text('Suena con una alarma de inclinación'),
              value: control?.buzzerEnabled ?? true,
              onChanged: isDisabled ? null : (enabled) => _run(() => _actions.setBuzzer(enabled: enabled)),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _progressMessages(NodeControl control, ThemeData theme) {
    final errorStyle = theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.error);
    final mutedStyle = theme.mutedBodyMedium;
    final messages = <Widget>[];

    if (control.serviceRequest case final request?) {
      final target = request.to.label;
      final secondsRemaining = secondsLeft(request.updatedAt, _now);
      switch (request.status) {
        case ServiceRequestStatus.waiting:
          final nextStep = secondsRemaining > 0
              ? 'Pasa una credencial de operador por el lector del nodo. Quedan $secondsRemaining s.'
              : 'Esperando la respuesta del nodo...';
          messages.add(Text('Cambio a $target pedido desde ${channelLabel(request.channel)}. $nextStep'));
        case _ when !isRecent(request.updatedAt, _now):
          break;
        case ServiceRequestStatus.applied:
          messages.add(Text('Cambio a $target confirmado con credencial.', style: mutedStyle));
        case ServiceRequestStatus.expired:
          messages.add(Text('El cambio a $target expiró: nadie pasó una credencial válida.', style: errorStyle));
        case ServiceRequestStatus.cancelled:
          messages.add(Text('El cambio a $target se canceló.', style: mutedStyle));
      }
    }

    if (control.assignUpdatedAt case final assignedAt?) {
      final secondsRemaining = secondsLeft(assignedAt, _now);
      switch (control.assignStatus) {
        case AssignStatus.waiting:
          messages.add(
            Text(
              secondsRemaining > 0
                  ? 'Acerca el tag del rack al lector del nodo. Quedan $secondsRemaining s.'
                  : 'Esperando la respuesta del nodo...',
            ),
          );
        case AssignStatus.done when isRecent(assignedAt, _now):
          messages.add(Text('Tag asignado al nodo.', style: mutedStyle));
        case AssignStatus.expired when isRecent(assignedAt, _now):
          messages.add(Text('La ventana de asignación expiró sin leer un tag.', style: errorStyle));
        default:
          break;
      }
    }

    return messages;
  }
}
