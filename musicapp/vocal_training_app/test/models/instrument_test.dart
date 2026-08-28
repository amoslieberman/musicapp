import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/instrument.dart';

void main() {
  group('Instrument', () {
    test('creates instrument with all fields', () {
      const instrument = Instrument(
        name: 'Soprano Voice',
        type: 'vocal',
        minPitch: 'C3',
        maxPitch: 'C5',
      );

      expect(instrument.name, 'Soprano Voice');
      expect(instrument.type, 'vocal');
      expect(instrument.minPitch, 'C3');
      expect(instrument.maxPitch, 'C5');
    });

    test('fromJson deserializes correctly', () {
      final json = {
        'name': 'Alto Voice',
        'type': 'vocal',
        'minPitch': 'F3',
        'maxPitch': 'F5',
      };

      final instrument = Instrument.fromJson(json);

      expect(instrument.name, 'Alto Voice');
      expect(instrument.type, 'vocal');
      expect(instrument.minPitch, 'F3');
      expect(instrument.maxPitch, 'F5');
    });

    test('toJson serializes correctly', () {
      const instrument = Instrument(
        name: 'Tenor Voice',
        type: 'vocal',
        minPitch: 'C3',
        maxPitch: 'C5',
      );

      final json = instrument.toJson();

      expect(json['name'], 'Tenor Voice');
      expect(json['type'], 'vocal');
      expect(json['minPitch'], 'C3');
      expect(json['maxPitch'], 'C5');
    });

    test('round-trip: fromJson -> toJson preserves data', () {
      final original = {
        'name': 'Bass Voice',
        'type': 'vocal',
        'minPitch': 'G2',
        'maxPitch': 'G4',
      };

      final instrument = Instrument.fromJson(original);
      final roundTripped = instrument.toJson();

      expect(roundTripped['name'], original['name']);
      expect(roundTripped['type'], original['type']);
      expect(roundTripped['minPitch'], original['minPitch']);
      expect(roundTripped['maxPitch'], original['maxPitch']);
    });
  });
}
