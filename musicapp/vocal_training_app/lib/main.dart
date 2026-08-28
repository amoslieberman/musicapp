import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'ui/providers/score_registry_provider.dart';
import 'ui/providers/current_score_provider.dart';
import 'ui/providers/playback_provider.dart';
import 'ui/screens/home_screen.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => ScoreRegistryProvider()),
        ChangeNotifierProvider(create: (_) => CurrentScoreProvider()),
        ChangeNotifierProvider(create: (_) => PlaybackProvider()),
      ],
      child: MaterialApp(
        title: 'Vocal Training',
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: Colors.blue),
          useMaterial3: true,
        ),
        home: const HomeScreen(),
      ),
    );
  }
}
