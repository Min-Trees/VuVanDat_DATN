import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme/theme.dart';
import '../core/sync/sync_queue.dart';
import 'package:geolocator/geolocator.dart';

import '../services/api_service.dart';
import '../services/location_service.dart';
import 'document_wallet_screen.dart';
import 'fuel_entry_screen.dart';

class GpsFilter {
  static const double minMovingSpeedKmh = 3.0;

  static double filterSpeed(double rawSpeedKmh) {
    if (rawSpeedKmh < minMovingSpeedKmh) {
      return 0.0;
    }
    return rawSpeedKmh;
  }

  static bool isStationary(double speedKmh) {
    return filterSpeed(speedKmh) == 0.0;
  }
}

class CockpitScreen extends StatefulWidget {
  final String vehiclePlate;
  final String driverName;

  /// Id phương tiện (GUID) để gửi telemetry lên backend.
  final String? vehicleId;

  /// Id tài xế (GUID) để gửi telemetry lên backend.
  final String? driverId;

  const CockpitScreen({
    super.key,
    this.vehiclePlate = '43C-189.24',
    this.driverName = 'Nguyễn Văn Tuấn',
    this.vehicleId,
    this.driverId,
  });

  @override
  State<CockpitScreen> createState() => _CockpitScreenState();
}

class _CockpitScreenState extends State<CockpitScreen> {
  double _rawSpeedKmh = 64.5;
  int _continuousDrivingMinutes = 185;
  final int _maxContinuousMinutes = 240;
  final double _coldChainTemp = -18.4;
  final double _coldChainTargetMin = -20.0;
  final double _coldChainTargetMax = -16.0;
  final bool _isReeferRunning = true;
  bool _isResting = false;
  int _restMinutesElapsed = 0;
  Timer? _ticker;
  Timer? _telemetryTicker;

  /// Vị trí hiện tại: GPS thật nếu có quyền, ngược lại fallback mô phỏng Đà Nẵng.
  double _currentLat = 16.0745;
  double _currentLng = 108.163;
  double _headingDegrees = 145.0;
  bool _hasRealGps = false;
  StreamSubscription<Position>? _gpsSubscription;

  /// Thời điểm gửi telemetry thành công gần nhất.
  DateTime? _lastTelemetryAtUtc;

  /// Bật/tắt việc đẩy telemetry định kỳ lên backend.
  bool _telemetryEnabled = true;

  /// Cảnh báo lệnh dừng xe / neo bãi vượt giờ miễn phí từ backend.
  List<Map<String, dynamic>> _detentions = const [];
  double _sosHoldProgress = 0.0;
  Timer? _sosHoldTimer;
  String _selectedSosType = 'Hỏng xe / Sự cố kỹ thuật';
  String? _latestSosStatusLabel;

