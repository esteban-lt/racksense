import 'package:flutter/material.dart';
import 'package:rack_monitoring/core/theme/app_theme.dart';

class StatCard extends StatelessWidget {
  const StatCard({super.key, required this.label, required this.value, this.detail});

  final String label;
  final String value;
  final String? detail;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final muted = theme.mutedBodySmall;

    return Card.outlined(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 4,
          children: [
            Text(label, style: muted),
            Text(value, style: theme.textTheme.headlineSmall),
            if (detail != null) Text(detail!, style: muted),
          ],
        ),
      ),
    );
  }
}
