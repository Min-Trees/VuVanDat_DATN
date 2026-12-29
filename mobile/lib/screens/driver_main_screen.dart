import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:latlong2/latlong.dart';
import '../core/sync/sync_queue.dart';
import '../core/theme/theme.dart';
import '../core/theme/theme_controller.dart';
import '../models/trip_model.dart';
import 'package:geolocator/geolocator.dart';

import '../services/api_service.dart';
import '../services/location_service.dart';
import '../widgets/driver_osm_map.dart';
import 'cockpit_screen.dart';
import 'document_wallet_screen.dart';
import 'driver_profile_screen.dart';
import 'epod_screen.dart';
import 'fuel_entry_screen.dart';
import 'login_screen.dart';
import 'pre_trip_checklist_screen.dart';
import 'trip_offer_screen.dart';
import 'truck_navigation_screen.dart';

class DriverMainScreen extends StatefulWidget {
  /// Mo man hinh cu the ngay khi vao app (dung cho chup anh kiem thu / tinh nang).
  /// Cac gia tri ho tro: 'trip', 'cockpit', 'epod', 'wallet', 'documents', 'fuel'.
  final String? debugInitialScreen;

  /// Tu dong bat mo phong khi khoi chay bang intent `--es action simulate`.
  final bool autoStartSimulation;

  const DriverMainScreen({
    super.key,
    this.debugInitialScreen,
    this.autoStartSimulation = false,
  });

  @override
  State<DriverMainScreen> createState() => _DriverMainScreenState();
}

class _DriverMainScreenState extends State<DriverMainScreen> {
  int _currentIndex = 0;
  String _driverName = 'Nguyễn Văn Tuấn';
  String _vehiclePlate = '43C-189.24';
  final String _vehicleModel = 'Hino 500 FG8JJ7A (8.5 tấn)';
  int _orderStatusCode = 3; // Assigned default until loaded

  late DriverTrip _trip;
  bool _preTripInspected = true;

  /// Id phương tiện / tài xế lấy từ phiên đăng nhập (dùng cho API).
  String? _vehicleId;
  String? _driverId;

  /// Live telemetry của phương tiện (nhiệt độ thùng, áp suất lốp, vận tốc).
  Map<String, dynamic>? _telemetry;

  /// Trạng thái giờ lái (HOS) của tài xế.
  Map<String, dynamic>? _hosStatus;

  /// Lịch sử phí đường bộ VETC / ePass.
  List<Map<String, dynamic>> _tolls = const [];

  /// Cảnh báo lệnh dừng xe / neo bãi (`GET /geofences/detention-records`).
  List<Map<String, dynamic>> _detentions = const [];

  /// Quy định cấm tải & giao thông (`GET /regulations`).
  List<Map<String, dynamic>> _regulations = const [];

  /// Trạng thái check-in / check-out ca làm việc hôm nay.
  String? _activeAttendanceId;
  bool _attendanceLoading = false;

  /// Thông số checklist Pre-Trip thật từ backend (nếu có).
  double? _checklistPercent;
  int? _checklistPassed;
  int? _checklistTotal;

  /// Controller chủ đề sáng/tối (đồng bộ với `VDBusDriverApp`).
  final ThemeController _themeController = ThemeController();

  /// Số hàng đang chờ đồng bộ và bị lỗi (offline queue).
  int _pendingSyncCount = 0;
  int _failedSyncCount = 0;
  Timer? _liveRefreshTimer;

  /// GPS thật: stream vị trí thiết bị + throttle lần gửi telemetry gần nhất.
  StreamSubscription<Position>? _gpsSubscription;
  Timer? _gpsRetryTimer;
  Timer? _gpsHeartbeatTimer;
  DateTime? _lastGpsPushAt;
  DateTime? _lastPositionAtUtc;
  double? _lastPositionLat;
  double? _lastPositionLng;

  /// Quãng đường đã đi được tích lũy trong phiên chạy (km), đẩy lên backend
  /// để cập nhật CurrentOdometerKm & Trip.ActualDistanceKm realtime.
  double _tripDistanceKm = 0;

  /// Vị trí/tốc độ realtime chia sẻ với màn hình dẫn đường (GPS hoặc mô phỏng).
  final ValueNotifier<NavLivePosition> navLivePosition = ValueNotifier(
    const NavLivePosition(16.0712, 108.1495, 0, 0, 0),
  );

  /// Mô phỏng chạy xe ngay trong app: bật/tắt bằng nút trên màn hình.
  /// Khi bật, timer 3s tự sinh tọa độ + tốc độ thực tế và đẩy thẳng lên
  /// backend -> SignalR -> Web Admin, không cần adb hay script ngoài.
  bool _isSimulating = false;
  Timer? _simulationTimer;
  int _simulationTick = 0;
  double _simulatedSpeedKmh = 0;
  double _simulatedLat = 16.0712;
  double _simulatedLng = 108.1495;
  double _simulatedHeading = 90;

  /// Đường mô phỏng quanh Đà Nẵng (QL1A / Nguyễn Văn Linh → Ngô Quyền → Tôn Đức Thắng).
  static const List<_SimWaypoint> _simRoute = [
    _SimWaypoint(16.0712, 108.1495),
    _SimWaypoint(16.0670, 108.1610),
    _SimWaypoint(16.0625, 108.1725),
    _SimWaypoint(16.0580, 108.1840),
    _SimWaypoint(16.0588, 108.1960),
    _SimWaypoint(16.0630, 108.2050),
    _SimWaypoint(16.0695, 108.1990),
    _SimWaypoint(16.0730, 108.1860),
    _SimWaypoint(16.0735, 108.1720),
    _SimWaypoint(16.0712, 108.1495),
  ];

