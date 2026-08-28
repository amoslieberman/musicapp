import 'package:flutter/material.dart';
import 'dart:convert';
import '../../models/score.dart';

class ScoreDisplay extends StatelessWidget {
  final Score score;

  const ScoreDisplay({required this.score});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Text(
            score.title,
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          if (score.description != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(
                score.description!,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
          const SizedBox(height: 16),

          // Quick Info
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.grey[100],
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _InfoRow('Tempo', '${score.tempo} BPM'),
                _InfoRow('Time Signature', score.timeSignature),
                _InfoRow('Duration', '${score.duration.toStringAsFixed(2)}s'),
                _InfoRow('Notes', '${score.notes.length}'),
                if (score.metadata['difficulty'] != null)
                  _InfoRow('Difficulty', score.metadata['difficulty']),
                if (score.metadata['category'] != null)
                  _InfoRow('Category', score.metadata['category']),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // JSON View
          Text(
            'Score JSON:',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.grey[900],
              borderRadius: BorderRadius.circular(8),
            ),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Text(
                JsonEncoder.withIndent('  ').convert(score.toJson()),
                style: const TextStyle(
                  color: Colors.grey,
                  fontFamily: 'monospace',
                  fontSize: 11,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;

  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
          Text(value),
        ],
      ),
    );
  }
}
