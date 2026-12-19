import 'dart:async';
import 'dart:math' as math;

import 'package:geolocator/geolocator.dart';

///Dich vu dinh vi GPS that cua thiet bi (geolocator).
///
///Neu thiet bi khong co quyen vi tri / GPS loi, cac ham tra ve null va
///cac man hinh se fallback ve toạ do mo phong nhu truoc.
class LocationService {
  LocationService._();

  /// Nguon duy nhat cho toan app (singleton theo mau SyncQueueService).
  static final LocationService instance = LocationService._();

  factory LocationService() => instance;

  StreamSubscription<Position>? _subscription;
  Position? _lastPosition;
  Position? _previousPosition;
  DateTime? _previousPositionAt;
  DateTime? _lastPositionAt;
  double? _distanceFallbackSpeedKmh;
  final StreamController<Position> _controller =
      StreamController<Position>.broadcast();

  /// Luong vi tri GPS that (sau khi da duoc cap quyen).
  Stream<Position> get positionStream => _controller.stream;

  Position? get lastPosition => _lastPosition;

  /// Toc do tinh tu 2 fix GPS lien tiep. Dung khi thiet bi (hoac emulator)
  /// khong tra ve van toc trong Position.speed.
  double? get lastSpeedKmh {
    final at = _lastPositionAt;
    if (at == null || DateTime.now().difference(at) > const Duration(seconds: 10)) {
      return null;
    }
    return _distanceFallbackSpeedKmh;
  }

  bool get hasRealGps => _lastPosition != null;

  /// Kiem tra & xin quyen truy cap vi tri. Tra ve true neu duoc phep.
  /// Luu fix moi nhat, dong thoi tinh toc do phu phong tu khoang cach/thoi gian.
  void _applyFix(Position position) {
    final now = DateTime.now();
    final previous = _lastPosition;
    final previousAt = _lastPositionAt;
    _previousPosition = previous;
    _previousPositionAt = previousAt;
    _lastPosition = position;
    _lastPositionAt = now;

    _distanceFallbackSpeedKmh = null;
    if (previousAt != null && previous != null) {
      final seconds = now.difference(previousAt).inMilliseconds / 1000.0;
      if (seconds > 0 && seconds <= 30) {
        final distanceKm = _haversineKm(previous, position);
        final computed = distanceKm / seconds * 3600;
        if (computed.isFinite && computed > 0 && computed <= 200) {
          _distanceFallbackSpeedKmh = computed.round().toDouble();
        }
      }
    }
  }

  static double _haversineKm(Position a, Position b) {
    const earthRadiusKm = 6371.0;
    final dLat = _toRad(b.latitude - a.latitude);
    final dLng = _toRad(b.longitude - a.longitude);
    final lat1 = _toRad(a.latitude);
    final lat2 = _toRad(b.latitude);
    final h = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1) * math.cos(lat2) * math.sin(dLng / 2) * math.sin(dLng / 2);
    return 2 * earthRadiusKm * math.asin(math.sqrt(h));
  }

  static double _toRad(double degrees) => degrees * math.pi / 180;

  Future<bool> ensurePermission() async {
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        return false;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return false;
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  /// Lay vi tri hien tai (neu co quyen), null neu khong.
  Future<Position?> getCurrentPosition() async {
    if (!await ensurePermission()) return _lastPosition;
    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );
      _applyFix(position);
      if (!_controller.isClosed) _controller.add(position);
      return position;
    } catch (_) {
      return _lastPosition;
    }
  }

  /// Bat dau lang nghe GPS lien tuc (chi mot subscription duy nhat).
  Future<bool> startListening() async {
    if (_subscription != null) return true;
    if (!await ensurePermission()) return false;

    try {
      _subscription =
          Geolocator.getPositionStream(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.high,
              distanceFilter: 10, // chi phat khi di chuyen >= 10m
            ),
          ).listen((position) {
            _applyFix(position);
            if (!_controller.isClosed) _controller.add(position);
          }, onError: (_) {});
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> stopListening() async {
    await _subscription?.cancel();
    _subscription = null;
  }

  /// Chuyen doi Position ->(lat/lng/speed/heading) cho payload telemetry.
  ///
  /// Speed cua geolocator tinh bang m/s, man hinh hien thi km/h.
  static Map<String, dynamic>? toTelemetryPayload(
    Position? position, {
    required DateTime recordedAtUtc,
    double? fallbackSpeedKmh,
  }) {
    if (position == null) return null;
    final reported = position.speed.isFinite && position.speed > 0
        ? position.speed * 3.6
        : 0.0;
    final speedKmh = reported > 0
        ? reported
        : (fallbackSpeedKmh ?? 0.0);
    return {
      'latitude': position.latitude,
      'longitude': position.longitude,
      'speedKmh': speedKmh.round(),
      'headingDegrees': position.heading.isFinite
          ? position.heading.round()
          : 0,
      'accuracyMeters': position.accuracy.isFinite ? position.accuracy : 5.0,
      'batteryPercent': 85,
      'networkStatus': '4G',
      'recordedAtUtc': recordedAtUtc.toUtc().toIso8601String(),
      'isSimulated': false,
    };
  }

  /// Throttle helper (kiem thu duoc): chi day telemetry neu da qua
  /// [minInterval] ke tu lan day truoc, hoac chua tung day.
  static bool shouldPush(
    DateTime? lastPushedAt,
    DateTime now, {
    Duration minInterval = const Duration(seconds: 5),
  }) {
    if (lastPushedAt == null) return true;
    return now.difference(lastPushedAt) >= minInterval;
  }
}
