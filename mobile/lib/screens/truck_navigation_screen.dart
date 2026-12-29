import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import '../core/sync/sync_queue.dart';
import '../core/theme/theme.dart';
import '../services/api_service.dart';
import '../services/location_service.dart';
import '../services/route_service.dart';
import 'driver_main_screen.dart' show NavLivePosition;

/// Một điểm dừng trên tuyến điều hướng (lấy hàng / giao hàng).
class NavWaypoint {
  final String id;
  final String title;
  final String address;
  final String contactName;
  final String contactPhone;
  final LatLng position;

  const NavWaypoint({
    this.id = '',
    required this.title,
    required this.address,
    required this.contactName,
    required this.contactPhone,
    required this.position,
  });
}

class TruckNavigationScreen extends StatefulWidget {
  final VoidCallback onFinishToEpod;
  final String? tripId;
  final String? orderId;
  final String? vehicleId;
  final LatLng? initialPosition;
  final ValueNotifier<NavLivePosition>? livePosition;
  final Future<void> Function(int legIndex, NavWaypoint? waypoint)?
  onStopArrived;
  final void Function(LatLng position, double speedKmh, double headingDegrees)?
  onLocationChanged;

  /// Các điểm dừng thật của chuyến (lấy hàng / giao hàng). Khi rỗng, màn hình
  /// dùng tuyến mô phỏng mặc định.
  final List<NavWaypoint> waypoints;

  const TruckNavigationScreen({
    super.key,
    required this.onFinishToEpod,
    this.tripId,
    this.orderId,
    this.vehicleId,
    this.initialPosition,
    this.livePosition,
    this.onStopArrived,
    this.onLocationChanged,
    this.waypoints = const [],
  });

  @override
  State<TruckNavigationScreen> createState() => _TruckNavigationScreenState();
}

class _TruckNavigationScreenState extends State<TruckNavigationScreen> {
  int _currentLeg = 1; // 1: Đến kho lấy (Dung Quất), 2: Đến kho giao (Vinamilk)
  double _vehicleSpeed = 48.0;
  final double _speedLimit = 60.0;
  double _distanceRemainingKm = 14.2;
  int _minutesRemaining = 18;
  double _headingDegrees = 45.0;
  bool _isNearDestination = false;
  bool _isFastForwarding = false;
  Timer? _simTimer;
  int _gpsSyncTicks = 0;
  bool _hasRealGps = false;
  StreamSubscription<Position>? _gpsSubscription;

  int get _totalLegs =>
      widget.waypoints.isNotEmpty ? widget.waypoints.length : 2;

  // Tọa độ các điểm trên tuyến
  LatLng _vehiclePosition = const LatLng(15.3500, 108.7800); // Gần Dung Quất
  final LatLng _stage1Target = const LatLng(
    15.4050,
    108.7950,
  ); // Kho Hòa Phát Dung Quất
  final LatLng _stage2Target = const LatLng(
    16.0350,
    108.2200,
  ); // Kho Vinamilk Đà Nẵng

  final MapController _mapController = MapController();

  /// Lịch sử điểm xe đã đi (vẽ lại phần đường đã đi trên bản đồ).
  final List<LatLng> _travelledPoints = [];
  double _distanceTravelledKm = 0;
  double _lastTravelledLat = 0;
  double _lastTravelledLng = 0;

  /// Tuyến đường thật theo mạng lưới giao thông (OSRM), fallback đường thẳng
  /// khi offline. Refresh khi xe rời khỏi điểm đầu của tuyến > 200m.
  RouteResult? _route;
  LatLng? _routeFrom;
  LatLng? _routeTo;
  bool _routeLoading = false;

  /// Đường đi dẫn đường (từ vị trí hiện tại tới đích chặng hiện tại).
  List<LatLng> get _routePoints =>
      _route?.points ?? [_vehiclePosition, _currentTarget];

