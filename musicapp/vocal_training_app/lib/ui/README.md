# UI Layer

## Purpose
Flutter widgets for displaying the app. Pure UI code with no business logic.

## Design Principles
- **No business logic**: Use providers for state management
- **Reusable widgets**: Small, focused components
- **Responsive**: Works on different screen sizes
- **Testable**: Widget tests isolate UI logic

## Directory Structure

### `screens/`
Full-screen pages:
- `home_screen.dart` — List of available scores
- `playback_screen.dart` — Play/stop controls + score display

### `widgets/`
Reusable UI components:
- `score_list_item.dart` — Individual score in list
- `score_display.dart` — Shows score JSON/metadata
- `play_button.dart` — Play/stop button

### `providers/`
State management (using Provider package):
- `score_registry_provider.dart` — Access to all scores
- `current_score_provider.dart` — Currently selected score
- `playback_provider.dart` — Playback state (will add in Phase 2)

## Navigation

Simple navigation:
```
HomeScreen (list of scores)
  ↓ (tap score)
PlaybackScreen (play + display)
  ↓ (back)
HomeScreen
```

## Phase 1 UI Scope

✓ List all scores from registry
✓ Tap to select and display score details
✓ Show score JSON and metadata
✓ Play button (placeholder, no audio yet)
✓ Back button to return to list

Phase 2 will add:
- Audio playback when play button tapped
- Position indicator
- Tempo/volume controls
- React webview for visual score rendering

## Testing Strategy

- Widget tests for individual widgets
- Golden tests for UI consistency
- Integration tests for navigation flow
