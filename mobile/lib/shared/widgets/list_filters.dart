import 'package:flutter/material.dart';

// Search field of a list; onChanged also runs when the text is cleared
class ListSearchBar extends StatelessWidget {
  const ListSearchBar({super.key, required this.controller, required this.hintText, required this.onChanged});

  final SearchController controller;
  final String hintText;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: SearchBar(
        controller: controller,
        hintText: hintText,
        leading: const Icon(Icons.search),
        elevation: const WidgetStatePropertyAll(0),
        onChanged: (_) => onChanged(),
        trailing: [
          if (controller.text.isNotEmpty)
            IconButton(
              icon: const Icon(Icons.close),
              tooltip: 'Borrar búsqueda',
              onPressed: () {
                controller.clear();
                onChanged();
              },
            ),
        ],
      ),
    );
  }
}

// One chip per option in a horizontal scroll; a null option stands for "Todos"
class FilterChipRow<T> extends StatelessWidget {
  const FilterChipRow({
    super.key,
    required this.options,
    required this.selected,
    required this.labelOf,
    required this.onSelected,
  });

  final List<T?> options;
  final T? selected;
  final String Function(T option) labelOf;
  final ValueChanged<T?> onSelected;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        spacing: 8,
        children: [
          for (final option in options)
            FilterChip(
              label: Text(option == null ? 'Todos' : labelOf(option)),
              selected: selected == option,
              onSelected: (_) => onSelected(option),
            ),
        ],
      ),
    );
  }
}
