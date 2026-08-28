import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/score_registry_provider.dart';
import '../providers/current_score_provider.dart';
import '../widgets/score_list_item.dart';
import 'playback_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({Key? key}) : super(key: key);

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    // Load scores when screen opens
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<ScoreRegistryProvider>().loadScores();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Vocal Training'),
        elevation: 0,
      ),
      body: Consumer<ScoreRegistryProvider>(
        builder: (context, registryProvider, _) {
          if (registryProvider.isLoading) {
            return const Center(
              child: CircularProgressIndicator(),
            );
          }

          if (registryProvider.error != null) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.error_outline, size: 48, color: Colors.red),
                  const SizedBox(height: 16),
                  Text(registryProvider.error!),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: () => registryProvider.loadScores(),
                    child: const Text('Retry'),
                  ),
                ],
              ),
            );
          }

          final scores = registryProvider.registry.getAll();

          if (scores.isEmpty) {
            return const Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.music_note, size: 48, color: Colors.grey),
                  SizedBox(height: 16),
                  Text('No scores available'),
                ],
              ),
            );
          }

          return ListView.builder(
            itemCount: scores.length,
            itemBuilder: (context, index) {
              final score = scores[index];
              return ScoreListItem(
                score: score,
                onTap: () {
                  context.read<CurrentScoreProvider>().setCurrentScore(score);
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => const PlaybackScreen(),
                    ),
                  );
                },
              );
            },
          );
        },
      ),
    );
  }
}