  @override
  void initState() {
    super.initState();
    _setupDefaultTrip();
    _fetchActiveTrip();
    _loadSessionIds();
    _applyDebugInitialScreen();
    _themeController.load();
    _watchSyncQueue();
    _setupSimulationChannel();
    if (widget.autoStartSimulation) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !_isSimulating) _startSimulation();
      });
    }
  }

  /// Nhan lenh mo phong tu ADB / Android Studio:
  /// adb shell am start -n vn.vdbus.driver.vdbus_driver/.MainActivity --es action simulate
  void _setupSimulationChannel() {
    const channel = MethodChannel('vn.vdbus.driver/screen');
    channel.setMethodCallHandler((call) async {
      if (!mounted) return null;
      switch (call.method) {
        case 'toggleSimulation':
          _toggleSimulation();
        case 'openScreen':
          final target = call.arguments as String?;
          if (target == 'cockpit') setState(() => _currentIndex = 1);
      }
      return null;
    });
  }

  /// Nạp id tài xế / phương tiện đã lưu từ phiên đăng nhập.
  Future<void> _loadSessionIds() async {
    // Đảm bảo luôn có phiên hợp lệ khi chạy trực tiếp từ Android Studio
    // (cài mới / xóa dữ liệu / hết hạn refresh token).
    await ApiService.ensureDriverSession();

    var driverId = await ApiService.getDriverId();
    var vehicleId = await ApiService.getVehicleId();

    // Khong tu dong dang nhap bang credential mac dinh: phai co phien that.

    // Fallback: phiên đăng nhập cũ chưa resolve vehicleId -> bổ sung ngay,
    // nếu không GPS realtime sẽ không có vehicleId để ingest.
    if (vehicleId == null || vehicleId.isEmpty) {
      await ApiService.resolveDriverVehicle(driverId);
      driverId = await ApiService.getDriverId();
      vehicleId = await ApiService.ensureVehicleId();
    }
    final driverName = await ApiService.getDriverName();
    final plate = await ApiService.getVehicleLicensePlate();
    if (!mounted) return;
    setState(() {
      _driverId = driverId;
      _vehicleId = vehicleId;
      if (driverName != null && driverName.isNotEmpty) {
        _driverName = driverName;
      }
      if (plate != null && plate.isNotEmpty) {
        _vehiclePlate = plate;
      }
    });
    if (_vehicleId != null && _vehicleId!.isNotEmpty) {
      _liveRefreshTimer?.cancel();
      _liveRefreshTimer = Timer.periodic(const Duration(seconds: 12), (_) {
        if (mounted) {
          _loadLiveData();
        }
      });
      unawaited(_startRealtimeGps());
    }
    await _loadLiveData();
  }

  /// Tải dữ liệu live: telemetry phương tiện, trạng thái HOS, phí đường bộ,
  /// checklist PreTrip, chấm công ca làm, lệnh dừng xe và quy định cấm tải.
  Future<void> _loadLiveData() async {
    final results = await Future.wait([
      ApiService.getVehicleLiveTelemetry(),
      ApiService.getDriverHosStatus(),
      ApiService.getTollTransactions(),
      ApiService.getVehicleChecklists(checklistType: 'PreTrip'),
      ApiService.getDriverAttendance(),
      ApiService.getDetentionRecords(),
      ApiService.getRegulations(),
    ]);

    if (!mounted) return;
    final checklists = results[3] as List<Map<String, dynamic>>;
    final attendanceList = results[4] as List<Map<String, dynamic>>;
    final detentions = results[5] as List<Map<String, dynamic>>;
    final regulations = results[6] as List<Map<String, dynamic>>;

    String? openAttendanceId;
    for (final rec in attendanceList) {
      if (rec['checkInAtUtc'] != null && rec['checkOutAtUtc'] == null) {
        openAttendanceId = rec['id']?.toString();
        break;
      }
    }

    setState(() {
      _telemetry = results[0] as Map<String, dynamic>?;
      _hosStatus = results[1] as Map<String, dynamic>?;
      _tolls = results[2] as List<Map<String, dynamic>>;
      _detentions = detentions;
      _regulations = regulations;
      _activeAttendanceId = openAttendanceId;

      if (checklists.isNotEmpty) {
        final latest = checklists.first;
        final total = (latest['totalItems'] as num?)?.toInt() ?? 0;
        final passed = (latest['passedItems'] as num?)?.toInt() ?? 0;
        final pct = (latest['completionPercent'] as num?)?.toDouble() ?? 0;
        final st = latest['status']?.toString() ?? '';
        _checklistTotal = total;
        _checklistPassed = passed;
        _checklistPercent = pct;
        _preTripInspected =
            st == 'Passed' ||
            st == 'Completed' ||
            st == '3' ||
            (total > 0 && passed == total);
      }
    });
  }

  /// Khởi động GPS thật và đẩy telemetry định kỳ lên TMS (admin thấy vị trí realtime).
  /// Không có quyền/GPS lỗi -> giữ nguyên hành vi mô phỏng, không chặn app.
  Future<void> _startRealtimeGps() async {
    final location = LocationService();
    final started = await location.startListening();
    if (!started) {
      // Quyen GPS co the duoc cap sau khi app da chay (vd: cap qua ADB).
      // Van thu lay mot lan va hen lai de khong mat luong realtime.
      final current = await location.getCurrentPosition();
      if (current != null && mounted) unawaited(_pushRealtimeTelemetry(current));
      _gpsRetryTimer?.cancel();
      _gpsRetryTimer = Timer.periodic(const Duration(seconds: 10), (timer) async {
        if (!mounted) return timer.cancel();
        if (await location.startListening()) {
          timer.cancel();
          _gpsSubscription ??= location.positionStream.listen(_onGpsPosition);
          final last = location.lastPosition;
          if (last != null) unawaited(_pushRealtimeTelemetry(last));
          _gpsHeartbeatTimer?.cancel();
          _gpsHeartbeatTimer = Timer.periodic(const Duration(seconds: 60), (_) {
            if (!mounted) return;
            final latest = location.lastPosition;
            if (latest != null) unawaited(_pushRealtimeTelemetry(latest));
          });
        }
      });
      return;
    }
    // Gui ngay vi tri hien co de admin thay xe som nhat.
    final current = location.lastPosition ?? await location.getCurrentPosition();
    if (current != null && mounted) {
      unawaited(_pushRealtimeTelemetry(current));
    }
    _gpsSubscription ??= location.positionStream.listen(_onGpsPosition);
    // Xe dung yen khong sinh them location update (distanceFilter 10m).
    // Heartbeat 60s giu vị trí/tốc độ 0 tren web admin luon duoc cap nhat.
    _gpsHeartbeatTimer?.cancel();
    _gpsHeartbeatTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      if (!mounted) return;
      final last = location.lastPosition;
      if (last != null) unawaited(_pushRealtimeTelemetry(last));
    });
  }

  void _onGpsPosition(Position position) {
    if (!mounted) return;
    // Dang mo phong thi khong de GPS that (xe dung yen) de toc do ve 0.
    if (_isSimulating) return;
    final now = DateTime.now();
    if (!LocationService.shouldPush(_lastGpsPushAt, now)) return;
    unawaited(_pushRealtimeTelemetry(position));
  }

  // ---------------------------------------------------------------------------
  // MO PHONG CHAY XE REALTIME (nut tren giao dien)
  // ---------------------------------------------------------------------------

  void _toggleSimulation() {
    debugPrint('[SIM] toggle pressed, current=$_isSimulating');
    if (_isSimulating) {
      _stopSimulation();
      return;
    }
    _startSimulation();
  }

  void _startSimulation() {
    debugPrint('[SIM] start simulation, vehicleId=$_vehicleId');
    // Khoi dong tu vi tri GPS hien co neu co, de khong nhay toa do dot ngot.
    final last = LocationService().lastPosition;
    if (last != null) {
      _simulatedLat = last.latitude;
      _simulatedLng = last.longitude;
      _simulatedHeading = last.heading.isFinite && last.heading > 0 ? last.heading : 90;
    } else {
      _simulatedLat = _simRoute.first.lat;
      _simulatedLng = _simRoute.first.lng;
    }
    _simulationTick = 0;
    _simulatedSpeedKmh = 42;
    _isSimulating = true;
    _simulationTimer?.cancel();
    // Gui ngay 1 goi de Web Admin thay toc do doi ngay sau khi bam nut.
    _pushSimulatedTelemetry();
    _simulationTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (!mounted) {
        _stopSimulation();
        return;
      }
      _pushSimulatedTelemetry();
    });

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Đang mô phỏng chạy xe — tốc độ & GPS cập nhật realtime lên Web Admin.'),
        backgroundColor: VDBusColors.primary,
      ),
    );
  }

  void _stopSimulation() {
    _simulationTimer?.cancel();
    _simulationTimer = null;
    if (!_isSimulating) return;
    _isSimulating = false;
    _simulatedSpeedKmh = 0;
    // Guimot goi toc do 0 tai vi tri hien tai de Web Admin khong giu toc do cu.
    _pushSimulatedTelemetry(speedOverride: 0);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Đã dừng mô phỏng, trở lại dữ liệu GPS thực.'),
          backgroundColor: VDBusColors.textMuted,
        ),
      );
    }
  }

  /// Tích lũy quãng đường (km) giữa 2 toạ độ liên tiếp, chỉ cộng khi hợp lệ
  /// (<= 10 km / bước để loại nhiễu nhảy GPS).
  double _accumulateDistance(double lat, double lng, DateTime atUtc) {
    if (_lastPositionLat != null &&
        _lastPositionLng != null &&
        _lastPositionAtUtc != null) {
      final secs = atUtc.difference(_lastPositionAtUtc!).inSeconds;
      if (secs > 0 && secs <= 60) {
        final d = _distanceMeters(
          _SimWaypoint(_lastPositionLat!, _lastPositionLng!),
          _SimWaypoint(lat, lng),
        ) / 1000.0;
        if (d > 0 && d <= 10) _tripDistanceKm += d;
      }
    }
    _lastPositionLat = lat;
    _lastPositionLng = lng;
    _lastPositionAtUtc = atUtc;
    return _tripDistanceKm;
  }

  Future<void> _pushSimulatedTelemetry({double? speedOverride}) async {
    final vehicleId = _vehicleId ?? await ApiService.ensureVehicleId();
    if (vehicleId == null || vehicleId.isEmpty || !mounted) return;

    if (speedOverride == null) {
      _simulationTick++;
      // Toc do tang dan 42 -> 68 km/h co dao dong nhe, luon > 0.
      final base = 42 + (_simulationTick % 9) * 3;
      _simulatedSpeedKmh = base.toDouble();

      // Tinh toa do moi theo huong di tren duong mo phong (moi buoc ~35m / 3s ~ 42km/h).
      _advanceSimulationPosition();

      // Cap nhat thanh toc do tren UI (cockpit) ma khong can doi GPS that.
      if (mounted) {
        setState(() {
          _telemetry = {
            ...?_telemetry,
            'speedKmh': _simulatedSpeedKmh,
            'latitude': _simulatedLat,
            'longitude': _simulatedLng,
          };
        });
      }
    }

    // Tinh huong di tu tien do toa do
    final recordedAt = DateTime.now().toUtc();
    final totalKm = _accumulateDistance(_simulatedLat, _simulatedLng, recordedAt);
    navLivePosition.value = NavLivePosition(
      _simulatedLat,
      _simulatedLng,
      speedOverride ?? _simulatedSpeedKmh,
      _simulatedHeading,
      totalKm,
      simulated: true,
    );
    final payload = <String, dynamic>{
      'vehicleId': vehicleId,
      'latitude': double.parse(_simulatedLat.toStringAsFixed(6)),
      'longitude': double.parse(_simulatedLng.toStringAsFixed(6)),
      'speedKmh': (speedOverride ?? _simulatedSpeedKmh).round(),
      'headingDegrees': _simulatedHeading.round(),
      'tripDistanceKm': double.parse(
        totalKm.toStringAsFixed(4),
      ),
      'accuracyMeters': 5.0,
      'batteryPercent': 85,
      'networkStatus': '4G',
      'recordedAtUtc': recordedAt.toIso8601String(),
      'isSimulated': true,
    };

    _lastGpsPushAt = DateTime.now();
    final result = await ApiService.ingestTelemetry(
      payload,
      bypassThrottle: true,
    );
    debugPrint('[SIM] ingest speed=${payload['speedKmh']} success=${result.isSuccess} status=${result.statusCode} body=${result.data}');
    if (!result.isSuccess &&
        result.statusCode != 401 &&
        result.statusCode != 403 &&
        result.data?['throttled'] != true &&
        mounted) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.ingestTelemetry,
        payload: payload,
      );
    }
  }

  void _advanceSimulationPosition() {
    final current = _SimWaypoint(_simulatedLat, _simulatedLng);
    // Tim waypoint tiep theo tren route, nhay sang khi da toi gan (< 80m).
    var targetIndex = 0;
    var bestDistance = double.infinity;
    for (var i = 0; i < _simRoute.length; i++) {
      final d = _distanceMeters(current, _simRoute[i]);
      if (d < bestDistance) {
        bestDistance = d;
        targetIndex = i;
      }
    }
    final target = _simRoute[(targetIndex + 1) % _simRoute.length];
    final total = _distanceMeters(current, target);
    if (total < 1) return;
    _simulatedHeading = _bearingDegrees(current, target);

    // Quang duong moi sau 3s: speed km/h * (3/3600) * 1000 met
    final stepMeters = _simulatedSpeedKmh * 1000.0 * 3.0 / 3600.0;
    final ratio = (stepMeters / total).clamp(0.0, 1.0);
    _simulatedLat += (target.lat - current.lat) * ratio;
    _simulatedLng += (target.lng - current.lng) * ratio;
  }

  static double _distanceMeters(_SimWaypoint a, _SimWaypoint b) {
    const earthRadius = 6371000.0;
    final dLat = (b.lat - a.lat) * 3.141592653589793 / 180.0;
    final dLng = (b.lng - a.lng) * 3.141592653589793 / 180.0;
    final lat1 = a.lat * 3.141592653589793 / 180.0;
    final lat2 = b.lat * 3.141592653589793 / 180.0;
    final h = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1) * math.cos(lat2) * math.sin(dLng / 2) * math.sin(dLng / 2);
    return 2 * earthRadius * math.asin(math.sqrt(math.min(1.0, h)));
  }

  static double _bearingDegrees(_SimWaypoint a, _SimWaypoint b) {
    final lat1 = a.lat * 3.141592653589793 / 180.0;
    final lat2 = b.lat * 3.141592653589793 / 180.0;
    final dLng = (b.lng - a.lng) * 3.141592653589793 / 180.0;
    final y = math.sin(dLng) * math.cos(lat2);
    final x = math.cos(lat1) * math.sin(lat2) -
        math.sin(lat1) * math.cos(lat2) * math.cos(dLng);
    return (math.atan2(y, x) * 180.0 / 3.141592653589793 + 360) % 360;
  }

  Future<void> _pushRealtimeTelemetry(Position position) async {
    final vehicleId = _vehicleId ?? await ApiService.ensureVehicleId();
    if (vehicleId == null || vehicleId.isEmpty || !mounted) return;
    final base = LocationService.toTelemetryPayload(
      position,
      recordedAtUtc: DateTime.now().toUtc(),
      fallbackSpeedKmh: LocationService().lastSpeedKmh,
    );
    if (base == null) return;
    _lastGpsPushAt = DateTime.now();
    final recordedAt = DateTime.now().toUtc();
    final lat = base['latitude'] as double;
    final lng = base['longitude'] as double;
    final totalKm = _accumulateDistance(lat, lng, recordedAt);
    navLivePosition.value = NavLivePosition(
      lat,
      lng,
      (base['speedKmh'] as num?)?.toDouble() ?? 0,
      (base['headingDegrees'] as num?)?.toDouble() ?? 0,
      totalKm,
    );
    final payload = {
      'vehicleId': vehicleId,
      ...base,
      'tripDistanceKm': double.parse(totalKm.toStringAsFixed(4)),
    };
    final result = await ApiService.ingestTelemetry(payload);
    if (!result.isSuccess &&
        result.statusCode != 401 &&
        result.statusCode != 403 &&
        mounted) {
      // Mất mạng hoặc server từ chối: giữ vị trí lại để đồng bộ khi có mạng.
      // Không enqueue lại khi request bị throttle (đã có payload cùng nội dung).
      if (result.data?['throttled'] != true) {
        await SyncQueueService().enqueue(
          actionType: SyncAction.ingestTelemetry,
          payload: payload,
        );
      }
    }
  }

  /// Theo dõi hàng đợi đồng bộ để hiển thị badge trên thanh trên cùng.
  void _watchSyncQueue() {
    SyncQueueService().addListener(_onSyncQueueChanged);
    _onSyncQueueChanged();
  }

  // ---------------------------------------------------------------------------
  // Getters từ dữ liệu live (backend)
  // ---------------------------------------------------------------------------

  /// Vận tốc hiện tại (km/h) từ telemetry.
  double get _liveSpeedKmh {
    final value = _telemetry?['speedKmh'];
    return value is num ? value.toDouble() : 0;
  }

  /// Tọa độ GPS trực tiếp mới nhất của xe (hoặc mặc định Đà Nẵng).
  double get _liveLat {
    final value = _telemetry?['latitude'];
    return value is num ? value.toDouble() : 16.0712;
  }

  double get _liveLng {
    final value = _telemetry?['longitude'];
    return value is num ? value.toDouble() : 108.1754;
  }

  double get _liveHeading {
    final value = _telemetry?['headingDegrees'];
    return value is num ? value.toDouble() : 120.0;
  }

  /// Nhiệt độ thùng hàng (°C) từ telemetry.
  double? get _cargoTempC {
    final value = _telemetry?['temperatureCelsius'];
    return value is num ? value.toDouble() : null;
  }

  /// Số phút giờ lái liên tục còn lại (HOS).
  int get _remainingDriveMinutes {
    final value = _hosStatus?['remainingContinuousMinutes'];
    if (value is num) return value.toInt();
    final daily = _hosStatus?['remainingDailyMinutes'];
    if (daily is num) return daily.toInt();
    return 0;
  }

  /// Danh sách áp suất lốp từ telemetry.
  List<Map<String, dynamic>> get _tirePressures {
    final raw = _telemetry?['tirePressures'];
    if (raw is List) {
      return raw.whereType<Map<String, dynamic>>().toList(growable: false);
    }
    return const [];
  }

  /// Số lốp đang bị cảnh báo (áp suất thấp / nhiệt độ cao).
  int get _tireAlertCount => _tirePressures.where((t) {
    final psi = t['pressurePsi'];
    final temp = t['temperatureCelsius'];
    final lowPsi = psi is num && psi < 100;
    final hot = temp is num && temp > 70;
    return lowPsi || hot;
  }).length;

  /// Chuỗi tóm tắt trạng thái TPMS, ví dụ "6 / 6 LỐP ĐẠT".
  String get _tireSummary {
    final total = _tirePressures.length;
    if (total == 0) return '—';
    return '${total - _tireAlertCount} / $total LỐP ĐẠT';
  }

  /// Khoảng áp suất lốp, ví dụ "112 - 116 PSI".
  String get _tirePressureRange {
    final values = _tirePressures
        .map((t) => t['pressurePsi'])
        .whereType<num>()
        .map((v) => v.toDouble())
        .toList();
    if (values.isEmpty) return '—';
    values.sort();
    return '${values.first.round()} - ${values.last.round()} PSI';
  }

  void _onSyncQueueChanged() {
    if (!mounted) return;
    setState(() {
      _pendingSyncCount = SyncQueueService().pendingCount;
      _failedSyncCount = SyncQueueService().failedCount;
    });
  }

  @override
  void dispose() {
    _liveRefreshTimer?.cancel();
    _gpsSubscription?.cancel();
    _gpsRetryTimer?.cancel();
    _gpsHeartbeatTimer?.cancel();
    _simulationTimer?.cancel();
    SyncQueueService().removeListener(_onSyncQueueChanged);
    super.dispose();
  }

  /// Mo truc tiep man hinh theo `debugInitialScreen` (chi dung cho kiem thu).
  void _applyDebugInitialScreen() {
    final target = widget.debugInitialScreen;
    if (target == null || target.isEmpty) return;

    // Doi tab truoc, cac man hinh push sang do.
    switch (target) {
      case 'cockpit':
        _currentIndex = 1;
        break;
      case 'epod':
        _currentIndex = 2;
        break;
      case 'wallet':
        _currentIndex = 3;
        break;
      case 'profile':
      case 'hr':
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => const DriverProfileScreen()),
          );
        });
        return;
      default:
        _currentIndex = 0;
    }

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      switch (target) {
        case 'documents':
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => DocumentWalletScreen(
                driverName: _driverName,
                vehiclePlate: _vehiclePlate,
              ),
            ),
          );
          break;
        case 'fuel':
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => FuelEntryScreen(
                vehiclePlate: _vehiclePlate,
                driverName: _driverName,
                vehicleId: _vehicleId,
                driverId: _driverId,
              ),
            ),
          );
          break;
        case 'cockpit-hud':
          Navigator.of(context).push(
            MaterialPageRoute(
              builder: (_) => CockpitScreen(
                vehiclePlate: _vehiclePlate,
                driverName: _driverName,
                vehicleId: _vehicleId,
                driverId: _driverId,
              ),
            ),
          );
          break;
      }
    });
  }

  void _setupDefaultTrip() {
    _trip = DriverTrip(
      id: 'd0000001-1111-1111-1111-111111111111',
      tripCode: 'CH-2026-0881',
      orderId: 'c1000001-0000-0000-0000-000000000001',
      orderCode: 'DH-20261024-8192',
      vehiclePlate: _vehiclePlate,
      vehicleModel: _vehicleModel,
      totalWeightKg: 8500,
      totalVolumeCbm: 32,
      currentStep: TripStep.scheduled,
      isSimulated: false,
      stops: [
        TripStop(
          order: 1,
          type: 'Pickup',
          address: 'Kho Tổng Vinamilk, KCN Hòa Khánh, Liên Chiểu, Đà Nẵng',
          contactName: 'Nguyễn Văn Hùng (Quản lý kho)',
          contactPhone: '0905123456',
          scheduledTime: DateTime.now().add(const Duration(minutes: 45)),
        ),
        TripStop(
          order: 2,
          type: 'Delivery',
          address:
              'Tổng kho Co.opmart Đà Nẵng, 478 Điện Biên Phủ, Thanh Khê, Đà Nẵng',
          contactName: 'Trần Đình Long (Bộ phận giao nhận)',
          contactPhone: '0905333444',
          scheduledTime: DateTime.now().add(const Duration(hours: 3)),
        ),
      ],
    );
  }

  Future<void> _fetchActiveTrip() async {
    try {
      final apiData = await ApiService.getActiveTrip();
      if (apiData != null && mounted) {
        final tripId = apiData['id']?.toString();
        final tripCode = apiData['tripCode'] as String? ?? 'CH-2026-0881';
        final orders = apiData['orders'];
        final firstOrder =
            orders is List && orders.isNotEmpty && orders.first is Map
            ? orders.first as Map
            : null;
        final orderId = firstOrder?['id']?.toString();
        final orderCode = firstOrder?['orderCode']?.toString();
        final vehicle = apiData['vehicle'];
        final plate =
            (vehicle is Map ? vehicle['licensePlate']?.toString() : null) ??
            apiData['licensePlate'] as String? ??
            '43C-189.24';
        final tripStatusRaw = apiData['status']?.toString().toLowerCase() ?? 'scheduled';
        final orderStatusRaw = firstOrder?['status'];
        int resolvedOrderStatus = 3;
        if (orderStatusRaw is int) {
          resolvedOrderStatus = orderStatusRaw;
        } else {
          final os = orderStatusRaw?.toString().toLowerCase() ?? '';
          const map = {
            'draft': 1, '1': 1,
            'pendingdispatch': 2, '2': 2,
            'assigned': 3, '3': 3,
            'driveraccepted': 4, '4': 4,
            'intransittopickup': 5, '5': 5,
            'loadingcargo': 6, '6': 6,
            'intransitdelivery': 7, '7': 7,
            'delivered': 8, '8': 8,
            'partiallydelivered': 9, '9': 9,
            'reconciled': 10, '10': 10,
            'cancelled': 11, '11': 11,
          };
          resolvedOrderStatus = map[os] ?? (tripStatusRaw == 'completed' || tripStatusRaw == '3' ? 8 : tripStatusRaw == 'inprogress' || tripStatusRaw == '2' ? 7 : 3);
        }

        TripStep step = TripStep.scheduled;
        if (resolvedOrderStatus >= 8) {
          step = TripStep.completed;
        } else if (resolvedOrderStatus == 7) {
          step = TripStep.inTransit;
        } else if (resolvedOrderStatus == 6) {
          step = TripStep.loading;
        } else if (resolvedOrderStatus == 5) {
          step = TripStep.atPickup;
        }

        final stops = _parseStops(apiData['stops']);

        setState(() {
          _vehiclePlate = plate;
          _orderStatusCode = resolvedOrderStatus;
          _trip = _trip.copyWith(
            id: tripId,
            tripCode: tripCode,
            orderId: orderId,
            orderCode: orderCode,
            vehiclePlate: plate,
            currentStep: step,
            stops: stops.isNotEmpty ? stops : null,
            isSimulated: false,
          );
        });
      }
    } catch (_) {}
  }

  /// Chuyen danh sach `stops` tu backend thanh model `TripStop`.
  List<TripStop> _parseStops(dynamic raw) {
    if (raw is! List) return const [];

    final result = <TripStop>[];
    for (final item in raw) {
      if (item is! Map) continue;
      final scheduled =
          DateTime.tryParse(item['scheduledArrivalUtc']?.toString() ?? '') ??
          DateTime.now();

      result.add(
        TripStop(
          id: item['id']?.toString() ?? '',
          order: (item['stopOrder'] as num?)?.toInt() ?? (result.length + 1),
          type: item['stopType']?.toString() ?? 'Delivery',
          address: item['address']?.toString() ?? '',
          contactName: item['contactPerson']?.toString() ?? '',
          contactPhone: item['contactPhone']?.toString() ?? '',
          scheduledTime: scheduled,
          isCompleted: item['status']?.toString() == 'Completed',
          latitude: (item['latitude'] as num?)?.toDouble(),
          longitude: (item['longitude'] as num?)?.toDouble(),
        ),
      );
    }
    return result;
  }

  /// Đồng bộ thời điểm đến điểm dừng với backend (`PUT /operations/stops/{id}/arrival`).
  Future<void> _syncStopArrival(TripStop? stop) async {
    if (stop == null || stop.id.isEmpty) return;
    final res = await ApiService.arrivedAtStop(stop.id);
    if (!res.isSuccess && res.statusCode == null) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.arrivedAtStop,
        payload: {
          'stopId': stop.id,
          'arrivalUtc': DateTime.now().toUtc().toIso8601String(),
        },
      );
    }
  }

  /// Ghi nhật ký tiến trình chuyến (`POST /operations/trip-history`).
  Future<void> _recordHistory(int historyStatus, String desc) async {
    if (_trip.id.isEmpty) return;
    final payload = {
      'tripId': _trip.id,
      'status': historyStatus,
      'occurredAtUtc': DateTime.now().toUtc().toIso8601String(),
      'speedKph': _liveSpeedKmh.round(),
      'description': desc,
      'performedByUserId': _driverId ?? '',
    };
    final res = await ApiService.addTripHistory(payload);
    if (!res.isSuccess && res.statusCode == null) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.addTripHistory,
        payload: payload,
      );
    }
  }

  TripStop? _findStopByType(String typeHint) {
    for (final s in _trip.stops) {
      if (s.type.toUpperCase().contains(typeHint.toUpperCase())) return s;
    }
    return _trip.stops.isNotEmpty ? _trip.stops.first : null;
  }

  Future<void> _syncTripStatus(int targetStatus, String reason) async {
    final ok = await ApiService.advanceTripStatus(
      _trip.id,
      targetStatus,
      reason,
    );
    if (!ok) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.advanceTripStatus,
        payload: {
          'tripId': _trip.id,
          'targetStatus': targetStatus,
          'reason': reason,
        },
      );
    }
  }

  void _advanceTripStep() async {
    switch (_trip.currentStep) {
      case TripStep.scheduled:
        setState(() {
          _trip = _trip.copyWith(currentStep: TripStep.atPickup);
        });
        if (_orderStatusCode <= 3) {
          await _syncTripStatus(4, 'Tài xế đã xác nhận nhận lệnh điều xe');
        }
        await _syncTripStatus(5, 'Tài xế đang di chuyển đến kho lấy hàng');
        _orderStatusCode = 5;
        await _syncStopArrival(_findStopByType('PICK'));
        await _recordHistory(1, 'Bắt đầu di chuyển đến điểm lấy hàng');
        break;
      case TripStep.atPickup:
        setState(() {
          _trip = _trip.copyWith(currentStep: TripStep.loading);
        });
        await _syncTripStatus(6, 'Bắt đầu bốc xếp hàng và kiểm tra niêm phong chì');
        _orderStatusCode = 6;
        await _recordHistory(2, 'Đang bốc xếp hàng tại điểm lấy');
        break;
      case TripStep.loading:
        setState(() {
          _trip = _trip.copyWith(currentStep: TripStep.inTransit);
        });
        await _syncTripStatus(7, 'Bốc xếp xong, xe đang vận chuyển giao hàng');
        _orderStatusCode = 7;
        await _recordHistory(3, 'Khởi hành vận chuyển trên tuyến');
        break;
      case TripStep.inTransit:
        setState(() {
          _trip = _trip.copyWith(currentStep: TripStep.atDelivery);
        });
        await _syncStopArrival(_findStopByType('DELIV'));
        await _recordHistory(5, 'Đã tới điểm giao hàng và chuẩn bị ký nhận ePOD');
        break;
      case TripStep.atDelivery:
        // Switch to ePOD Tab
        setState(() {
          _currentIndex = 2;
        });
        break;
      case TripStep.completed:
        _setupDefaultTrip();
        setState(() {});
        break;
    }
  }

  void _openTripOffer() {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => TripOfferScreen(
        onAccept: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text(
                'Đã nhận chuyến xe #CH-2026-0881 thành công! Đang kích hoạt dẫn đường...',
              ),
              backgroundColor: VDBusColors.primary,
            ),
          );
          _openTruckNavigation();
        },
        onReject: (reason) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Đã từ chối chuyến: $reason'),
              backgroundColor: VDBusColors.textSecondary,
            ),
          );
        },
      ),
    );
  }

  void _openTruckNavigation() {
    final waypoints = _trip.stops
        .where((s) => s.latitude != null && s.longitude != null)
        .map(
          (s) => NavWaypoint(
            id: s.id,
            title: s.type.toUpperCase().contains('PICK')
                ? 'ĐIỂM LẤY HÀNG'
                : 'ĐIỂM GIAO HÀNG',
            address: s.address,
            contactName: s.contactName,
            contactPhone: s.contactPhone,
            position: LatLng(s.latitude!, s.longitude!),
          ),
        )
        .toList();

    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => TruckNavigationScreen(
          tripId: _trip.id,
          orderId: _trip.orderId,
          vehicleId: _vehicleId,
          initialPosition: LatLng(_liveLat, _liveLng),
          livePosition: navLivePosition,
          waypoints: waypoints,
          onLocationChanged: (pos, speed, heading) {
            if (!mounted) return;
            setState(() {
              _telemetry = {
                ...?_telemetry,
                'latitude': pos.latitude,
                'longitude': pos.longitude,
                'speedKmh': speed,
                'headingDegrees': heading,
              };
            });
          },
          onStopArrived: (legIndex, wp) async {
            if (!mounted) return;
            await _recordHistory(
              legIndex == 1 ? 2 : 5,
              'Tài xế xác nhận đến ${wp?.title ?? 'điểm dừng $legIndex'} qua điều hướng',
            );
          },
          onFinishToEpod: () {
            setState(() {
              _trip = _trip.copyWith(currentStep: TripStep.atDelivery);
              _currentIndex = 2; // Switch to ePOD Tab
            });
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text(
                  'Đã đến Điểm giao hàng! Đang mở biên bản ký nhận ePOD.',
                ),
                backgroundColor: VDBusColors.primary,
              ),
            );
          },
        ),
      ),
    );
  }

  Future<void> _openPreTripChecklist() async {
    final result = await Navigator.of(context).push<Map<String, dynamic>>(
      MaterialPageRoute(
        builder: (_) => PreTripChecklistScreen(
          vehiclePlate: _vehiclePlate,
          vehicleId: _vehicleId,
          tripId: _trip.id,
        ),
      ),
    );

    if (!mounted || result == null) return;
    setState(() {
      _preTripInspected = result['passed'] == true;
      _checklistPercent = (result['completionPercent'] as num?)?.toDouble();
      _checklistPassed = (result['passedItems'] as num?)?.toInt();
      _checklistTotal = (result['totalItems'] as num?)?.toInt();
    });
  }

  Future<void> _handleAttendanceToggle() async {
    if (_attendanceLoading) return;
    setState(() => _attendanceLoading = true);

    if (_activeAttendanceId == null) {
      final res = await ApiService.checkInAttendance(driverId: _driverId);
      if (!mounted) return;
      setState(() => _attendanceLoading = false);
      if (res.isSuccess && res.data != null) {
        setState(() {
          _activeAttendanceId = res.data!['id']?.toString();
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Check-in ca làm việc thành công!'),
            backgroundColor: VDBusColors.successText,
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(res.error ?? 'Check-in thất bại.'),
            backgroundColor: VDBusColors.errorText,
          ),
        );
      }
    } else {
      final res = await ApiService.checkOutAttendance(_activeAttendanceId!);
      if (!mounted) return;
      setState(() => _attendanceLoading = false);
      if (res.isSuccess) {
        final workedHours = (res.data?['workedHours'] as num?)?.toDouble() ?? 0;
        setState(() {
          _activeAttendanceId = null;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Check-out ca thành công (${workedHours.toStringAsFixed(1)} giờ).',
            ),
            backgroundColor: VDBusColors.primary,
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(res.error ?? 'Check-out thất bại.'),
            backgroundColor: VDBusColors.errorText,
          ),
        );
      }
    }
  }

  Future<void> _showScanPackageDialog() async {
    final codeController = TextEditingController();
    final locationController = TextEditingController(
      text: _trip.stops.isNotEmpty
          ? _trip.stops.first.address
          : 'Kho giao nhận Đà Nẵng',
    );
    bool submitting = false;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Row(
            children: [
              Icon(Icons.qr_code_scanner, color: VDBusColors.primary, size: 22),
              SizedBox(width: 8),
              Text(
                'Quét mã kiện hàng (QR/Barcode)',
                style: TextStyle(fontSize: 16),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: codeController,
                decoration: const InputDecoration(
                  labelText: 'Mã kiện hàng (VD: PKG-ABCD1234)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: locationController,
                decoration: const InputDecoration(
                  labelText: 'Vị trí quét mã',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('HỦY'),
            ),
            ElevatedButton(
              onPressed: submitting
                  ? null
                  : () async {
                      final code = codeController.text.trim();
                      if (code.isEmpty) return;
                      final messenger = ScaffoldMessenger.of(this.context);
                      setDialogState(() => submitting = true);
                      final res = await ApiService.scanPackageCode(
                        codeValue: code,
                        scanLocation: locationController.text.trim(),
                      );
                      if (!ctx.mounted) return;
                      Navigator.pop(ctx);
                      if (res.isSuccess) {
                        messenger.showSnackBar(
                          SnackBar(
                            content: Text(
                              'Đã xác nhận quét mã kiện hàng $code thành công.',
                            ),
                            backgroundColor: VDBusColors.successText,
                          ),
                        );
                      } else if (res.statusCode == null) {
                        await SyncQueueService().enqueue(
                          actionType: SyncAction.scanPackageCode,
                          payload: {
                            'codeValue': code,
                            'scannedByUserId': _driverId ?? '',
                            'scanLocation': locationController.text.trim(),
                          },
                        );
                        messenger.showSnackBar(
                          SnackBar(
                            content: Text(
                              'Offline — đã lưu mã $code vào hàng đợi đồng bộ.',
                            ),
                            backgroundColor: VDBusColors.amberAction,
                          ),
                        );
                      } else {
                        messenger.showSnackBar(
                          SnackBar(
                            content: Text(
                              res.error ?? 'Không tìm thấy mã hàng.',
                            ),
                            backgroundColor: VDBusColors.errorText,
                          ),
                        );
                      }
                    },
              child: const Text('XÁC NHẬN QUÉT'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showTripHistoryAndRegulationsSheet() async {
    final history = _trip.id.isNotEmpty
        ? await ApiService.getTripHistory(tripId: _trip.id)
        : <Map<String, dynamic>>[];
    if (!mounted) return;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.7,
        maxChildSize: 0.9,
        minChildSize: 0.4,
        builder: (_, scrollCtrl) => Container(
          padding: const EdgeInsets.all(VDBusSpace.lg),
          decoration: const BoxDecoration(
            color: VDBusColors.surface,
            borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
          ),
          child: ListView(
            controller: scrollCtrl,
            children: [
              const Text(
                'Nhật ký hành trình & Quy định cấm tải',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: VDBusColors.textPrimary,
                ),
              ),
              const Divider(),
              const Text(
                'Lịch sử hành trình chuyến xe',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  color: VDBusColors.primary,
                ),
              ),
              const SizedBox(height: 6),
              if (history.isEmpty)
                const Text(
                  'Chưa có bản ghi lịch sử hành trình.',
                  style: TextStyle(
                    fontSize: 12,
                    color: VDBusColors.textSecondary,
                  ),
                )
              else
                ...history
                    .take(8)
                    .map(
                      (h) => ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.timeline,
                          size: 18,
                          color: VDBusColors.primary,
                        ),
                        title: Text(
                          h['description']?.toString() ??
                              h['status']?.toString() ??
                              '',
                        ),
                        subtitle: Text(_formatTollTime(h['occurredAtUtc'])),
                      ),
                    ),
              const SizedBox(height: 12),
              const Text(
                'Quy định cấm tải & hạn chế tuyến đường',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  color: VDBusColors.warningText,
                ),
              ),
              const SizedBox(height: 6),
              if (_regulations.isEmpty)
                const Text(
                  'Chưa tải được dữ liệu quy định tuyến đường.',
                  style: TextStyle(
                    fontSize: 12,
                    color: VDBusColors.textSecondary,
                  ),
                )
              else
                ..._regulations
                    .take(8)
                    .map(
                      (r) => ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.gavel_outlined,
                          size: 18,
                          color: VDBusColors.warningText,
                        ),
                        title: Text(r['routeName']?.toString() ?? ''),
                        subtitle: Text(
                          '${r['startTime'] ?? ''} - ${r['endTime'] ?? ''} · Tối đa ${r['maxWeightTons'] ?? 0} tấn · ${r['legalNote'] ?? ''}',
                        ),
                      ),
                    ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showCopilotSheet() async {
    final questionCtrl = TextEditingController();
    String? answer;
    bool asking = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) => Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(context).viewInsets.bottom,
          ),
          child: Container(
            padding: const EdgeInsets.all(VDBusSpace.lg),
            decoration: const BoxDecoration(
              color: VDBusColors.surface,
              borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Trợ lý VDBus AI Copilot',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: VDBusColors.primary,
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: questionCtrl,
                  decoration: const InputDecoration(
                    labelText:
                        'Hỏi về giờ lái, quy định cấm tải hoặc tuyến đường...',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                ElevatedButton.icon(
                  onPressed: asking
                      ? null
                      : () async {
                          final q = questionCtrl.text.trim();
                          if (q.isEmpty) return;
                          setModalState(() => asking = true);
                          final res = await ApiService.queryCopilot(q);
                          setModalState(() {
                            asking = false;
                            answer = res.isSuccess
                                ? (res.data?['answer']?.toString() ??
                                      jsonEncode(res.data))
                                : (res.error ??
                                      'Không thể kết nối AI Copilot.');
                          });
                        },
                  icon: const Icon(Icons.auto_awesome),
                  label: Text(asking ? 'ĐANG XỬ LÝ...' : 'GỬI CÂU HỎI'),
                ),
                if (answer != null) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: VDBusColors.primarySubtle,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      answer!,
                      style: const TextStyle(
                        fontSize: 13,
                        color: VDBusColors.textPrimary,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _getStepTitle(TripStep step) {
    switch (step) {
      case TripStep.scheduled:
        return 'Chờ bắt đầu';
      case TripStep.atPickup:
        return 'Đã đến điểm lấy hàng';
      case TripStep.loading:
        return 'Đang bốc xếp hàng';
      case TripStep.inTransit:
        return 'Đang vận chuyển';
      case TripStep.atDelivery:
        return 'Đã đến điểm giao hàng';
      case TripStep.completed:
        return 'Chuyến xe hoàn tất';
    }
  }

  String _getActionButtonLabel(TripStep step) {
    switch (step) {
      case TripStep.scheduled:
        return 'BẮT ĐẦU ĐI ĐẾN ĐIỂM LẤY HÀNG';
      case TripStep.atPickup:
        return 'XÁC NHẬN BẮT ĐẦU XẾP HÀNG';
      case TripStep.loading:
        return 'XẾP HÀNG XONG - KHỞI HÀNH';
      case TripStep.inTransit:
        return 'ĐÃ TỚI ĐIỂM GIAO HÀNG';
      case TripStep.atDelivery:
        return 'TIẾN HÀNH GIAO HÀNG & KÝ ePOD';
      case TripStep.completed:
        return 'KHỞI TẠO CHUYẾN XE MỚI';
    }
  }

  Color _getStatusBg(TripStep step) {
    switch (step) {
      case TripStep.completed:
        return VDBusColors.successBg;
      case TripStep.inTransit:
      case TripStep.atDelivery:
        return VDBusColors.infoBg;
      default:
        return VDBusColors.warningBg;
    }
  }

  Color _getStatusText(TripStep step) {
    switch (step) {
      case TripStep.completed:
        return VDBusColors.successText;
      case TripStep.inTransit:
      case TripStep.atDelivery:
        return VDBusColors.infoText;
      default:
        return VDBusColors.warningText;
    }
  }

  void _handleLogout() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.logout, color: VDBusColors.errorText, size: 20),
            SizedBox(width: 8),
            Text('Xác nhận đăng xuất'),
          ],
        ),
        content: const Text(
          'Bạn có chắc chắn muốn đăng xuất ca làm việc hiện tại không?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('HỦY'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: VDBusColors.errorText,
              foregroundColor: VDBusColors.onPrimary,
            ),
            child: const Text('ĐĂNG XUẤT'),
          ),
        ],
      ),
    );

    if (confirm == true) {
      await ApiService.clearSession();
      if (!mounted) return;
      Navigator.of(
        context,
      ).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            const Icon(
              Icons.local_shipping,
              color: VDBusColors.primary,
              size: 24,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'VDBus Tài xế',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                      color: VDBusColors.textPrimary,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  Text(
                    '$_driverName - Xe: $_vehiclePlate',
                    style: const TextStyle(
                      fontSize: 11,
                      color: VDBusColors.textSecondary,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          // Nut MO PHONG chay xe (icon gon de app bar khong bi overflow)
          IconButton(
            icon: Icon(
              _isSimulating ? Icons.stop_circle_outlined : Icons.play_circle_outlined,
              color: _isSimulating ? VDBusColors.amberAction : VDBusColors.primary,
              size: 22,
            ),
            tooltip: _isSimulating
                ? 'Dừng mô phỏng (${_simulatedSpeedKmh.round()} km/h)'
                : 'Mô phỏng chạy xe',
            onPressed: _toggleSimulation,
          ),
          // Badge hàng đợi đồng bộ offline & mục lỗi
          if (_pendingSyncCount > 0 || _failedSyncCount > 0)
            Stack(
              alignment: Alignment.center,
              children: [
                IconButton(
                  icon: Icon(
                    Icons.cloud_sync_outlined,
                    size: 20,
                    color: _failedSyncCount > 0 ? VDBusColors.errorText : null,
                  ),
                  tooltip: _failedSyncCount > 0
                      ? 'Thử lại đồng bộ ($_failedSyncCount lỗi, $_pendingSyncCount chờ)'
                      : 'Đồng bộ ngay ($_pendingSyncCount mục đang chờ)',
                  onPressed: () async {
                    if (_failedSyncCount > 0) {
                      await SyncQueueService().retryFailed();
                    } else {
                      await SyncQueueService().flushQueue();
                    }
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          'Đã thử đồng bộ lại hàng đợi (còn ${SyncQueueService().pendingCount} chờ, ${SyncQueueService().failedCount} lỗi).',
                        ),
                        backgroundColor: VDBusColors.primary,
                      ),
                    );
                  },
                ),
                Positioned(
                  top: 8,
                  right: 6,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: _failedSyncCount > 0
                          ? VDBusColors.errorText
                          : VDBusColors.amberAction,
                      shape: BoxShape.circle,
                    ),
                    constraints: const BoxConstraints(minWidth: 16),
                    child: Text(
                      '${_pendingSyncCount + _failedSyncCount}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.onPrimary,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          // Chuyển đổi sáng / tối
          IconButton(
            icon: Icon(
              Theme.of(context).brightness == Brightness.dark
                  ? Icons.light_mode_outlined
                  : Icons.dark_mode_outlined,
              size: 20,
            ),
            tooltip: 'Chuyển đổi giao diện sáng/tối',
            onPressed: () => _themeController.toggle(),
          ),
          IconButton(
            icon: const Icon(Icons.refresh, size: 20),
            tooltip: 'Làm mới dữ liệu live',
            onPressed: () async {
              await _loadLiveData();
              if (!context.mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Đã làm mới dữ liệu phương tiện & giờ lái.'),
                  backgroundColor: VDBusColors.primary,
                ),
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.logout, size: 20),
            tooltip: 'Đăng xuất ca làm việc',
            onPressed: _handleLogout,
          ),
        ],
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: [
          _buildTripTab(),
          _buildCockpitAndMapTab(),
          _buildEpodTab(),
          _buildWalletAndExpensesTab(),
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          if (index == 4) {
            Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const DriverProfileScreen()),
            );
            return;
          }
          setState(() {
            _currentIndex = index;
          });
        },
        type: BottomNavigationBarType.fixed,
        selectedItemColor: VDBusColors.primary,
        unselectedItemColor: VDBusColors.textMuted,
        selectedFontSize: 12,
        unselectedFontSize: 11,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.local_shipping_outlined),
            activeIcon: Icon(Icons.local_shipping),
            label: 'Chuyến xe',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.speed_outlined),
            activeIcon: Icon(Icons.speed),
            label: 'Buồng lái',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.draw_outlined),
            activeIcon: Icon(Icons.draw),
            label: 'Ký ePOD',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.account_balance_wallet_outlined),
            activeIcon: Icon(Icons.account_balance_wallet),
            label: 'Ví xe & Sổ',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.person_outline),
            activeIcon: Icon(Icons.person),
            label: 'Hồ sơ',
          ),
        ],
      ),
    );
  }

  // TAB 1: Chuyến xe & Tiến trình
  Widget _buildTripTab() {
    final statusBg = _getStatusBg(_trip.currentStep);
    final statusText = _getStatusText(_trip.currentStep);

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(VDBusSpace.lg),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Trip Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: VDBusColors.surface,
                border: Border.all(color: VDBusColors.borderSubtle),
                borderRadius: BorderRadius.circular(VDBusRadius.md),
                boxShadow: const [
                  BoxShadow(
                    color: VDBusColors.shadowSm,
                    blurRadius: 4,
                    offset: Offset(0, 2),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Row(
                          children: [
                            const Icon(
                              Icons.confirmation_number_outlined,
                              size: 18,
                              color: VDBusColors.primary,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                'Chuyến xe: ${_trip.tripCode}',
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: VDBusColors.textPrimary,
                                ),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: statusBg,
                          border: Border.all(color: statusText),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          _getStepTitle(_trip.currentStep),
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: statusText,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const Icon(
                        Icons.inventory_2_outlined,
                        size: 16,
                        color: VDBusColors.primary,
                      ),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Text(
                          'Đơn hàng: ${_trip.orderCode} (Sữa tươi tiệt trùng Vinamilk)',
                          style: const TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: VDBusColors.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Row(
                    children: [
                      const Icon(
                        Icons.scale_outlined,
                        size: 16,
                        color: VDBusColors.textMuted,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'Trọng tải: ${(_trip.totalWeightKg / 1000).toStringAsFixed(1)} tấn - ${_trip.totalVolumeCbm} CBM',
                        style: const TextStyle(
                          fontSize: 13,
                          color: VDBusColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            const SizedBox(height: 12),

            // Pre-trip inspection banner
            InkWell(
              onTap: _openPreTripChecklist,
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: _preTripInspected
                      ? VDBusColors.successBg
                      : VDBusColors.warningBg,
                  borderRadius: BorderRadius.circular(VDBusRadius.sm),
                  border: Border.all(
                    color: _preTripInspected
                        ? VDBusColors.successText
                        : VDBusColors.warningText,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      _preTripInspected
                          ? Icons.verified
                          : Icons.warning_amber_rounded,
                      color: _preTripInspected
                          ? VDBusColors.successText
                          : VDBusColors.warningText,
                      size: 22,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _preTripInspected
                                ? 'Kiểm tra xe trước chuyến: ĐÃ ĐẠT YÊU CẦU'
                                : 'Yêu cầu kiểm tra kỹ thuật xe trước khi xuất bến',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: _preTripInspected
                                  ? VDBusColors.successText
                                  : VDBusColors.warningText,
                            ),
                          ),
                          if (_checklistTotal != null)
                            Text(
                              'Tiến độ: $_checklistPassed/$_checklistTotal hạng mục (${(_checklistPercent ?? 0).toStringAsFixed(0)}%)',
                              style: const TextStyle(
                                fontSize: 11,
                                color: VDBusColors.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.arrow_forward_ios,
                      size: 14,
                      color: VDBusColors.textMuted,
                    ),
                  ],
                ),
              ),
            ),

            const SizedBox(height: 10),

            // Shift Check-in/Check-out & QR Package Scan quick actions
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _attendanceLoading
                        ? null
                        : _handleAttendanceToggle,
                    icon: Icon(
                      _activeAttendanceId == null ? Icons.login : Icons.logout,
                      size: 16,
                      color: _activeAttendanceId == null
                          ? VDBusColors.successText
                          : VDBusColors.warningText,
                    ),
                    label: Text(
                      _activeAttendanceId == null
                          ? 'CHECK-IN CA'
                          : 'CHECK-OUT CA',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: _activeAttendanceId == null
                            ? VDBusColors.successText
                            : VDBusColors.warningText,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 40),
                      side: BorderSide(
                        color: _activeAttendanceId == null
                            ? VDBusColors.successBorder
                            : VDBusColors.warningBorder,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _showScanPackageDialog,
                    icon: const Icon(
                      Icons.qr_code_scanner,
                      size: 16,
                      color: VDBusColors.primary,
                    ),
                    label: const Text(
                      'QUÉT MÃ KIỆN HÀNG',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.primary,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 40),
                      side: const BorderSide(color: VDBusColors.primaryBorder),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 12),

            // Demo Actions: Grab Offer 15s & Truck Turn-by-Turn Navigation
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _openTripOffer,
                    icon: const Icon(
                      Icons.flash_on,
                      size: 16,
                      color: VDBusColors.amberAction,
                    ),
                    label: const Text(
                      'ĐỀ NGHỊ CHUYẾN (15S)',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.amberAction,
                      ),
                    ),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 44),
                      side: const BorderSide(color: VDBusColors.amberAction),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _openTruckNavigation,
                    icon: const Icon(
                      Icons.navigation,
                      size: 16,
                      color: VDBusColors.onPrimary,
                    ),
                    label: const Text(
                      'DẪN ĐƯỜNG XE TẢI',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: VDBusColors.primary,
                      foregroundColor: VDBusColors.onPrimary,
                      minimumSize: const Size(0, 44),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(4),
                      ),
                    ),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 16),

            // Stops Timeline Header
            const Row(
              children: [
                Icon(
                  Icons.route_outlined,
                  size: 18,
                  color: VDBusColors.primary,
                ),
                SizedBox(width: 6),
                Text(
                  'Lộ trình & Điểm dừng',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: VDBusColors.textPrimary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),

            // Stops List
            Expanded(
              child: ListView.separated(
                itemCount: _trip.stops.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final stop = _trip.stops[index];
                  final isPickup = stop.type == 'Pickup';
                  return Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: VDBusColors.surface,
                      border: Border.all(color: VDBusColors.borderSubtle),
                      borderRadius: BorderRadius.circular(VDBusRadius.sm),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: isPickup
                                ? VDBusColors.infoBg
                                : VDBusColors.successBg,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            isPickup ? 'LẤY HÀNG' : 'GIAO HÀNG',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: isPickup
                                  ? VDBusColors.infoText
                                  : VDBusColors.successText,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                stop.address,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: VDBusColors.textPrimary,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  const Icon(
                                    Icons.person_outline,
                                    size: 14,
                                    color: VDBusColors.textSecondary,
                                  ),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      stop.contactName,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: VDBusColors.textSecondary,
                                      ),
                                    ),
                                  ),
                                  const Icon(
                                    Icons.phone_outlined,
                                    size: 14,
                                    color: VDBusColors.primary,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    stop.contactPhone,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: VDBusColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),

            const SizedBox(height: 12),

            // High-Contrast Primary Touch Action (Height >= 48dp)
            ElevatedButton.icon(
              onPressed: _advanceTripStep,
              icon: const Icon(Icons.arrow_circle_right_outlined, size: 22),
              label: Text(_getActionButtonLabel(_trip.currentStep)),
              style: ElevatedButton.styleFrom(
                minimumSize: const Size.fromHeight(52),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // TAB 2: Buồng lái & Bản đồ thời gian thực
  Widget _buildCockpitAndMapTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(VDBusSpace.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Nut mo phong toc do realtime len Web Admin
          ElevatedButton.icon(
            onPressed: _toggleSimulation,
            icon: Icon(
              _isSimulating ? Icons.stop_circle_outlined : Icons.speed,
              color: VDBusColors.onPrimary,
            ),
            label: Text(
              _isSimulating
                  ? 'ĐANG MÔ PHỎNG ${_simulatedSpeedKmh.round()} km/h — NHẤN ĐỂ DỪNG'
                  : 'MÔ PHỎNG CHẠY XE (CẬP NHẬT TỐC ĐỘ REALTIME)',
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: _isSimulating ? VDBusColors.amberAction : VDBusColors.primary,
              foregroundColor: VDBusColors.onPrimary,
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(4),
              ),
            ),
          ),

          const SizedBox(height: 12),

          // Fullscreen Navigation CTA
          ElevatedButton.icon(
            onPressed: _openTruckNavigation,
            icon: const Icon(
              Icons.navigation_outlined,
              size: 20,
              color: VDBusColors.onPrimary,
            ),
            label: const Text(
              'MỞ DẪN ĐƯỜNG HEADING-UP TOÀN MÀN HÌNH',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: VDBusColors.amberAction,
              foregroundColor: VDBusColors.onPrimary,
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(4),
              ),
            ),
          ),

          const SizedBox(height: 12),

          // Live Map Card
          Builder(
            builder: (_) {
              final pickupStop = _findStopByType('PICK');
              final deliveryStop = _findStopByType('DELIV');
              final pickupPos =
                  (pickupStop?.latitude != null &&
                      pickupStop?.longitude != null)
                  ? LatLng(pickupStop!.latitude!, pickupStop.longitude!)
                  : const LatLng(16.0825, 108.1482);
              final deliveryPos =
                  (deliveryStop?.latitude != null &&
                      deliveryStop?.longitude != null)
                  ? LatLng(deliveryStop!.latitude!, deliveryStop.longitude!)
                  : const LatLng(16.0682, 108.2124);

              return DriverOsmMap(
                currentPosition: LatLng(_liveLat, _liveLng),
                pickupPosition: pickupPos,
                deliveryPosition: deliveryPos,
                licensePlate: _vehiclePlate,
                headingDegrees: _liveHeading,
                height: 260,
              );
            },
          ),

          const SizedBox(height: 16),

          // Speed & HOS HUD
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: VDBusColors.surface,
                    border: Border.all(color: VDBusColors.borderSubtle),
                    borderRadius: BorderRadius.circular(VDBusRadius.sm),
                  ),
                  child: Column(
                    children: [
                      const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.speed,
                            size: 14,
                            color: VDBusColors.primary,
                          ),
                          SizedBox(width: 4),
                          Text(
                            'TỐC ĐỘ GPS',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _liveSpeedKmh.round().toString(),
                        style: const TextStyle(
                          fontSize: 32,
                          fontWeight: FontWeight.bold,
                          color: VDBusColors.primary,
                        ),
                      ),
                      Text(
                        _liveSpeedKmh > 60
                            ? 'Vượt tốc độ cho phép'
                            : 'km/h (Hợp quy)',
                        style: TextStyle(
                          fontSize: 11,
                          color: _liveSpeedKmh > 60
                              ? VDBusColors.errorText
                              : VDBusColors.successText,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Đã đi ${_tripDistanceKm.toStringAsFixed(2)} km',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: VDBusColors.primary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: VDBusColors.surface,
                    border: Border.all(color: VDBusColors.borderSubtle),
                    borderRadius: BorderRadius.circular(VDBusRadius.sm),
                  ),
                  child: Column(
                    children: [
                      const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.timer_outlined,
                            size: 14,
                            color: VDBusColors.warningText,
                          ),
                          SizedBox(width: 4),
                          Text(
                            'GIỜ LÁI (NĐ 10/2020)',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '$_remainingDriveMinutes',
                        style: const TextStyle(
                          fontSize: 32,
                          fontWeight: FontWeight.bold,
                          color: VDBusColors.warningText,
                        ),
                      ),
                      Text(
                        'phút còn lại / 4h',
                        style: TextStyle(
                          fontSize: 11,
                          color: _remainingDriveMinutes < 30
                              ? VDBusColors.errorText
                              : VDBusColors.warningText,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Cold chain & TPMS
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: VDBusColors.surface,
              border: Border.all(color: VDBusColors.borderSubtle),
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                Column(
                  children: [
                    const Row(
                      children: [
                        Icon(
                          Icons.ac_unit,
                          size: 16,
                          color: VDBusColors.infoText,
                        ),
                        SizedBox(width: 4),
                        Text(
                          'NHIỆT ĐỘ THÙNG',
                          style: TextStyle(
                            fontSize: 11,
                            color: VDBusColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _cargoTempC == null
                          ? '—'
                          : '${_cargoTempC!.toStringAsFixed(1)}°C',
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.infoText,
                      ),
                    ),
                    const Text(
                      'Định mức -20°C đến -16°C',
                      style: TextStyle(
                        fontSize: 10,
                        color: VDBusColors.textMuted,
                      ),
                    ),
                  ],
                ),
                Container(
                  height: 40,
                  width: 1,
                  color: VDBusColors.borderSubtle,
                ),
                Column(
                  children: [
                    const Row(
                      children: [
                        Icon(
                          Icons.tire_repair,
                          size: 16,
                          color: VDBusColors.successText,
                        ),
                        SizedBox(width: 4),
                        Text(
                          'ÁP SUẤT LỐP (TPMS)',
                          style: TextStyle(
                            fontSize: 11,
                            color: VDBusColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      _tireSummary,
                      style: TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: _tireAlertCount > 0
                            ? VDBusColors.warningText
                            : VDBusColors.successText,
                      ),
                    ),
                    Text(
                      _tirePressureRange,
                      style: const TextStyle(
                        fontSize: 10,
                        color: VDBusColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 12),

          if (_detentions.isNotEmpty) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: VDBusColors.warningBg,
                border: Border.all(color: VDBusColors.warningText),
                borderRadius: BorderRadius.circular(VDBusRadius.sm),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.timer_off_outlined,
                    color: VDBusColors.warningText,
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Lệnh dừng xe: ${_detentions.length} bản ghi neo bãi (${_detentions.first['geofence']?['name'] ?? 'Kho/Bãi'} - ${_detentions.first['detentionMinutes'] ?? 0} phút)',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: VDBusColors.warningText,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],

          // Open Full Cockpit Button
          OutlinedButton.icon(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => CockpitScreen(
                    vehiclePlate: _vehiclePlate,
                    driverName: _driverName,
                    vehicleId: _vehicleId,
                    driverId: _driverId,
                  ),
                ),
              );
            },
            icon: const Icon(Icons.open_in_new, size: 18),
            label: const Text('MỞ TOÀN MÀN HÌNH BUỒNG LÁI & HOS'),
          ),
        ],
      ),
    );
  }

  // TAB 3: ePOD Ký nhận điện tử
  Widget _buildEpodTab() {
    return EpodScreen(
      trip: _trip,
      onCompleted: () {
        if (!mounted) return;
        setState(() {
          _trip = _trip.copyWith(currentStep: TripStep.completed);
          _currentIndex = 0;
        });
      },
    );
  }

  // TAB 4: Ví xe & Sổ sách chi phí
  Widget _buildWalletAndExpensesTab() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(VDBusSpace.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Vehicle Info Banner
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: VDBusColors.primarySubtle,
              border: Border.all(color: VDBusColors.primary),
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.folder_shared_outlined,
                  color: VDBusColors.primary,
                  size: 36,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Hồ sơ Phương tiện: $_vehiclePlate',
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          color: VDBusColors.primary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        _vehicleModel,
                        style: const TextStyle(
                          fontSize: 12,
                          color: VDBusColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 16),

          // Document Wallet Navigation
          ListTile(
            tileColor: VDBusColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              side: const BorderSide(color: VDBusColors.borderSubtle),
            ),
            leading: const Icon(
              Icons.badge_outlined,
              color: VDBusColors.primary,
              size: 24,
            ),
            title: const Text(
              'Ví giấy tờ pháp lý xe & tài xế',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'GPLX, Đăng kiểm, Phù hiệu, Bảo hiểm PTI',
              style: TextStyle(fontSize: 12),
            ),
            trailing: const Icon(Icons.arrow_forward_ios, size: 14),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => DocumentWalletScreen(
                    driverName: _driverName,
                    vehiclePlate: _vehiclePlate,
                  ),
                ),
              );
            },
          ),

          const SizedBox(height: 12),

          // Fuel Logging Navigation
          ListTile(
            tileColor: VDBusColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              side: const BorderSide(color: VDBusColors.borderSubtle),
            ),
            leading: const Icon(
              Icons.local_gas_station_outlined,
              color: VDBusColors.warningText,
              size: 24,
            ),
            title: const Text(
              'Nhật ký đổ dầu & Hóa đơn VAT',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'Ghi nhận số lít, đơn giá, hóa đơn xăng dầu dọc đường',
              style: TextStyle(fontSize: 12),
            ),
            trailing: const Icon(Icons.arrow_forward_ios, size: 14),
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute(
                  builder: (_) => FuelEntryScreen(
                    vehiclePlate: _vehiclePlate,
                    driverName: _driverName,
                    vehicleId: _vehicleId,
                    driverId: _driverId,
                  ),
                ),
              );
            },
          ),

          const SizedBox(height: 12),

          ListTile(
            tileColor: VDBusColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              side: const BorderSide(color: VDBusColors.borderSubtle),
            ),
            leading: const Icon(
              Icons.gavel_outlined,
              color: VDBusColors.infoText,
              size: 24,
            ),
            title: const Text(
              'Nhật ký hành trình & Quy định cấm tải',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'Lịch sử chuyến xe và khung giờ cấm đường bộ',
              style: TextStyle(fontSize: 12),
            ),
            trailing: const Icon(Icons.arrow_forward_ios, size: 14),
            onTap: _showTripHistoryAndRegulationsSheet,
          ),

          const SizedBox(height: 12),

          ListTile(
            tileColor: VDBusColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              side: const BorderSide(color: VDBusColors.borderSubtle),
            ),
            leading: const Icon(
              Icons.support_agent_outlined,
              color: VDBusColors.primary,
              size: 24,
            ),
            title: const Text(
              'Kênh Chat & Hỗ trợ Điều phối',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'Nhắn tin trực tiếp gắn theo chuyến với Điều phối viên',
              style: TextStyle(fontSize: 12),
            ),
            trailing: const Icon(Icons.arrow_forward_ios, size: 14),
            onTap: _showTripChatSheet,
          ),

          const SizedBox(height: 12),

          ListTile(
            tileColor: VDBusColors.surface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
              side: const BorderSide(color: VDBusColors.borderSubtle),
            ),
            leading: const Icon(
              Icons.auto_awesome_outlined,
              color: VDBusColors.primary,
              size: 24,
            ),
            title: const Text(
              'Trợ lý AI VDBus Copilot',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: const Text(
              'Hỏi đáp nhanh quy định, tuyến đường và giờ lái HOS',
              style: TextStyle(fontSize: 12),
            ),
            trailing: const Icon(Icons.arrow_forward_ios, size: 14),
            onTap: _showCopilotSheet,
          ),

          const SizedBox(height: 12),

          // Toll fee summary (du lieu live tu backend)
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: VDBusColors.surface,
              border: Border.all(color: VDBusColors.borderSubtle),
              borderRadius: BorderRadius.circular(VDBusRadius.sm),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(
                      Icons.toll_outlined,
                      size: 18,
                      color: VDBusColors.infoText,
                    ),
                    SizedBox(width: 6),
                    Text(
                      'Lịch sử phí đường bộ VETC / ePass',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (_tolls.isEmpty)
                  const Text(
                    'Chưa ghi nhận giao dịch phí đường bộ nào.',
                    style: TextStyle(
                      fontSize: 12,
                      color: VDBusColors.textSecondary,
                    ),
                  )
                else
                  ..._tolls
                      .take(5)
                      .map(
                        (t) => Padding(
                          padding: const EdgeInsets.only(bottom: 4),
                          child: Text(
                            '${t['stationName'] ?? 'Trạm BOT'}: '
                            '${_formatVnd(t['amountVnd'])} '
                            '(${_formatTollTime(t['passedAtUtc'])})',
                            style: const TextStyle(
                              fontSize: 12,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                        ),
                      ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Định dạng số tiền kiểu Việt Nam.
  Future<void> _showTripChatSheet() async {
    final msgCtrl = TextEditingController();
    var messages = await ApiService.getTripChat(_trip.id);
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          Future<void> send(String text) async {
            if (text.trim().isEmpty) return;
            await ApiService.sendTripChat(_trip.id, text, senderName: _driverName);
            msgCtrl.clear();
            final updated = await ApiService.getTripChat(_trip.id);
            setSheetState(() => messages = updated);
          }

          return Padding(
            padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.of(ctx).viewInsets.bottom + 16),
            child: SizedBox(
              height: 420,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Chat Điều phối · ${_trip.tripCode}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    children: [
                      ActionChip(label: const Text('Đang kẹt xe'), onPressed: () => send('Đang kẹt xe trên tuyến, dự kiến trễ 15p.')),
                      ActionChip(label: const Text('Đã tới kho'), onPressed: () => send('Xe đã tới kho và đang chờ xếp/dỡ hàng.')),
                      ActionChip(label: const Text('Cần hỗ trợ'), onPressed: () => send('Cần điều phối hỗ trợ liên hệ thủ kho.')),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Expanded(
                    child: messages.isEmpty
                        ? const Center(child: Text('Chưa có tin nhắn nào.', style: TextStyle(fontSize: 12, color: VDBusColors.textSecondary)))
                        : ListView.builder(
                            itemCount: messages.length,
                            itemBuilder: (_, i) {
                              final m = messages[i];
                              return ListTile(
                                dense: true,
                                title: Text('${m['senderName'] ?? m['senderRole'] ?? 'Hệ thống'}: ${m['message'] ?? ''}', style: const TextStyle(fontSize: 13)),
                              );
                            },
                          ),
                  ),
                  Row(
                    children: [
                      Expanded(child: TextField(controller: msgCtrl, decoration: const InputDecoration(hintText: 'Nhập tin nhắn gửi điều phối...'))),
                      IconButton(icon: const Icon(Icons.send), onPressed: () => send(msgCtrl.text)),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  String _formatVnd(dynamic value) {
    final amount = value is num ? value.toDouble() : 0.0;
    final formatted = amount
        .toStringAsFixed(0)
        .replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.');
    return '$formatted VNĐ';
  }

  /// Định dạng thời gian qua trạm BOT.
  String _formatTollTime(dynamic value) {
    if (value is! String) return '—';
    final dt = DateTime.tryParse(value);
    if (dt == null) return '—';
    final hh = dt.hour.toString().padLeft(2, '0');
    final mm = dt.minute.toString().padLeft(2, '0');
    final dd = dt.day.toString().padLeft(2, '0');
    final mm2 = dt.month.toString().padLeft(2, '0');
    return '$hh:$mm - $dd/$mm2/${dt.year}';
  }
}

class _SimWaypoint {
  final double lat;
  final double lng;
  const _SimWaypoint(this.lat, this.lng);
}

/// Trạng thái vị trí realtime dùng chung giữa màn hình tài xế và dẫn đường.
class NavLivePosition {
  final double lat;
  final double lng;
  final double speedKmh;
  final double headingDegrees;
  final double distanceKm;
  final bool simulated;

  const NavLivePosition(
    this.lat,
    this.lng,
    this.speedKmh,
    this.headingDegrees,
    this.distanceKm, {
    this.simulated = false,
  });
}