  /// Gọi routing engine. Không chặn UI; kết quả được cache theo chặng.
  Future<void> _loadRoute({bool force = false}) async {
    if (_routeLoading && !force) return;
    final target = _currentTarget;
    final from = _vehiclePosition;
    final sameTarget = _routeTo != null &&
        const Distance().as(LengthUnit.Meter, _routeTo!, target) < 30;
    final fromStillValid = _routeFrom != null &&
        const Distance().as(LengthUnit.Meter, _routeFrom!, from) < 200;
    if (!force && _route != null && sameTarget && fromStillValid) return;

    _routeLoading = true;
    final result = await RouteService().getRoute(from, target, forceRefresh: force);
    if (!mounted) return;
    setState(() {
      _route = result;
      _routeFrom = from;
      _routeTo = target;
      _routeLoading = false;
      if (result.durationMinutes != null) {
        _minutesRemaining = result.durationMinutes!.ceil();
      }
    });
  }

  /// Góc xoay bản đồ: heading GPS thật (0 = Bắc, map xoay nguoc chieu kim dong ho).
  double get _mapRotation => (360 - _headingDegrees) % 360;

  /// Khoảng cách tới đích tính bằng công thức Haversine (km).
  double get _distanceToTargetKm {
    const earthRadiusKm = 6371.0;
    final s = _vehiclePosition;
    final t = _currentTarget;
    final dLat = (t.latitude - s.latitude) * math.pi / 180;
    final dLng = (t.longitude - s.longitude) * math.pi / 180;
    final lat1 = s.latitude * math.pi / 180;
    final lat2 = t.latitude * math.pi / 180;
    final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
        math.cos(lat1) * math.cos(lat2) * math.sin(dLng / 2) * math.sin(dLng / 2);
    return earthRadiusKm * 2 * math.asin(math.sqrt(a));
  }

  /// Hướng rẽ tại đích (so sánh heading hiện tại với hướng tới đích).
  IconData get _turnIcon {
    final target = _currentTarget;
    final bearing = (math.atan2(
      target.longitude - _vehiclePosition.longitude,
      target.latitude - _vehiclePosition.latitude,
    ) * 180 / math.pi + 360) % 360;
    var diff = (bearing - _headingDegrees + 540) % 360 - 180;
    if (diff.abs() < 25) return Icons.straight;
    if (diff > 0) return diff > 110 ? Icons.turn_sharp_right : Icons.turn_right;
    return diff < -110 ? Icons.turn_sharp_left : Icons.turn_left;
  }

  /// Cập nhật camera follow: giữ xe ở giữa, xoay theo hướng đi.
  void _followVehicle() {
    if (!mounted) return;
    // flutter_map phien ban hien tai: move + rotate tu MapController.
    _mapController.move(_vehiclePosition, 16.5);
    _mapController.rotate(_mapRotation);
  }

  /// Điểm đích của chặng hiện tại (ưu tiên dữ liệu thật).
  LatLng get _currentTarget {
    final waypoints = widget.waypoints;
    if (waypoints.isEmpty) {
      return _currentLeg == 1 ? _stage1Target : _stage2Target;
    }
    final index = (_currentLeg - 1).clamp(0, waypoints.length - 1);
    return waypoints[index].position;
  }

  /// Tên kho / địa chỉ của chặng hiện tại (ưu tiên dữ liệu thật).
  NavWaypoint? get _currentWaypoint {
    final waypoints = widget.waypoints;
    if (waypoints.isEmpty) return null;
    final index = (_currentLeg - 1).clamp(0, waypoints.length - 1);
    return waypoints[index];
  }

