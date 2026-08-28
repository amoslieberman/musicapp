import 'package:flutter/material.dart';
import '../providers/playback_provider.dart';

class PlaybackControls extends StatelessWidget {
  final PlaybackProvider playbackProvider;

  const PlaybackControls({
    Key? key,
    required this.playbackProvider,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.grey[100],
        border: Border(
          bottom: BorderSide(color: Colors.grey[300]!),
        ),
      ),
      child: Column(
        children: [
          // Play/Pause Button
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              FloatingActionButton(
                onPressed: playbackProvider.samplesLoaded
                    ? () => playbackProvider.togglePlayPause()
                    : null,
                child: playbackProvider.samplesLoaded
                    ? Icon(
                        playbackProvider.isPlaying
                            ? Icons.pause
                            : Icons.play_arrow,
                      )
                    : SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation(
                            Colors.grey[600],
                          ),
                        ),
                      ),
              ),
              const SizedBox(width: 16),
              FloatingActionButton.small(
                onPressed: playbackProvider.isPlaying || playbackProvider.currentPosition > 0
                    ? () => playbackProvider.stop()
                    : null,
                child: const Icon(Icons.stop),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Status Text
          Column(
            children: [
              Text(
                playbackProvider.samplesLoaded
                    ? (playbackProvider.isPlaying
                        ? 'Playing...'
                        : 'Ready to play')
                    : 'Loading samples...',
                style: Theme.of(context).textTheme.bodySmall,
              ),
              if (playbackProvider.currentPitch != null)
                Text(
                  '${playbackProvider.currentPitch} '
                  '@ ${playbackProvider.currentPosition.toStringAsFixed(2)}s',
                  style: Theme.of(context).textTheme.labelSmall,
                ),
            ],
          ),
          const SizedBox(height: 16),

          // Tempo Slider (always enabled, pauses if needed)
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Tempo: ${playbackProvider.playbackBpm} BPM',
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    Slider(
                      min: 60,
                      max: 240,
                      divisions: 36,
                      value: playbackProvider.playbackBpm.toDouble(),
                      onChanged: (value) {
                        playbackProvider.setPlaybackBpm(value.toInt());
                      },
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
