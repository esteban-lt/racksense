import 'package:flutter/material.dart';
import 'package:rack_monitoring/core/theme/status_colors.dart';

const _seedColor = Color(0xFF3F5F90);

ThemeData buildTheme(Brightness brightness) {
  final colorScheme = ColorScheme.fromSeed(seedColor: _seedColor, brightness: brightness);

  return ThemeData(colorScheme: colorScheme, extensions: [StatusColors.from(colorScheme)]);
}

// Secondary text: the regular text style in the muted color of the scheme
extension MutedTextStyles on ThemeData {
  TextStyle? get mutedBodySmall => textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant);

  TextStyle? get mutedBodyMedium => textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant);
}