  @override
  void initState() {
    super.initState();
    if (widget.livePosition != null) {
      final live = widget.livePosition!.value;
      _vehiclePosition = LatLng(live.lat, live.lng);
      _vehicleSpeed = live.speedKmh;
      _headingDegrees = live.headingDegrees;
      _distanceTravelledKm = live.distanceKm;
      _hasRealGps = true; // Dùng nguồn vị trí chung (GPS hoặc mô phỏng)
      _lastTravelledLat = live.lat;
      _lastTravelledLng = live.lng;
      _travelledPoints.add(_vehiclePosition);
      widget.livePosition!.addListener(_onSharedLivePosition);
    } else if (widget.initialPosition != null) {
      _vehiclePosition = widget.initialPosition!;
    }
    unawaited(_initRealGps());
    _startSimulation();
    unawaited(_loadRoute(force: true));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_pushLiveGpsUpdate());
    });
  }

  /// Dong bo voi vi tri/toc do realtime cua man hinh chinh (GPS hoac Mo phong).
  void _onSharedLivePosition() {
    if (!mounted || widget.livePosition == null) return;
    final live = widget.livePosition!.value;
    setState(() {
      _vehiclePosition = LatLng(live.lat, live.lng);
      _vehicleSpeed = live.speedKmh;
      if (live.headingDegrees.isFinite) _headingDegrees = live.headingDegrees;
      _distanceTravelledKm = live.distanceKm;
      _hasRealGps = true;
      _appendTravelledPoint(live.lat, live.lng);
      _updateDistanceAndEta();
    });
    _followVehicle();
    unawaited(_loadRoute());
  }

  void _appendTravelledPoint(double lat, double lng) {
    if (_travelledPoints.isNotEmpty) {
      final last = _travelledPoints.last;
      if (const Distance().as(LengthUnit.Meter, last, LatLng(lat, lng)) < 15) {
        return;
      }
    }
    _travelledPoints.add(LatLng(lat, lng));
    if (_travelledPoints.length > 500) _travelledPoints.removeAt(0);
  }

  void _updateDistanceAndEta() {
    final km = _route?.isRealRoad == true
        ? _route!.distanceKm
        : _distanceToTargetKm;
    _distanceRemainingKm = km;
    _minutesRemaining =
        math.max(1, (km / math.max(8.0, _vehicleSpeed) * 60).ceil());
    _isNearDestination = km <= 0.15;
  }

  Future<void> _initRealGps() async {
    if (widget.livePosition != null) return;
    final location = LocationService();
    await location.startListening();
    _gpsSubscription ??= location.positionStream.listen(_applyRealPosition);
    final current =
        location.lastPosition ?? await location.getCurrentPosition();
    if (current != null && mounted) _applyRealPosition(current);
  }

  void _applyRealPosition(Position position) {
    if (!mounted || widget.livePosition != null) return;
    final distanceM = const Distance().as(
      LengthUnit.Kilometer,
      LatLng(_lastTravelledLat, _lastTravelledLng),
      LatLng(position.latitude, position.longitude),
    );
    setState(() {
      _vehiclePosition = LatLng(position.latitude, position.longitude);
      if (position.heading.isFinite) _headingDegrees = position.heading;
      if (position.speed.isFinite) {
        _vehicleSpeed = (position.speed * 3.6).clamp(0.0, 200.0);
      }
      _hasRealGps = true;
      if (_lastTravelledLat != 0 && distanceM > 0 && distanceM <= 10) {
        _distanceTravelledKm += distanceM;
      }
      _lastTravelledLat = position.latitude;
      _lastTravelledLng = position.longitude;
      _appendTravelledPoint(position.latitude, position.longitude);
      _updateDistanceAndEta();
    });
    _followVehicle();
    unawaited(_loadRoute());
  }

  @override
  void dispose() {
    widget.livePosition?.removeListener(_onSharedLivePosition);
    _simTimer?.cancel();
    _gpsSubscription?.cancel();
    super.dispose();
  }

  /// Đồng bộ định kỳ với nguồn vị trí chung để cập nhật route/cập nhật telemetry.
  void _startSimulation() {
    _simTimer = Timer.periodic(const Duration(seconds: 3), (timer) {
      if (!mounted) return timer.cancel();
      if (widget.livePosition != null) {
        _onSharedLivePosition();
        if (_gpsSyncTicks++ % 2 == 0) unawaited(_pushLiveGpsUpdate());
      } else {
        // Không có notifier: dùng GPS/route thực, không tự di chuyển giả.
        _updateDistanceAndEta();
      }
    });
  }

  Future<void> _pushLiveGpsUpdate() async {
    widget.onLocationChanged?.call(
      _vehiclePosition,
      _vehicleSpeed,
      _headingDegrees,
    );

    final vehicleId =
        widget.vehicleId ?? await ApiService.ensureVehicleId();
    if (vehicleId == null || vehicleId.isEmpty || !mounted) return;

    await ApiService.ingestTelemetry({
      'vehicleId': vehicleId,
      'latitude': _vehiclePosition.latitude,
      'longitude': _vehiclePosition.longitude,
      'speedKmh': _vehicleSpeed.round(),
      'headingDegrees': _headingDegrees.round(),
      'tripDistanceKm': double.parse(_distanceTravelledKm.toStringAsFixed(4)),
      'recordedAtUtc': DateTime.now().toUtc().toIso8601String(),
      'isSimulated': widget.livePosition?.value.simulated ?? !_hasRealGps,
    }, bypassThrottle: true);
  }

  Future<void> _confirmArrival() async {
    unawaited(_pushLiveGpsUpdate());
    final waypoint = _currentWaypoint;
    if (waypoint != null && waypoint.id.isNotEmpty) {
      final res = await ApiService.arrivedAtStop(waypoint.id);
      if (!res.isSuccess && res.statusCode == null) {
        await SyncQueueService().enqueue(
          actionType: SyncAction.arrivedAtStop,
          payload: {
            'stopId': waypoint.id,
            'arrivalUtc': DateTime.now().toUtc().toIso8601String(),
          },
        );
      }
    }
    await widget.onStopArrived?.call(_currentLeg, waypoint);
    if (!mounted) return;

    if (_currentLeg < _totalLegs) {
      // Chuyển sang chặng dừng kế tiếp
      setState(() {
        _currentLeg++;
        _distanceRemainingKm = 22.6;
        _minutesRemaining = 32;
        _isNearDestination = false;
        _route = null;
        _routeFrom = null;
        _routeTo = null;
        if (widget.waypoints.isEmpty) {
          _vehiclePosition = const LatLng(15.8500, 108.3500);
          _headingDegrees = 330.0;
        }
      });
      unawaited(_loadRoute(force: true));

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Đã xác nhận đến Điểm dừng 1! Tự động chuyển lộ trình sang Điểm dừng kế tiếp.',
          ),
          backgroundColor: VDBusColors.primary,
          duration: Duration(seconds: 3),
        ),
      );
    } else {
      // Đã đến điểm cuối cùng -> Chuyển sang màn hình ký nhận ePOD
      _simTimer?.cancel();
      Navigator.of(context).pop();
      widget.onFinishToEpod();
    }
  }

  void _toggleFastForward() {
    setState(() {
      _isFastForwarding = !_isFastForwarding;
      _vehicleSpeed = _isFastForwarding ? 68.0 : 48.0;
    });
  }

  void _showIncidentDialog() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'Báo cáo Sự cố Vận hành',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.warning, color: VDBusColors.error),
              title: const Text('Kẹt xe nghiêm trọng / Kẹt hầm'),
              subtitle: const Text('Gửi loại sự cố Delay kèm GPS tới Điều độ'),
              onTap: () {
                Navigator.pop(ctx);
                _openIncidentSubmitSheet(
                  incidentType: 'Delay',
                  defaultDescription:
                      'Kẹt xe nghiêm trọng / kẹt hầm trên lộ trình',
                  successBanner:
                      'Đã gửi báo cáo kẹt xe / chậm trễ tới Bàn điều độ TMS.',
                );
              },
            ),
            ListTile(
              leading: const Icon(Icons.build, color: VDBusColors.warning),
              title: const Text('Nổ lốp / Hỏng xe đột xuất'),
              subtitle: const Text('Gửi yêu cầu cứu hộ lưu động (Accident)'),
              onTap: () {
                Navigator.pop(ctx);
                _openIncidentSubmitSheet(
                  incidentType: 'Accident',
                  defaultDescription:
                      'Xe gặp sự cố nổ lốp / hư hỏng kỹ thuật đột xuất',
                  successBanner: 'Đã gửi yêu cầu Đội cứu hộ lưu động VDBus.',
                );
              },
            ),
            ListTile(
              leading: const Icon(Icons.ac_unit, color: VDBusColors.info),
              title: const Text('Sự cố mất nguồn máy lạnh thùng xe'),
              subtitle: const Text(
                'Cảnh báo sự cố chuỗi lạnh khẩn cấp (Other)',
              ),
              onTap: () {
                Navigator.pop(ctx);
                _openIncidentSubmitSheet(
                  incidentType: 'Other',
                  defaultDescription:
                      'Mất nguồn máy lạnh thùng xe — cảnh báo chuỗi lạnh',
                  successBanner:
                      'Đã kích hoạt cảnh báo Chuỗi lạnh khẩn cấp tới TMS.',
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openIncidentSubmitSheet({
    required String incidentType,
    required String defaultDescription,
    required String successBanner,
  }) async {
    final descController = TextEditingController(text: defaultDescription);
    // Khong tao URL bang chung gia; chi gui neu nguoi dung nhap URL that.
    final photoController = TextEditingController();
    bool submitting = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => StatefulBuilder(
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
                Text(
                  'Chi tiết báo cáo sự cố ($incidentType)',
                  style: const TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: VDBusColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'GPS hiện tại: ${_vehiclePosition.latitude.toStringAsFixed(4)}, ${_vehiclePosition.longitude.toStringAsFixed(4)}',
                  style: const TextStyle(
                    fontSize: 12,
                    color: VDBusColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: descController,
                  maxLines: 2,
                  decoration: const InputDecoration(
                    labelText: 'Mô tả sự cố',
                    border: OutlineInputBorder(),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: photoController,
                  decoration: const InputDecoration(
                    labelText: 'Đường dẫn ảnh hiện trường (PhotoUrls)',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.photo_camera_outlined),
                  ),
                ),
                const SizedBox(height: 14),
                ElevatedButton.icon(
                  onPressed: submitting
                      ? null
                      : () async {
                          final messenger = ScaffoldMessenger.of(this.context);
                          setModalState(() => submitting = true);
                          final driverId = await ApiService.getDriverId() ?? '';
                          final payload = <String, dynamic>{
                            if (widget.tripId != null &&
                                widget.tripId!.isNotEmpty)
                              'tripId': widget.tripId,
                            if (widget.orderId != null &&
                                widget.orderId!.isNotEmpty)
                              'orderId': widget.orderId,
                            'type': incidentType,
                            'description': descController.text.trim(),
                            'occurredAtUtc': DateTime.now()
                                .toUtc()
                                .toIso8601String(),
                            'latitude': _vehiclePosition.latitude,
                            'longitude': _vehiclePosition.longitude,
                            'photoUrls': photoController.text.trim(),
                            'reportedByUserId': driverId,
                            'notes': 'Gửi từ màn hình dẫn đường tài xế',
                          };

                          final res = await ApiService.reportIncident(payload);
                          if (!sheetCtx.mounted) return;
                          Navigator.pop(sheetCtx);

                          if (res.isSuccess) {
                            messenger.showSnackBar(
                              SnackBar(
                                content: Text(successBanner),
                                backgroundColor: VDBusColors.primary,
                              ),
                            );
                          } else if (res.statusCode == null) {
                            await SyncQueueService().enqueue(
                              actionType: SyncAction.reportIncident,
                              payload: payload,
                            );
                            messenger.showSnackBar(
                              const SnackBar(
                                content: Text(
                                  'Mất mạng — đã lưu báo cáo sự cố vào hàng đợi đồng bộ offline.',
                                ),
                                backgroundColor: VDBusColors.amberAction,
                              ),
                            );
                          } else {
                            messenger.showSnackBar(
                              SnackBar(
                                content: Text(
                                  res.error ?? 'Gửi báo cáo sự cố thất bại.',
                                ),
                                backgroundColor: VDBusColors.errorText,
                              ),
                            );
                          }
                        },
                  icon: submitting
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: VDBusColors.onPrimary,
                          ),
                        )
                      : const Icon(Icons.send),
                  label: const Text('GỬI BÁO CÁO SỰ CỐ'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isSpeeding = _vehicleSpeed > _speedLimit;
    final currentTarget = _currentTarget;
    final waypoint = _currentWaypoint;
    final stopTitle =
        waypoint?.title ??
        (_currentLeg == 1 ? 'ĐIỂM 1: LẤY HÀNG' : 'ĐIỂM 2: GIAO HÀNG');
    final warehouseName =
        waypoint?.title ??
        (_currentLeg == 1
            ? 'Kho Thép Hòa Phát Dung Quất'
            : 'Kho Vinamilk Hòa Cường Đà Nẵng');
    final warehouseAddress =
        waypoint?.address ??
        (_currentLeg == 1
            ? 'KKT Dung Quất, Bình Sơn, Quảng Ngãi'
            : 'Số 478 Điện Biên Phủ, Thanh Khê, Đà Nẵng');
    final contactName =
        waypoint?.contactName ??
        (_currentLeg == 1
            ? 'Thủ kho Nguyễn Văn Hùng'
            : 'Thủ kho Trần Đình Long');
    final contactPhone =
        waypoint?.contactPhone ??
        (_currentLeg == 1 ? '0905.123.456' : '0905.333.444');

    return Scaffold(
      backgroundColor: VDBusColors.overlay,
      body: Stack(
        children: [
          // 1. Bản đồ dẫn đường Fullscreen xoay góc heading-up
          FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _vehiclePosition,
              initialZoom: 16.5,
              initialRotation: _mapRotation,
              minZoom: 13,
              maxZoom: 19,
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.pinchZoom | InteractiveFlag.doubleTapZoom,
              ),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://mt{s}.google.com/vt/lyrs=m&hl=vi&gl=VN&x={x}&y={y}&z={z}',
                subdomains: const ['0', '1', '2', '3'],
                fallbackUrl: 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
                maxNativeZoom: 20,
                userAgentPackageName: 'vn.vdbus.driver',
              ),
              PolylineLayer(
                polylines: [
                  // Đường xe đã đi (lịch sử thực tế)
                  if (_travelledPoints.length > 1)
                    Polyline(
                      points: _travelledPoints,
                      color: VDBusColors.textMuted.withValues(alpha: 0.85),
                      strokeWidth: 7.0,
                    ),
                  // Viền đậm để route nổi bật trên nền bản đồ
                  Polyline(
                    points: _routePoints,
                    color: VDBusColors.primary.withValues(alpha: 0.35),
                    strokeWidth: 12.0,
                  ),
                  // Đường đi còn lại - màu xanh dẫn đường
                  Polyline(
                    points: _routePoints,
                    color: VDBusColors.primary,
                    strokeWidth: 7.0,
                  ),
                ],
              ),
              // Mũi tên chỉ hướng dọc tuyến (chevrons) như Google Maps/Grab
              MarkerLayer(
                markers: List.generate(math.min(8, _routePoints.length), (i) {
                  final p = _routePoints[i];
                  return Marker(
                    point: p,
                    width: 26,
                    height: 26,
                    child: Transform.rotate(
                      angle: _mapRotation * math.pi / 180,
                      child: const Icon(
                        Icons.arrow_upward,
                        color: VDBusColors.amberAction,
                        size: 22,
                      ),
                    ),
                  );
                }),
              ),
              MarkerLayer(
                markers: [
                  // Ghim đích
                  Marker(
                    point: currentTarget,
                    width: 70,
                    height: 70,
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: VDBusColors.primary,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            _currentLeg == 1 ? 'KHO LẤY' : 'KHO GIAO',
                            style: const TextStyle(
                              color: VDBusColors.onPrimary,
                              fontSize: 9,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        const Icon(
                          Icons.location_on,
                          color: VDBusColors.primary,
                          size: 32,
                        ),
                      ],
                    ),
                  ),

                  // Biểu tượng xe tải bám góc xoay
                  Marker(
                    point: _vehiclePosition,
                    width: 60,
                    height: 60,
                    child: Transform.rotate(
                      angle: _headingDegrees * (3.14159 / 180),
                      child: Container(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: VDBusColors.primary,
                          border: Border.all(
                            color: VDBusColors.onPrimary,
                            width: 3,
                          ),
                          boxShadow: const [
                            BoxShadow(
                              color: VDBusColors.shadowMd,
                              blurRadius: 8,
                              offset: Offset(0, 3),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.navigation,
                          color: VDBusColors.onPrimary,
                          size: 30,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),

          // 2. Badge nguon duong: duong thuc / fallback + nut bam xe
          Positioned(
            left: 12,
            top: MediaQuery.of(context).padding.top + 190,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: VDBusColors.surface.withValues(alpha: 0.9),
                borderRadius: BorderRadius.circular(6),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    _route?.isRealRoad == true ? Icons.map : Icons.timeline,
                    size: 14,
                    color: _route?.isRealRoad == true
                        ? VDBusColors.primary
                        : VDBusColors.textSecondary,
                  ),
                  const SizedBox(width: 5),
                  Text(
                    _route?.isRealRoad == true
                        ? 'ĐƯỜNG THẬT · OSM'
                        : 'TUYẾN DỰ PHÒNG',
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: VDBusColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          ),

          // 3. Banner Turn-by-Turn phía trên (Chỉ dẫn ngã rẽ lớn)
          Positioned(
            top: MediaQuery.of(context).padding.top + 8,
            left: 12,
            right: 12,
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: VDBusColors.primary,
                    borderRadius: BorderRadius.circular(8),
                    boxShadow: const [
                      BoxShadow(
                        color: VDBusColors.shadowMd,
                        blurRadius: 10,
                        offset: Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: VDBusColors.onPrimary.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Icon(
                          _turnIcon,
                          color: VDBusColors.onPrimary,
                          size: 36,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _distanceRemainingKm > 1.0
                                  ? '${_distanceRemainingKm.toStringAsFixed(1)} km'
                                  : '${(_distanceRemainingKm * 1000).round()} m',
                              style: const TextStyle(
                                color: VDBusColors.onPrimary,
                                fontSize: 20,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            Text(
                              _currentLeg == 1
                                  ? 'Tiến vào Cổng số 2 - Cụm Cảng Dung Quất'
                                  : 'Tiến vào Đường Điện Biên Phủ (Hướng Cầu Sông Hàn)',
                              style: const TextStyle(
                                color: VDBusColors.onPrimary70,
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      ),
                      // Biển báo giới hạn tốc độ (Speed Limit Badge)
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: VDBusColors.onPrimary,
                          border: Border.all(
                            color: isSpeeding
                                ? VDBusColors.error
                                : VDBusColors.error,
                            width: 3.5,
                          ),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          '${_speedLimit.toInt()}',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                            color: isSpeeding
                                ? VDBusColors.error
                                : VDBusColors.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 6),

                // Cảnh báo ngữ cảnh xe tải thực tế
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: VDBusColors.warningBg,
                    border: Border.all(color: VDBusColors.warningBorder),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.info,
                        size: 16,
                        color: VDBusColors.warningText,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _currentLeg == 1
                              ? 'Trạm BOT Điện Bàn phía trước (Phí: 76.000 đ qua ePass)'
                              : 'Lưu ý: Giờ cấm tải nội đô Đà Nẵng từ 16:30 - 19:00 (Xe > 2.5T)',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: VDBusColors.warningText,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // 3. Nút hành động phụ (Thoát, Báo sự cố, Tua nhanh)
          Positioned(
            right: 12,
            top: MediaQuery.of(context).padding.top + 130,
            child: Column(
              children: [
                // Nút Thoát
                FloatingActionButton.small(
                  heroTag: 'nav_exit',
                  backgroundColor: VDBusColors.surface,
                  foregroundColor: VDBusColors.textPrimary,
                  onPressed: () => Navigator.of(context).pop(),
                  tooltip: 'Thoát dẫn đường',
                  child: const Icon(Icons.close),
                ),
                const SizedBox(height: 8),

                // Nút Báo sự cố
                FloatingActionButton.small(
                  heroTag: 'nav_incident',
                  backgroundColor: VDBusColors.surface,
                  foregroundColor: VDBusColors.error,
                  onPressed: _showIncidentDialog,
                  tooltip: 'Báo sự cố',
                  child: const Icon(Icons.warning_amber),
                ),
                const SizedBox(height: 8),

                // Nút Tua nhanh (Mô phỏng xe chạy nhanh)
                FloatingActionButton.small(
                  heroTag: 'nav_fast_forward',
                  backgroundColor: _isFastForwarding
                      ? VDBusColors.amberAction
                      : VDBusColors.surface,
                  foregroundColor: _isFastForwarding
                      ? VDBusColors.onPrimary
                      : VDBusColors.textPrimary,
                  onPressed: _toggleFastForward,
                  tooltip: 'Tua nhanh lộ trình',
                  child: const Icon(Icons.fast_forward),
                ),
                const SizedBox(height: 8),

                // Nút bám theo xe (recenter) như Google Maps
                FloatingActionButton.small(
                  heroTag: 'nav_recenter',
                  backgroundColor: VDBusColors.primary,
                  foregroundColor: VDBusColors.onPrimary,
                  onPressed: () => _followVehicle(),
                  tooltip: 'Bám theo xe',
                  child: const Icon(Icons.my_location),
                ),
              ],
            ),
          ),

          // 4. Bottom Sheet thông tin điểm đến & Nút xác nhận Geofence
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              padding: EdgeInsets.fromLTRB(
                16,
                16,
                16,
                MediaQuery.of(context).padding.bottom + 12,
              ),
              decoration: const BoxDecoration(
                color: VDBusColors.surface,
                borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
                boxShadow: [
                  BoxShadow(
                    color: VDBusColors.shadowMd,
                    blurRadius: 15,
                    offset: Offset(0, -4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: _currentLeg == 1
                              ? VDBusColors.primarySubtle
                              : VDBusColors.amberAction.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          stopTitle,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: _currentLeg == 1
                                ? VDBusColors.primary
                                : VDBusColors.amberAction,
                          ),
                        ),
                      ),
                      Row(
                        children: [
                          Text(
                            'Đã đi ${_distanceTravelledKm.toStringAsFixed(2)} km',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'Còn ${_distanceRemainingKm.toStringAsFixed(1)} km',
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: VDBusColors.primary,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '($_minutesRemaining phút)',
                            style: const TextStyle(
                              fontSize: 13,
                              color: VDBusColors.textSecondary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    warehouseName,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  Text(
                    warehouseAddress,
                    style: const TextStyle(
                      fontSize: 12,
                      color: VDBusColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Nút gọi nhanh thủ kho & Nút xác nhận đến kho
                  Row(
                    children: [
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 48),
                          side: const BorderSide(
                            color: VDBusColors.borderDefault,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                        onPressed: () {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                'Đang gọi thủ kho: $contactName ($contactPhone)...',
                              ),
                            ),
                          );
                        },
                        icon: const Icon(
                          Icons.phone,
                          size: 16,
                          color: VDBusColors.primary,
                        ),
                        label: const Text(
                          'GỌI THỦ KHO',
                          style: TextStyle(
                            color: VDBusColors.primary,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(
                            minimumSize: const Size(0, 48),
                            backgroundColor: _isNearDestination
                                ? VDBusColors.amberAction
                                : VDBusColors.borderDefault,
                            foregroundColor: VDBusColors.onPrimary,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(4),
                            ),
                            elevation: _isNearDestination ? 2 : 0,
                          ),
                          onPressed: _isNearDestination
                              ? _confirmArrival
                              : null,
                          child: Text(
                            _isNearDestination
                                ? (_currentLeg == 1
                                      ? 'XÁC NHẬN ĐẾN KHO 1'
                                      : 'XÁC NHẬN ĐẾN GIAO')
                                : 'ĐANG TIẾN VÀO GEOFENCE (${_distanceRemainingKm.toStringAsFixed(1)} km)',
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                              color: _isNearDestination
                                  ? VDBusColors.onPrimary
                                  : VDBusColors.textSecondary,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
