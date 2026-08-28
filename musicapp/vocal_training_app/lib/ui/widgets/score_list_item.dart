import 'package:flutter/material.dart';
import '../../models/score.dart';

class ScoreListItem extends StatelessWidget {
  final Score score;
  final VoidCallback onTap;

  const ScoreListItem({
    required this.score,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      title: Text(score.title),
      subtitle: Text(
        '${score.notes.length} notes • ${score.duration.toStringAsFixed(1)}s',
      ),
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    );
  }
}
