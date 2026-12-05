import 'package:flutter/material.dart';
import 'package:rack_monitoring/data/models/node_control.dart';

typedef ServiceStateChange = ({ServiceState to, String reason});

// Asks for the new state and an optional reason; null when closed without asking
Future<ServiceStateChange?> showServiceStateSheet(BuildContext context, ServiceState current) =>
    showModalBottomSheet<ServiceStateChange>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => _ServiceStateSheet(current),
    );

class _ServiceStateSheet extends StatefulWidget {
  const _ServiceStateSheet(this.current);

  final ServiceState current;

  @override
  State<_ServiceStateSheet> createState() => _ServiceStateSheetState();
}

class _ServiceStateSheetState extends State<_ServiceStateSheet> {
  final _reason = TextEditingController();
  ServiceState? _target;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final target = _target;

    return Padding(
      padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 16,
        children: [
          Text('Cambiar estado de servicio', style: theme.textTheme.titleLarge),
          Text(
            'El nodo esperará ${nodeWindow.inSeconds} segundos a que un operador pase su credencial. '
            'Sin credencial, el cambio no se aplica.',
            style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant),
          ),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final state in ServiceState.values)
                if (state != widget.current)
                  ChoiceChip(
                    label: Text(state.label),
                    selected: state == target,
                    onSelected: (_) => setState(() => _target = state),
                  ),
            ],
          ),
          TextField(
            controller: _reason,
            maxLength: maxReasonLength,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(
              labelText: 'Motivo (opcional)',
              hintText: 'Ej. golpe de montacargas',
              border: OutlineInputBorder(),
            ),
          ),
          FilledButton(
            onPressed: target == null ? null : () => Navigator.pop(context, (to: target, reason: _reason.text)),
            child: const Text('Pedir cambio'),
          ),
        ],
      ),
    );
  }
}
