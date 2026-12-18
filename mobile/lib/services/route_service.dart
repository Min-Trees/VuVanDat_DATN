import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:latlong2/latlong.dart';

/// Dịch vụ lấy tuyến đường thật theo mạng lưới giao thông.
///
/// Provider mặc định: Valhalla self-host (`costing=truck`, hỗ trợ chiều cao /
/// tải trọng / số trục của xe tải). Fallback: OSRM public (xe hơi) rồi đến
/// đường thẳng offline. Trả về [RouteResult] gồm polyline, quãng đường (km)
/// và thời gian ước tính (phút).
class RouteService {
  RouteService._();
  static final RouteService instance = RouteService._();
  factory RouteService() => instance;

  /// Cho phép test inject client giống ApiService.
  static http.Client client = http.Client();

  /// Địa chỉ Valhalla. Mặc định dùng public demo (FOSSGIS fair-use, không cần
  /// tải PBF). Khi tự host bằng docker-compose/valhalla/docker-compose.yml,
  /// đổi thành http://localhost:8002 trong main().
  static String valhallaBaseUrl = 'https://valhalla1.openstreetmap.de';
  static String osrmBaseUrl = 'https://router.project-osrm.org/route/v1/driving';

  /// 'valhalla' (mặc định, xe tải) hoặc 'osrm'. Tự fallback nếu provider lỗi.
  static String preferredProvider = 'valhalla';

  /// Thông số xe tải dùng cho Valhalla costing_options.truck.
  static TruckProfile truckProfile = const TruckProfile(
    heightMeters: 2.15,
    widthMeters: 2.35,
    lengthMeters: 7.4,
    weightTons: 8.5,
    axleCount: 2,
  );

  /// Cache theo cặp điểm để không gọi lại khi xe di chuyển nhẹ.
  final Map<String, RouteResult> _cache = {};

  Future<RouteResult> getRoute(
    LatLng from,
    LatLng to, {
    bool forceRefresh = false,
  }) async {
    final key = '${from.latitude.toStringAsFixed(3)},${from.longitude.toStringAsFixed(3)}'
        '→${to.latitude.toStringAsFixed(3)},${to.longitude.toStringAsFixed(3)}';
    if (!forceRefresh && _cache.containsKey(key)) return _cache[key]!;

    final providers = preferredProvider == 'osrm'
        ? [_fetchOsrm, _fetchValhalla]
        : [_fetchValhalla, _fetchOsrm];

    for (final fetch in providers) {
      try {
        final result = await fetch(from, to);
        if (result != null) {
          _cache[key] = result;
          return result;
        }
      } catch (e) {
        debugPrint('RouteService: provider lỗi ($e), thử provider tiếp theo.');
      }
    }

    // Fallback: đường thẳng nối 2 điểm (vẫn hiển thị dẫn đường offline).
    return RouteResult(
      points: [
        from,
        LatLng((from.latitude + to.latitude) / 2, (from.longitude + to.longitude) / 2),
        to,
      ],
      distanceKm: const Distance().as(LengthUnit.Kilometer, from, to),
      durationMinutes: null,
      isRealRoad: false,
      provider: 'offline',
    );
  }

  /// OSRM public: profile xe hơi, dùng khi Valhalla chưa sẵn sàng.
  Future<RouteResult?> _fetchOsrm(LatLng from, LatLng to) async {
    final uri = Uri.parse(
      '$osrmBaseUrl/${from.longitude},${from.latitude};${to.longitude},${to.latitude}'
      '?overview=full&geometries=geojson&steps=false',
    );
    final res = await client.get(uri).timeout(const Duration(seconds: 8));
    if (res.statusCode != 200) return null;
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final routes = data['routes'] as List<dynamic>?;
    if (routes == null || routes.isEmpty) return null;
    final route = routes.first as Map<String, dynamic>;
    final points = _decodeGeoJson(route['geometry']?['coordinates']);
    if (points.length < 2) return null;
    return RouteResult(
      points: points,
      distanceKm: ((route['distance'] as num?)?.toDouble() ?? 0) / 1000.0,
      durationMinutes: ((route['duration'] as num?)?.toDouble() ?? 0) / 60,
      isRealRoad: true,
      provider: 'osrm',
    );
  }

