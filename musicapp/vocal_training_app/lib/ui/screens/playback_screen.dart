import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/current_score_provider.dart';
import '../providers/playback_provider.dart';
import '../widgets/playback_controls.dart';
import '../widgets/node_score_viewer.dart';
import '../widgets/count_in_overlay.dart';

class PlaybackScreen extends StatefulWidget {
  const PlaybackScreen({Key? key}) : super(key: key);

  @override
  State<PlaybackScreen> createState() => _PlaybackScreenState();
}

class _PlaybackScreenState extends State<PlaybackScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final score = context.read<CurrentScoreProvider>().currentScore;
      if (score != null) {
        final playbackProvider = context.read<PlaybackProvider>();
        await playbackProvider.initialize();
        await playbackProvider.scheduleScore(score);
      }
    });
  }

  Future<bool> _onWillPop() async {
    final playbackProvider = context.read<PlaybackProvider>();
    await playbackProvider.stop();
    return true;
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: true,
      onPopInvoked: (didPop) async {
        if (didPop) {
          await _onWillPop();
        }
      },
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Playback'),
          elevation: 0,
        ),
        body: Consumer2<CurrentScoreProvider, PlaybackProvider>(
        builder: (context, currentScoreProvider, playbackProvider, _) {
          final score = currentScoreProvider.currentScore;

          if (score == null) {
            return const Center(
              child: Text('No score selected'),
            );
          }

          return SafeArea(
            child: Stack(
              children: [
                Column(
                  children: [
                    // Controls Section
                    PlaybackControls(playbackProvider: playbackProvider),

                    // Score Viewer Section
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: NodeScoreViewer(
                          score: score,
                          currentNoteIndex: playbackProvider.currentNoteIndex,
                          currentPosition: playbackProvider.currentPosition,
                          onNoteTapped: (pitch) => playbackProvider.playNote(pitch),
                        ),
                      ),
                    ),
                  ],
                ),
                // Count-in Overlay
                const CountInOverlay(),
              ],
            ),
          );
        },
        ),
      ),
    );
  }
}
