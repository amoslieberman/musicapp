import 'package:flutter/material.dart';
import '../../models/score.dart';
import '../../models/note.dart';

class NodeScoreViewer extends StatefulWidget {
  final Score score;
  final int? currentNoteIndex;
  final double currentPosition;
  final Function(String pitch)? onNoteTapped;

  const NodeScoreViewer({
    Key? key,
    required this.score,
    this.currentNoteIndex,
    required this.currentPosition,
    this.onNoteTapped,
  }) : super(key: key);

  @override
  State<NodeScoreViewer> createState() => _NodeScoreViewerState();
}

class _NodeScoreViewerState extends State<NodeScoreViewer> {
  late ScrollController _scrollController;
  final Map<String, int> _noteToSemitone = {
    'C4': 0, 'Cs4': 1, 'Db4': 1,
    'D4': 2, 'Ds4': 3, 'Eb4': 3,
    'E4': 4,
    'F4': 5, 'Fs4': 6, 'Gb4': 6,
    'G4': 7, 'Gs4': 8, 'Ab4': 8,
    'A4': 9, 'As4': 10, 'Bb4': 10,
    'B4': 11,
    'C5': 12, 'Cs5': 13, 'Db5': 13,
    'D5': 14, 'Ds5': 15, 'Eb5': 15,
    'E5': 16,
    'F5': 17, 'Fs5': 18, 'Gb5': 18,
    'G5': 19, 'Gs5': 20, 'Ab5': 20,
    'A5': 21, 'As5': 22, 'Bb5': 22,
    'B5': 23,
  };

  @override
  void initState() {
    super.initState();
    _scrollController = ScrollController();
  }

  @override
  void didUpdateWidget(NodeScoreViewer oldWidget) {
    super.didUpdateWidget(oldWidget);
    _autoScrollIfNeeded();
  }

  void _handleTap(
    Offset position,
    List<Note> notes,
    int maxPitch,
    int minPitch,
    double padding,
    double usableHeight,
    double pixelsPerSecond,
  ) {
    const circleRadius = 16.0;

    // Check if tap is within a note circle
    for (int i = 0; i < notes.length; i++) {
      final note = notes[i];
      final pitchValue = _getPitchSemitone(note.pitch);
      final x = padding + note.startTime * pixelsPerSecond;
      final y = padding +
          ((maxPitch - pitchValue) / (maxPitch - minPitch)) * usableHeight;

      final distance = (position - Offset(x, y)).distance;
      if (distance <= circleRadius) {
        widget.onNoteTapped?.call(note.pitch);
        return;
      }
    }
  }