  /// Valhalla self-host: costing=truck với thông số thực của xe.
  /// GET /route?json={"locations":[{"lat":..,"lon":..},..],
  ///   "costing":"truck","costing_options":{"truck":{...}},"units":"kilometers"}
  Future<RouteResult?> _fetchValhalla(LatLng from, LatLng to) async {
    final request = <String, dynamic>{
      'locations': [
        {'lat': from.latitude, 'lon': from.longitude},
        {'lat': to.latitude, 'lon': to.longitude},
      ],
      'costing': 'truck',
      'costing_options': {
        'truck': {
          'height': truckProfile.heightMeters,
          'width': truckProfile.widthMeters,
          'length': truckProfile.lengthMeters,
          'weight': truckProfile.weightTons,
          'axle_count': truckProfile.axleCount,
        },
      },
      'units': 'kilometers',
    };
    final uri = Uri.parse('$valhallaBaseUrl/route?json=${Uri.encodeComponent(jsonEncode(request))}');
    final res = await client.get(uri).timeout(const Duration(seconds: 8));
    if (res.statusCode != 200) return null;
    final data = jsonDecode(res.body) as Map<String, dynamic>;
    final trip = data['trip'] as Map<String, dynamic>?;
    final legs = trip?['legs'] as List<dynamic>?;
    if (legs == null || legs.isEmpty) return null;
    final points = <LatLng>[
      LatLng(from.latitude, from.longitude),
    ];
    for (final leg in legs) {
      final shape = (leg as Map<String, dynamic>)['shape'] as String?;
      if (shape == null || shape.isEmpty) continue;
      points.addAll(_decodePolyline6(shape));
    }
    points.add(LatLng(to.latitude, to.longitude));
    if (points.length < 2) return null;
    final summary = legs.first['summary'] as Map<String, dynamic>?;
    return RouteResult(
      points: points,
      distanceKm: (summary?['length'] as num?)?.toDouble() ?? 0,
      durationMinutes: ((summary?['time'] as num?)?.toDouble() ?? 0) / 60,
      isRealRoad: true,
      provider: 'valhalla-truck',
    );
  }

  static List<LatLng> _decodeGeoJson(dynamic coordinates) {
    final points = <LatLng>[];
    if (coordinates is List) {
      for (final c in coordinates) {
        if (c is List && c.length >= 2) {
          points.add(LatLng((c[1] as num).toDouble(), (c[0] as num).toDouble()));
        }
      }
    }
    return points;
  }

  /// Valhalla trả polyline6 (độ chính xác 1e6), âm latitude/longitude được mã hoá zigzag.
  static List<LatLng> _decodePolyline6(String encoded) {
    final points = <LatLng>[];
    var index = 0;
    var lat = 0;
    var lng = 0;
    while (index < encoded.length) {
      int result = 0;
      int shift = 0;
      int byte;
      do {
        byte = encoded.codeUnitAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < encoded.length);
      final dLat = (result & 1) != 0 ? ~(result >> 1) : result >> 1;
      lat += dLat;

      result = 0;
      shift = 0;
      do {
        byte = encoded.codeUnitAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20 && index < encoded.length);
      final dLng = (result & 1) != 0 ? ~(result >> 1) : result >> 1;
      lng += dLng;

      points.add(LatLng(lat / 1e6, lng / 1e6));
    }
    return points;
  }
}

/// Thông số xe tải truyền vào Valhalla `costing_options.truck`.
class TruckProfile {
  final double heightMeters;
  final double widthMeters;
  final double lengthMeters;
  final double weightTons;
  final int axleCount;

  const TruckProfile({
    required this.heightMeters,
    required this.widthMeters,
    required this.lengthMeters,
    required this.weightTons,
    required this.axleCount,
  });
}

class RouteResult {
  final List<LatLng> points;
  final double distanceKm;
  final double? durationMinutes;
  final bool isRealRoad;
  /// Provider đã trả kết quả: 'valhalla-truck', 'osrm' hoặc 'offline'.
  final String provider;

  const RouteResult({
    required this.points,
    required this.distanceKm,
    this.durationMinutes,
    this.isRealRoad = false,
    this.provider = 'osrm',
  });
}