  @override
  void initState() {
    super.initState();
    _loadDetentions();
    _loadSosStatus();
    unawaited(_initRealGps());
    _ticker = Timer.periodic(const Duration(seconds: 4), (timer) {
      if (!mounted) return;
      setState(() {
        if (_isResting) {
          _restMinutesElapsed += 1;
          if (_restMinutesElapsed >= 15) {
            _continuousDrivingMinutes = 0;
            _isResting = false;
            _rawSpeedKmh = 45.0;
          }
        } else if (!_hasRealGps) {
          // Chỉ mô phỏng di chuyển khi chưa có GPS thật.
          if (_rawSpeedKmh > 0) {
            _rawSpeedKmh = (_rawSpeedKmh + (DateTime.now().second % 3 - 1))
                .clamp(0.0, 85.0);
            _currentLat += 0.00045;
            _currentLng += 0.00035;
          }
        }
      });
    });

    // Đẩy telemetry vị trí lên backend định kỳ (mỗi 5 giây khi đang vận hành).
    _telemetryTicker = Timer.periodic(const Duration(seconds: 5), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      _pushTelemetry();
    });
  }

  Future<void> _initRealGps() async {
    final location = LocationService();
    await location.startListening();
    _gpsSubscription ??= location.positionStream.listen(_applyRealPosition);
    final current =
        location.lastPosition ?? await location.getCurrentPosition();
    if (current != null && mounted) _applyRealPosition(current);
  }

  void _applyRealPosition(Position position) {
    if (!mounted) return;
    final speedKmh = position.speed.isFinite && position.speed > 0
        ? position.speed * 3.6
        : 0.0;
    setState(() {
      _currentLat = position.latitude;
      _currentLng = position.longitude;
      if (position.heading.isFinite) _headingDegrees = position.heading;
      _rawSpeedKmh = speedKmh;
      _hasRealGps = true;
    });
  }

  /// Gửi vị trí lên `POST /api/v1/telematics/ingest` (GPS thật: isSimulated=false).
  Future<void> _pushTelemetry() async {
    if (!_telemetryEnabled) return;

    final vehicleId = widget.vehicleId ?? await ApiService.getVehicleId();
    if (vehicleId == null || vehicleId.isEmpty) return;

    final filteredSpeed = GpsFilter.filterSpeed(_rawSpeedKmh);
    final payload = {
      'vehicleId': vehicleId,
      'latitude': _currentLat,
      'longitude': _currentLng,
      'speedKmh': filteredSpeed.round(),
      'headingDegrees': _headingDegrees.round(),
      'recordedAtUtc': DateTime.now().toUtc().toIso8601String(),
      'isSimulated': !_hasRealGps,
    };

    final result = await ApiService.ingestTelemetry(payload);
    if (!mounted) return;

    if (result.isSuccess) {
      setState(() {
        _lastTelemetryAtUtc = DateTime.now().toUtc();
      });
    } else if (result.statusCode == null) {
      // Mất mạng -> đưa vào hàng đợi để gửi bù sau.
      await SyncQueueService().enqueue(
        actionType: SyncAction.ingestTelemetry,
        payload: payload,
      );
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _telemetryTicker?.cancel();
    _gpsSubscription?.cancel();
    super.dispose();
  }

  void _toggleRest() {
    setState(() {
      if (!_isResting) {
        _isResting = true;
        _rawSpeedKmh = 1.8; // Low jitter noise filtered to 0.0 by GpsFilter
        _restMinutesElapsed = 0;
      } else {
        _isResting = false;
        _rawSpeedKmh = 50.0;
      }
    });
  }

  void _simulateStationary() {
    setState(() {
      // Set to 2.4 km/h (below 3.0 km/h threshold) to test GPS noise filter
      _rawSpeedKmh = 2.4;
    });
  }

  /// Tải cảnh báo neo xe bến bãi (`GET /geofences/detention-records`).
  Future<void> _loadDetentions() async {
    final records = await ApiService.getDetentionRecords();
    if (!mounted) return;
    setState(() {
      _detentions = records;
    });
  }

  Future<void> _loadSosStatus() async {
    final list = await ApiService.getSosList();
    if (!mounted || list.isEmpty) return;
    final latest = list.first;
    final st = latest['status']?.toString() ?? 'Triggered';
    const labels = {
      'Triggered': 'Mới phát (chờ tiếp nhận)',
      '1': 'Mới phát (chờ tiếp nhận)',
      'Acknowledged': 'Điều phối đã tiếp nhận',
      '2': 'Điều phối đã tiếp nhận',
      'Resolved': 'Đã xử lý / Giải quyết xong',
      '3': 'Đã xử lý / Giải quyết xong',
      'FalseAlarm': 'Đã đóng',
      '4': 'Đã đóng',
    };
    setState(() => _latestSosStatusLabel = labels[st] ?? st);
  }

  /// Bắt đầu giữ 2 giây để kích hoạt SOS tránh bấm nhầm.
  void _startSosHold() {
    _sosHoldTimer?.cancel();
    setState(() => _sosHoldProgress = 0.1);
    _sosHoldTimer = Timer.periodic(const Duration(milliseconds: 100), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      setState(() => _sosHoldProgress += 0.05);
      if (_sosHoldProgress >= 1.0) {
        t.cancel();
        setState(() => _sosHoldProgress = 0.0);
        unawaited(_handleSosEmergency());
      }
    });
  }

  void _cancelSosHold() {
    _sosHoldTimer?.cancel();
    if (_sosHoldProgress > 0 && _sosHoldProgress < 1.0 && mounted) {
      setState(() => _sosHoldProgress = 0.0);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Giữ nút SOS đủ 2 giây để phát tín hiệu khẩn cấp.'),
          duration: Duration(seconds: 2),
        ),
      );
    }
  }

  /// Gửi tín hiệu SOS lên Trung tâm điều hành.
  ///
  /// Ưu tiên gửi thẳng qua API; nếu mất mạng thì đưa vào SyncQueue để
  /// phát lại sau (SOS vẫn được ghi nhận đầy đủ khi có kết nối).
  Future<void> _handleSosEmergency() async {
    final vehicleId = widget.vehicleId ?? await ApiService.getVehicleId();
    final driverId = widget.driverId ?? await ApiService.getDriverId();

    final payload = {
      if (vehicleId != null && vehicleId.isNotEmpty) 'vehicleId': vehicleId,
      'licensePlate': widget.vehiclePlate,
      if (driverId != null && driverId.isNotEmpty) 'driverId': driverId,
      'driverName': widget.driverName,
      'latitude': _currentLat,
      'longitude': _currentLng,
      'emergencyType': _selectedSosType,
      'description':
          'Tài xế phát tín hiệu SOS khẩn cấp từ ứng dụng di động VDBus ($_selectedSosType).',
    };

    final result = await ApiService.sendSosEmergency(payload);
    await _loadSosStatus();

    String message;
    bool sent = false;

    if (result.isSuccess) {
      sent = true;
      message =
          'Tọa độ ${_currentLat.toStringAsFixed(4)}, ${_currentLng.toStringAsFixed(4)} '
          'và thông tin khẩn cấp đã được phát tới Trung tâm điều hành VDBus TMS.';
    } else if (result.statusCode == null) {
      // Mất mạng -> lưu vào hàng đợi để phát lại.
      await SyncQueueService().enqueue(
        actionType: SyncAction.sosEmergencyBroadcast,
        payload: payload,
      );
      sent = true;
      message =
          'Không có kết nối mạng. Tín hiệu SOS đã được lưu vào hàng đợi và sẽ '
          'tự động phát tới Trung tâm điều hành ngay khi có mạng 4G.';
    } else {
      message = 'Không gửi được SOS: ${result.error}';
    }

    if (!mounted) return;

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Row(
          children: [
            Icon(
              sent ? Icons.warning_amber_rounded : Icons.error_outline,
              color: VDBusColors.errorText,
              size: 24,
            ),
            const SizedBox(width: 8),
            Text(
              sent ? 'TÍN HIỆU SOS ĐÃ PHÁT' : 'KHÔNG GỬI ĐƯỢC SOS',
              style: const TextStyle(
                fontWeight: FontWeight.bold,
                color: VDBusColors.errorText,
              ),
            ),
          ],
        ),
        content: Text(message),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: VDBusColors.errorText,
              foregroundColor: VDBusColors.onPrimary,
            ),
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('ĐÃ HIỂU'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filteredSpeed = GpsFilter.filterSpeed(_rawSpeedKmh);
    final isStationary = GpsFilter.isStationary(_rawSpeedKmh);
    final remainingMinutes = (_maxContinuousMinutes - _continuousDrivingMinutes)
        .clamp(0, _maxContinuousMinutes);
    final isTempWarning =
        _coldChainTemp > _coldChainTargetMax ||
        _coldChainTemp < _coldChainTargetMin;

    Color hosColor;
    String hosAlertText;
    if (_continuousDrivingMinutes >= _maxContinuousMinutes) {
      hosColor = VDBusColors.errorText;
      hosAlertText =
          'VI PHẠM GIỜ LÁI XE: Vui lòng tấp vào lề và nghỉ tối thiểu 15 phút!';
    } else if (remainingMinutes <= 15) {
      hosColor = VDBusColors.errorText;
      hosAlertText = 'KHẨN CẤP: Còn dưới 15 phút giờ lái liên tục!';
    } else if (remainingMinutes <= 30) {
      hosColor = VDBusColors.warningText;
      hosAlertText =
          'CẢNH BÁO: Còn $remainingMinutes phút trước khi hết giờ lái.';
    } else {
      hosColor = VDBusColors.successText;
      hosAlertText = 'An toàn: Còn $remainingMinutes phút giờ lái liên tục.';
    }

    return Scaffold(
      appBar: AppBar(
        title: const Text('Buồng lái số (Cockpit)'),
        actions: [
          Container(
            margin: const EdgeInsets.only(right: 16),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: VDBusColors.mockBg,
              border: Border.all(color: VDBusColors.mockText),
              borderRadius: BorderRadius.circular(4),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.satellite_alt_outlined,
                  size: 14,
                  color: _hasRealGps
                      ? VDBusColors.successText
                      : VDBusColors.mockText,
                ),
                const SizedBox(width: 4),
                Text(
                  _hasRealGps ? 'GPS thật & IoT' : 'Mô phỏng GPS & IoT',
                  style: TextStyle(
                    fontSize: 12,
                    color: _hasRealGps
                        ? VDBusColors.successText
                        : VDBusColors.mockText,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_detentions.isNotEmpty)
                Container(
                  padding: const EdgeInsets.all(12),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: VDBusColors.warningBg,
                    border: Border.all(color: VDBusColors.warningText),
                    borderRadius: BorderRadius.circular(4),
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
                          'Cảnh báo lệnh dừng xe: ${_detentions.length} phiếu neo bãi (${_detentions.first['geofence']?['name'] ?? 'Kho/Bãi'} - ${_detentions.first['detentionMinutes'] ?? 0} phút)',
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
              // Header Card: Driver & Vehicle Info
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.local_shipping,
                              size: 18,
                              color: VDBusColors.primary,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              widget.vehiclePlate,
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                                color: VDBusColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Tài xế: ${widget.driverName}',
                          style: const TextStyle(
                            fontSize: 13,
                            color: VDBusColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: isStationary
                            ? VDBusColors.subtle
                            : VDBusColors.successBg,
                        border: Border.all(
                          color: isStationary
                              ? VDBusColors.borderDefault
                              : VDBusColors.successText,
                        ),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isStationary
                                ? Icons.pause_circle_outline
                                : Icons.play_circle_outline,
                            size: 14,
                            color: isStationary
                                ? VDBusColors.textMuted
                                : VDBusColors.successText,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            isStationary ? 'DỪNG XE' : 'ĐANG CHẠY',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: isStationary
                                  ? VDBusColors.textMuted
                                  : VDBusColors.successText,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // Digital Speedometer Display with GPS Noise Filter
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  children: [
                    const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.speed, size: 16, color: VDBusColors.primary),
                        SizedBox(width: 6),
                        Text(
                          'VẬN TỐC GPS HIỆN TẠI',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: VDBusColors.textMuted,
                            letterSpacing: 1.0,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          filteredSpeed.toStringAsFixed(1),
                          style: const TextStyle(
                            fontSize: 52,
                            fontWeight: FontWeight.bold,
                            color: VDBusColors.primary,
                          ),
                        ),
                        const SizedBox(width: 6),
                        const Text(
                          'km/h',
                          style: TextStyle(
                            fontSize: 18,
                            color: VDBusColors.textSecondary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isStationary
                          ? 'Lọc nhiễu GPS: Đã kích hoạt (Vận tốc gốc ${_rawSpeedKmh.toStringAsFixed(1)} < 3.0 km/h)'
                          : 'Tín hiệu GPS ổn định',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: isStationary
                            ? VDBusColors.warningText
                            : VDBusColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // HOS (Hours of Service) Safety Module
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Icon(
                              Icons.timer_outlined,
                              size: 18,
                              color: VDBusColors.primary,
                            ),
                            SizedBox(width: 6),
                            Text(
                              'GIỜ LÁI AN TOÀN (HOS NĐ 10/2020)',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: VDBusColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                        Text(
                          '${_continuousDrivingMinutes}p / ${_maxContinuousMinutes}p',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                            color: hosColor,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    // Progress bar
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value:
                            (_continuousDrivingMinutes / _maxContinuousMinutes)
                                .clamp(0.0, 1.0),
                        minHeight: 12,
                        backgroundColor: VDBusColors.subtle,
                        valueColor: AlwaysStoppedAnimation<Color>(hosColor),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color:
                            _continuousDrivingMinutes >= _maxContinuousMinutes
                            ? VDBusColors.errorBg
                            : remainingMinutes <= 30
                            ? VDBusColors.warningBg
                            : VDBusColors.infoBg,
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: Text(
                        hosAlertText,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: hosColor,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: _isResting
                            ? VDBusColors.successText
                            : VDBusColors.primary,
                        foregroundColor: VDBusColors.textInverse,
                        minimumSize: const Size.fromHeight(48),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      onPressed: _toggleRest,
                      icon: Icon(
                        _isResting ? Icons.check_circle : Icons.nightlife,
                        size: 20,
                      ),
                      label: Text(
                        _isResting
                            ? 'ĐANG NGHỈ NGƠI ($_restMinutesElapsed / 15 PHÚT) - KẾT THÚC'
                            : 'BẮT ĐẦU NGHỈ NGƠI AN TOÀN (15 PHÚT)',
                        style: const TextStyle(fontWeight: FontWeight.bold),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // Cold Chain Telemetry Monitor
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Icon(
                              Icons.ac_unit,
                              size: 18,
                              color: VDBusColors.infoText,
                            ),
                            SizedBox(width: 6),
                            Text(
                              'CHUỖI LẠNH (THÙNG HÀNG)',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: VDBusColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: isTempWarning
                                ? VDBusColors.errorBg
                                : VDBusColors.successBg,
                            border: Border.all(
                              color: isTempWarning
                                  ? VDBusColors.errorText
                                  : VDBusColors.successText,
                            ),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            isTempWarning ? 'VƯỢT NGƯỠNG' : 'ĐẠT CHUẨN',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: isTempWarning
                                  ? VDBusColors.errorText
                                  : VDBusColors.successText,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        Column(
                          children: [
                            const Text(
                              'Nhiệt độ hiện tại',
                              style: TextStyle(
                                fontSize: 12,
                                color: VDBusColors.textMuted,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${_coldChainTemp.toStringAsFixed(1)}°C',
                              style: TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.bold,
                                color: isTempWarning
                                    ? VDBusColors.errorText
                                    : VDBusColors.primary,
                              ),
                            ),
                          ],
                        ),
                        Column(
                          children: [
                            const Text(
                              'Dải yêu cầu',
                              style: TextStyle(
                                fontSize: 12,
                                color: VDBusColors.textMuted,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${_coldChainTargetMin.toInt()}°C đến ${_coldChainTargetMax.toInt()}°C',
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.bold,
                                color: VDBusColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                        Column(
                          children: [
                            const Text(
                              'Máy lạnh',
                              style: TextStyle(
                                fontSize: 12,
                                color: VDBusColors.textMuted,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              _isReeferRunning ? 'ĐANG CHẠY' : 'TẮT',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                                color: _isReeferRunning
                                    ? VDBusColors.successText
                                    : VDBusColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // TPMS Tire Summary
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Row(
                      children: [
                        Icon(
                          Icons.tire_repair,
                          size: 18,
                          color: VDBusColors.primary,
                        ),
                        SizedBox(width: 6),
                        Text(
                          'ÁP SUẤT LỐP TPMS (ĐỊNH MỨC 110 - 120 PSI)',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: VDBusColors.textPrimary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: const [
                        _TireItem(label: 'Trước Trái', psi: 115, temp: 45),
                        _TireItem(label: 'Trước Phải', psi: 116, temp: 46),
                        _TireItem(label: 'Sau Trái', psi: 118, temp: 50),
                        _TireItem(label: 'Sau Phải', psi: 117, temp: 49),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // Driver Quick Access Actions
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        side: const BorderSide(color: VDBusColors.primary),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (context) => DocumentWalletScreen(
                              driverName: widget.driverName,
                              vehiclePlate: widget.vehiclePlate,
                            ),
                          ),
                        );
                      },
                      icon: const Icon(Icons.badge_outlined, size: 16),
                      label: const Text(
                        'VÍ GIẤY TỜ',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        side: const BorderSide(color: VDBusColors.primary),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (context) => FuelEntryScreen(
                              driverName: widget.driverName,
                              vehiclePlate: widget.vehiclePlate,
                            ),
                          ),
                        );
                      },
                      icon: const Icon(
                        Icons.local_gas_station_outlined,
                        size: 16,
                      ),
                      label: const Text(
                        'ĐỔ XĂNG DẦU',
                        style: TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        DropdownButtonFormField<String>(
                          initialValue: _selectedSosType,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Loại khẩn cấp',
                            isDense: true,
                            contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 6),
                          ),
                          items: const [
                            DropdownMenuItem(value: 'Hỏng xe / Sự cố kỹ thuật', child: Text('Hỏng xe', style: TextStyle(fontSize: 11))),
                            DropdownMenuItem(value: 'Tai nạn giao thông', child: Text('Tai nạn', style: TextStyle(fontSize: 11))),
                            DropdownMenuItem(value: 'Sức khỏe tài xế', child: Text('Sức khỏe', style: TextStyle(fontSize: 11))),
                            DropdownMenuItem(value: 'Cảnh báo an ninh', child: Text('An ninh', style: TextStyle(fontSize: 11))),
                          ],
                          onChanged: (v) {
                            if (v != null) setState(() => _selectedSosType = v);
                          },
                        ),
                        const SizedBox(height: 6),
                        GestureDetector(
                          onLongPressStart: (_) => _startSosHold(),
                          onLongPressEnd: (_) => _cancelSosHold(),
                          child: ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              backgroundColor: VDBusColors.errorText,
                              foregroundColor: VDBusColors.textInverse,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(4),
                              ),
                            ),
                            onPressed: _cancelSosHold,
                            icon: const Icon(Icons.emergency, size: 16),
                            label: Text(
                              _sosHoldProgress > 0
                                  ? 'ĐANG GIỮ SOS (${(_sosHoldProgress * 100).round()}%)'
                                  : 'GIỮ 2s GỬI SOS',
                              style: const TextStyle(
                                fontWeight: FontWeight.bold,
                                fontSize: 11,
                              ),
                            ),
                          ),
                        ),
                        if (_latestSosStatusLabel != null)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              'SOS gần nhất: $_latestSosStatusLabel',
                              style: const TextStyle(fontSize: 10, color: VDBusColors.errorText, fontWeight: FontWeight.w600),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 16),

              // Test Simulation Button: Trigger GPS Stationary Noise Filter (< 3 km/h)
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                onPressed: _simulateStationary,
                icon: const Icon(Icons.filter_alt_outlined, size: 18),
                label: const Text(
                  'KIỂM TRA LỌC NHIỄU GPS (ĐẶT TỐC ĐỘ 2.4 KM/H)',
                ),
              ),
              const SizedBox(height: 12),

              // Trạng thái telemetry đang gửi lên backend
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: VDBusColors.subtle,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: VDBusColors.borderSubtle),
                ),
                child: Column(
                  children: [
                    Row(
                      children: [
                        Icon(
                          _telemetryEnabled
                              ? Icons.satellite_alt_outlined
                              : Icons.satellite_alt,
                          size: 18,
                          color: _telemetryEnabled
                              ? VDBusColors.successText
                              : VDBusColors.textMuted,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Telemetry: '
                            '${_currentLat.toStringAsFixed(4)}, ${_currentLng.toStringAsFixed(4)}'
                            ' • ${GpsFilter.filterSpeed(_rawSpeedKmh).toStringAsFixed(0)} km/h',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        Switch(
                          value: _telemetryEnabled,
                          onChanged: (v) =>
                              setState(() => _telemetryEnabled = v),
                        ),
                      ],
                    ),
                    if (_lastTelemetryAtUtc != null) ...[
                      const SizedBox(height: 6),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          'Lần gửi gần nhất: '
                          '${_lastTelemetryAtUtc!.toLocal().toString().substring(11, 19)}',
                          style: const TextStyle(
                            fontSize: 11,
                            color: VDBusColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 6),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: TextButton.icon(
                        onPressed: _pushTelemetry,
                        icon: const Icon(Icons.cloud_upload_outlined, size: 16),
                        label: const Text('Gửi vị trí ngay'),
                        style: TextButton.styleFrom(
                          padding: EdgeInsets.zero,
                          minimumSize: const Size(0, 32),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TireItem extends StatelessWidget {
  final String label;
  final int psi;
  final int temp;

  const _TireItem({required this.label, required this.psi, required this.temp});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          label,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w600,
            color: VDBusColors.textMuted,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          '$psi PSI',
          style: const TextStyle(
            fontSize: 15,
            fontWeight: FontWeight.bold,
            color: VDBusColors.textPrimary,
          ),
        ),
        Text(
          '$temp°C',
          style: const TextStyle(
            fontSize: 11,
            color: VDBusColors.textSecondary,
          ),
        ),
      ],
    );
  }
}
