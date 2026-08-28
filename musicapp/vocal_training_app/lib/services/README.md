# Services Layer

## Purpose
Business logic that doesn't belong in UI or models. Handles loading, caching, scheduling, and playback.

## Design Principles
- **No UI code**: Services don't import Flutter widgets
- **Testable**: Can test without widgets or platform code
- **Decoupled**: Services communicate via simple interfaces/callbacks
- **Single Responsibility**: Each service does one thing

## Subdirectories

### `score/` (Phase 1)
- `score_registry.dart` — Manages available scores (in-memory collection)
- `score_loader.dart` — Loads scores from assets and filesystem

### `audio/` (Phase 1-2)
- `audio_engine.dart` — Converts Score → timed audio events
- `audio_scheduler.dart` — Timing logic (poll-based scheduler)
- `audio_backend.dart` — Abstraction over audio playback

### `playback/` (Phase 2+)
- `score_player.dart` — State manager (current score, playback position)

## Initialization Order

```
1. App starts
2. ScoreRegistry.init()
3. ScoreLoader.loadAll()
   - Loads built-in scores from assets
   - Loads downloaded scores from cache
   - Registers each in ScoreRegistry
4. UI can now query registry for available scores
```

## Testing Strategy

Each service has unit tests that:
- Mock dependencies (filesystem, assets, etc.)
- Test happy path and error cases
- Don't require running the app

## Future Extensions

- `score_downloader.dart` — Fetch scores from URLs (Phase 2)
- `score_cache_manager.dart` — Manage downloaded scores (Phase 2)
- Event emitters for play/stop/position updates
