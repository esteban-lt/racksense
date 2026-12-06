import 'package:flutter/material.dart';
import 'package:rack_monitoring/core/theme/app_theme.dart';

// Centered icon, title and description for empty and error states
class MessageState extends StatelessWidget {
  const MessageState({super.key, required this.icon, required this.title, required this.description, this.action});

  // A list that couldn't be loaded, with a button to try again
  MessageState.loadFailed({super.key, required this.title, required VoidCallback onRetry})
    : icon = Icons.cloud_off,
      description = 'Revisa tu conexión e inténtalo de nuevo.',
      action = FilledButton.tonal(onPressed: onRetry, child: const Text('Reintentar'));

  final IconData icon;
  final String title;
  final String description;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    // Scrolls when large text doesn't fit the screen
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          spacing: 8,
          children: [
            Icon(icon, size: 48, color: theme.colorScheme.onSurfaceVariant),
            Text(title, style: theme.textTheme.titleMedium, textAlign: TextAlign.center),
            Text(description, style: theme.mutedBodyMedium, textAlign: TextAlign.center),
            ?action,
          ],
        ),
      ),
    );
  }
}

// Fills the space of a RefreshIndicator and stays scrollable, so pull to refresh also works on an empty list
class RefreshableMessageState extends StatelessWidget {
  const RefreshableMessageState(this.message, {super.key});

  final MessageState message;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) => SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: SizedBox(height: constraints.maxHeight, child: message),
      ),
    );
  }
}
