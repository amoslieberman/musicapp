import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/playback_provider.dart';
import '../providers/current_score_provider.dart';

class CountInOverlay extends StatelessWidget {
  const CountInOverlay({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Consumer2<PlaybackProvider, CurrentScoreProvider>(
      builder: (context, playbackProvider, currentScoreProvider, _) {
        final score = currentScoreProvider.currentScore;
        if (score == null) return const SizedBox.shrink();

        final countInDurationSeconds = 4.0 * (60.0 / playbackProvider.playbackBpm);
        final isInCountIn = playbackProvider.currentPosition < countInDurationSeconds;

        if (!isInCountIn || !playbackProvider.isPlaying) {
          return const SizedBox.shrink();
        }

        // Calculate which beat we're on (1-4)
        final beatDuration = 60.0 / playbackProvider.playbackBpm;
        final currentBeat = ((playbackProvider.currentPosition / beatDuration).toInt() % 4) + 1;
        final countInText = score.countInText ?? 'Count In';

        return Positioned.fill(
          child: Container(
            color: Colors.black54,
            child: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    currentBeat.toString(),
                    style: const TextStyle(
                      fontSize: 80,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text(
                    countInText,
                    style: const TextStyle(
                      fontSize: 24,
                      color: Colors.white70,
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
