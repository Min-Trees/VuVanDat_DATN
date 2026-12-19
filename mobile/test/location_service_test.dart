import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';
import 'package:vdbus_driver/services/location_service.dart';

void main() {
  group('LocationService', () {
    test('toTelemetryPayload converts m/s to km/h and marks real GPS', () {
      final position = Position(
        longitude: 108.163,
        latitude: 16.0745,
        timestamp: DateTime.utc(2026, 12, 11, 9),
        accuracy: 5,
        altitude: 10,
        altitudeAccuracy: 1,
        heading: 145,
        headingAccuracy: 1,
        speed: 10,
        speedAccuracy: 1,
      );

      final payload = LocationService.toTelemetryPayload(
        position,
        recordedAtUtc: DateTime.utc(2026, 12, 11, 9),
      );

      expect(payload, isNotNull);
      expect(payload!['latitude'], 16.0745);
      expect(payload['longitude'], 108.163);
      expect(payload['speedKmh'], 36);
      expect(payload['headingDegrees'], 145);
      expect(payload['isSimulated'], isFalse);
    });

    test('toTelemetryPayload uses distance-based speed when GPS has no velocity', () {
      final position = Position(
        longitude: 108.163,
        latitude: 16.0745,
        timestamp: DateTime.utc(2026, 12, 11, 9),
        accuracy: 5,
        altitude: 10,
        altitudeAccuracy: 1,
        heading: 145,
        headingAccuracy: 1,
        speed: 0, // emulator / thiet bi khong tra van toc
        speedAccuracy: 1,
      );

      final payload = LocationService.toTelemetryPayload(
        position,
        recordedAtUtc: DateTime.utc(2026, 12, 11, 9),
        fallbackSpeedKmh: 42,
      );

      expect(payload!['speedKmh'], 42);
      expect(payload['isSimulated'], isFalse);
    });

    test('toTelemetryPayload returns null without position', () {
      expect(
        LocationService.toTelemetryPayload(null, recordedAtUtc: DateTime.now()),
        isNull,
      );
    });

    test('shouldPush throttles within the minimum interval', () {
      final last = DateTime(2026, 12, 11, 9);
      expect(LocationService.shouldPush(null, last), isTrue);
      expect(
        LocationService.shouldPush(last, last.add(const Duration(seconds: 4))),
        isFalse,
      );
      expect(
        LocationService.shouldPush(last, last.add(const Duration(seconds: 5))),
        isTrue,
      );
    });
  });
}