  void _autoScrollIfNeeded() {
    if (!_scrollController.hasClients || widget.currentNoteIndex == null) return;

    const pixelsPerSecond = 50.0;
    const padding = 30.0;
    const circleRadius = 16.0;

    final notes = widget.score.notes;
    if (widget.currentNoteIndex! >= notes.length) return;

    final noteX = padding + notes[widget.currentNoteIndex!].startTime * pixelsPerSecond;
    final scrollLeft = _scrollController.offset;
    final viewportWidth = MediaQuery.of(context).size.width - 32; // Minus padding
    final fiftyPercentPoint = viewportWidth / 2;
    final noteVisibleX = noteX - scrollLeft;

    if (noteVisibleX > fiftyPercentPoint) {
      final targetScrollLeft = noteX - padding;
      _scrollController.animateTo(
        targetScrollLeft.clamp(0, _scrollController.position.maxScrollExtent),
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  int _getPitchSemitone(String pitch) {
    return _noteToSemitone[pitch] ?? 0;
  }

  @override
  Widget build(BuildContext context) {
    final notes = widget.score.notes;
    if (notes.isEmpty) {
      return const Center(child: Text('No notes in score'));
    }

    final pitches = notes.map((n) => _getPitchSemitone(n.pitch)).toList();
    final maxPitch = pitches.reduce((a, b) => a > b ? a : b);
    final minPitch = pitches.reduce((a, b) => a < b ? a : b);

    const padding = 30.0;
    const circleRadius = 16.0;
    const pixelsPerSecond = 50.0; // Scale: 50 pixels = 1 second

    // SVG dimensions
    final maxTime = notes.isNotEmpty
        ? notes.map((n) => n.startTime).reduce((a, b) => a > b ? a : b) + 1.0
        : 10.0;
    final svgWidth = maxTime * pixelsPerSecond + padding * 2;
    final usableHeight = MediaQuery.of(context).size.height * 0.6 - padding * 2;

    return Container(
      height: MediaQuery.of(context).size.height * 0.6,
      decoration: BoxDecoration(
        color: Colors.grey[900],
        borderRadius: BorderRadius.circular(12),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        controller: _scrollController,
        child: SizedBox(
          width: svgWidth,
          height: MediaQuery.of(context).size.height * 0.6,
          child: GestureDetector(
            onTapDown: (details) => _handleTap(
              details.localPosition,
              notes,
              maxPitch,
              minPitch,
              padding,
              usableHeight,
              pixelsPerSecond,
            ),
            child: CustomPaint(
              painter: NodeScorePainter(
                notes: notes,
                maxPitch: maxPitch,
                minPitch: minPitch,
                circleRadius: circleRadius,
                pixelsPerSecond: pixelsPerSecond,
                padding: padding,
                usableHeight: usableHeight,
                currentNoteIndex: widget.currentNoteIndex,
                pitchToSemitone: _noteToSemitone,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class NodeScorePainter extends CustomPainter {
  final List<Note> notes;
  final int maxPitch;
  final int minPitch;
  final double circleRadius;
  final double pixelsPerSecond;
  final double padding;
  final double usableHeight;
  final int? currentNoteIndex;
  final Map<String, int> pitchToSemitone;

  NodeScorePainter({
    required this.notes,
    required this.maxPitch,
    required this.minPitch,
    required this.circleRadius,
    required this.pixelsPerSecond,
    required this.padding,
    required this.usableHeight,
    required this.currentNoteIndex,
    required this.pitchToSemitone,
  });

  int _getPitchSemitone(String pitch) {
    return pitchToSemitone[pitch] ?? 0;
  }

  @override
  void paint(Canvas canvas, Size size) {
    // Draw pitch grid lines
    final linePaint = Paint()
      ..color = Colors.grey[700]!
      ..strokeWidth = 1;

    for (int i = minPitch; i <= maxPitch; i++) {
      final y = padding +
          ((maxPitch - i) / (maxPitch - minPitch)) * usableHeight;
      canvas.drawLine(
        Offset(0, y),
        Offset(size.width, y),
        linePaint,
      );
    }

    // Draw notes
    for (int idx = 0; idx < notes.length; idx++) {
      final note = notes[idx];
      final pitchValue = _getPitchSemitone(note.pitch);
      final x = padding + note.startTime * pixelsPerSecond;
      final y = padding +
          ((maxPitch - pitchValue) / (maxPitch - minPitch)) * usableHeight;
      final isActive = currentNoteIndex == idx;

      // Draw circle
      final circlePaint = Paint()
        ..color = isActive ? Colors.orange : Colors.blue
        ..style = PaintingStyle.fill;

      canvas.drawCircle(Offset(x, y), circleRadius, circlePaint);

      // Draw border
      final borderPaint = Paint()
        ..color = isActive ? Colors.orange[800]! : Colors.blue[900]!
        ..strokeWidth = isActive ? 3 : 2
        ..style = PaintingStyle.stroke;

      canvas.drawCircle(Offset(x, y), circleRadius, borderPaint);

      // Draw note label (solfege or lyrics)
      final label = note.lyrics ?? note.pitch;
      final textPainter = TextPainter(
        text: TextSpan(
          text: label,
          style: TextStyle(
            color: isActive ? Colors.amber : Colors.white,
            fontSize: 12,
            fontWeight: FontWeight.bold,
          ),
        ),
        textDirection: TextDirection.ltr,
      );
      textPainter.layout();
      textPainter.paint(
        canvas,
        Offset(x - textPainter.width / 2, y - textPainter.height / 2),
      );
    }
  }

  @override
  bool shouldRepaint(NodeScorePainter oldDelegate) {
    return oldDelegate.currentNoteIndex != currentNoteIndex ||
        oldDelegate.notes.length != notes.length;
  }
}
