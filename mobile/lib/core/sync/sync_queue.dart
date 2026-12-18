import 'dart:async';
import 'dart:convert';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:crypto/crypto.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../services/api_service.dart';

enum SyncItemStatus {
  pending,
  synced,
  failed,
}

class SyncQueueItem {
  final String id;
  final String idempotencyKey;
  final String actionType;
  final Map<String, dynamic> payload;
  final DateTime createdAtUtc;
  SyncItemStatus status;
  int retryCount;
  String? errorMessage;

  SyncQueueItem({
    required this.id,
    required this.idempotencyKey,
    required this.actionType,
    required this.payload,
    required this.createdAtUtc,
    this.status = SyncItemStatus.pending,
    this.retryCount = 0,
    this.errorMessage,
  });

  Map<String, dynamic> toJson() => {
    'id': id,
    'idempotencyKey': idempotencyKey,
    'actionType': actionType,
    'payload': payload,
    'createdAtUtc': createdAtUtc.toIso8601String(),
    'status': status.name,
    'retryCount': retryCount,
    'errorMessage': errorMessage,
  };

  factory SyncQueueItem.fromJson(Map<String, dynamic> json) {
    return SyncQueueItem(
      id: json['id'] as String,
      idempotencyKey: json['idempotencyKey'] as String,
      actionType: json['actionType'] as String,
      payload: Map<String, dynamic>.from(json['payload'] as Map),
      createdAtUtc: DateTime.parse(json['createdAtUtc'] as String),
      status: SyncItemStatus.values.firstWhere(
        (e) => e.name == json['status'],
        orElse: () => SyncItemStatus.pending,
      ),
      retryCount: json['retryCount'] as int? ?? 0,
      errorMessage: json['errorMessage'] as String?,
    );
  }
}

/// Hành động mà hàng đợi đồng bộ có thể gửi lên backend.
class SyncAction {
  /// Ghi nhận lần mua nhiên liệu -> `POST /api/v1/Fuel`
  static const String recordFuelPurchase = 'RECORD_FUEL_PURCHASE';

  /// Phát SOS khẩn cấp -> `POST /api/v1/safety/sos`
  static const String sosEmergencyBroadcast = 'SOS_EMERGENCY_BROADCAST';

  /// Nộp ePOD -> `POST /api/v1/Pod/submit`
  static const String submitEpod = 'SUBMIT_EPOD';

  /// Gửi telemetry vị trí -> `POST /api/v1/Telematics/ingest`
  static const String ingestTelemetry = 'INGEST_TELEMATICS';

  /// Cập nhật tiến trình chuyến -> `POST /api/v1/Trips/{id}/advance-status`
  static const String advanceTripStatus = 'ADVANCE_TRIP_STATUS';

  /// Phản hồi đề xuất chuyến -> `POST /api/v1/dispatch/assign`
  static const String respondTripOffer = 'RESPOND_TRIP_OFFER';

  /// Hoàn tất checklist kiểm tra xe -> `PUT /api/v1/fleet/checklists/{id}/complete`
  static const String completeChecklist = 'COMPLETE_CHECKLIST';

  /// Ghi nhận kết quả một mục checklist -> `PUT /api/v1/fleet/checklists/{id}/items/{itemId}`
  static const String updateChecklistItem = 'UPDATE_CHECKLIST_ITEM';

  /// Báo cáo sự cố giao nhận -> `POST /api/v1/delivery/incidents`
  static const String reportIncident = 'REPORT_INCIDENT';

  /// Cập nhật thời điểm xe đến điểm dừng -> `PUT /api/v1/operations/stops/{id}/arrival`
  static const String arrivedAtStop = 'ARRIVED_AT_STOP';

  /// Quét mã kiện hàng QR/Barcode -> `POST /api/v1/delivery/package-codes/scan`
  static const String scanPackageCode = 'SCAN_PACKAGE_CODE';

  /// Ghi nhật ký hành trình chuyến -> `POST /api/v1/operations/trip-history`
  static const String addTripHistory = 'ADD_TRIP_HISTORY';
}

/// Hàng đợi đồng bộ offline-first.
///
/// Mỗi hành động của tài xế được lưu xuống `SharedPreferences` trước khi gửi
/// lên backend. Nếu mạng lỗi, hàng đợi được giữ lại và thử gửi lại lần sau
/// (khi app mở lại, khi có kết nối, hoặc khi người dùng bấm "Đồng bộ").
class SyncQueueService {
  static final SyncQueueService _instance = SyncQueueService._internal();
  factory SyncQueueService() => _instance;
  SyncQueueService._internal();

  static const String _storageKey = 'vdbus_sync_queue';
  static const int _maxRetries = 3;

  final List<SyncQueueItem> _queue = [];
  bool _isOnline = true;
  bool _initialized = false;
  bool _isSyncing = false;

  /// Lời gọi lại mỗi khi trạng thái hàng đợi thay đổi.
  final List<void Function()> _listeners = [];
  Timer? _retryTimer;
  StreamSubscription<List<ConnectivityResult>>? _connectivitySubscription;

  bool get isOnline => _isOnline;
  List<SyncQueueItem> get items => List.unmodifiable(_queue);
  int get pendingCount =>
      _queue.where((i) => i.status == SyncItemStatus.pending).length;
  int get failedCount =>
      _queue.where((i) => i.status == SyncItemStatus.failed).length;

  /// Đăng ký theo dõi thay đổi (dùng cho UI badge "đồng bộ").
  void addListener(void Function() listener) => _listeners.add(listener);

  void removeListener(void Function() listener) => _listeners.remove(listener);

  void _notify() {
    for (final l in List.of(_listeners)) {
      l();
    }
  }

  /// Nạp hàng đợi đã lưu từ lần trước. Gọi một lần khi app khởi động.
  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;

    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_storageKey);
    if (raw != null && raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw) as List<dynamic>;
        _queue
          ..clear()
          ..addAll(
            decoded
                .whereType<Map<String, dynamic>>()
                .map(SyncQueueItem.fromJson),
          );
      } catch (_) {
        // Dữ liệu hỏng -> khởi tạo lại hàng đợi.
        _queue.clear();
      }
    }

    // Lang nghe thay doi mang tu he dieu hanh. Khong goi checkConnectivity()
    // dong bo trong init: method channel co the treo trong moi truong test.
    try {
      _connectivitySubscription = Connectivity().onConnectivityChanged.listen((
        results,
      ) {
        setConnectivity(results.any((r) => r != ConnectivityResult.none));
      });
    } catch (_) {
      // Nen tang khong ho tro (web/test) -> giu mac dinh online.
    }

    _notify();
    _ensureRetryTimer();
    if (_isOnline) {
      unawaited(flushQueue());
    }
  }

  void _ensureRetryTimer() {
    if (!_isOnline || pendingCount == 0) {
      _retryTimer?.cancel();
      _retryTimer = null;
      return;
    }
    _retryTimer ??= Timer.periodic(const Duration(seconds: 30), (_) {
      if (_isOnline && pendingCount > 0) {
        unawaited(flushQueue());
      } else if (pendingCount == 0) {
        _retryTimer?.cancel();
        _retryTimer = null;
      }
    });
  }

  /// Lưu hàng đợi xuống bộ nhớ cục bộ.
  Future<void> _persist() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _storageKey,
      jsonEncode(_queue.map((e) => e.toJson()).toList()),
    );
    _notify();
  }

  /// Giai phong lang nghe mang khi khong con dung (app shutdown/test teardown).
  void disposeConnectivity() {
    _connectivitySubscription?.cancel();
    _connectivitySubscription = null;
    _retryTimer?.cancel();
    _retryTimer = null;
  }

  void setConnectivity(bool online) {
    _isOnline = online;
    if (_isOnline) {
      _ensureRetryTimer();
      unawaited(flushQueue());
    } else {
      _retryTimer?.cancel();
      _retryTimer = null;
    }
  }

  String generateIdempotencyKey(
    String actionType,
    Map<String, dynamic> payload, {
    DateTime? at,
  }) {
    final suffix = at != null ? '-${at.microsecondsSinceEpoch}' : '';
    final raw = '$actionType-${jsonEncode(payload)}$suffix';
    final bytes = utf8.encode(raw);
    return sha256.convert(bytes).toString().substring(0, 32);
  }

  /// Thêm một hành động vào hàng đợi và gửi ngay nếu đang online.
  Future<SyncQueueItem> enqueue({
    required String actionType,
    required Map<String, dynamic> payload,
  }) async {
    final idempotencyKey = generateIdempotencyKey(
      actionType,
      payload,
      at: DateTime.now().toUtc(),
    );
    final item = SyncQueueItem(
      id: 'sync-${DateTime.now().microsecondsSinceEpoch}',
      idempotencyKey: idempotencyKey,
      actionType: actionType,
      payload: payload,
      createdAtUtc: DateTime.now().toUtc(),
      status: SyncItemStatus.pending,
    );

    _queue.add(item);

    // Bounded queue: khong de hang doi tang vo han khi offline lau.
    const maxQueueSize = 500;
    if (_queue.length > maxQueueSize) {
      final removable = _queue.where((e) => e.status != SyncItemStatus.pending).toList();
      for (final old in removable.take(_queue.length - maxQueueSize)) {
        _queue.remove(old);
      }
      while (_queue.length > maxQueueSize) {
        _queue.removeAt(0);
      }
    }
    await _persist();

    if (_isOnline) {
      await _processItem(item);
    }
    _ensureRetryTimer();

    return item;
  }

  /// Gửi tất cả các hàng đang chờ.
  Future<void> flushQueue() async {
    if (_isSyncing) return;
    _isSyncing = true;

    try {
      final pendings = _queue
          .where((i) => i.status == SyncItemStatus.pending)
          .toList(growable: false);

      for (final item in pendings) {
        if (!_isOnline) break;
        await _processItem(item);
      }
    } finally {
      _isSyncing = false;
      _ensureRetryTimer();
    }
  }

  /// Thử gửi lại các hàng đã lỗi (nút "Thử lại" trong UI).
  Future<void> retryFailed() async {
    for (final item in _queue) {
      if (item.status == SyncItemStatus.failed) {
        item.status = SyncItemStatus.pending;
        item.retryCount = 0;
        item.errorMessage = null;
      }
    }
    await _persist();
    await flushQueue();
  }

  /// Gửi một hàng đợi cụ thể tới backend theo `actionType`.
  Future<void> _processItem(SyncQueueItem item) async {
    if (!_isOnline) return;

    final token = await ApiService.getToken();
    if (token == null) {
      item.retryCount++;
      item.errorMessage = 'Chưa đăng nhập - không thể đồng bộ.';
      return;
    }

    try {
      final success = await _dispatch(item, token);
      if (success) {
        item.status = SyncItemStatus.synced;
        item.errorMessage = null;
      } else {
        item.retryCount++;
        item.errorMessage = 'Máy chủ từ chối yêu cầu.';
        if (item.retryCount > _maxRetries) {
          item.status = SyncItemStatus.failed;
        }
      }
    } catch (e) {
      item.retryCount++;
      item.errorMessage = e.toString();
      if (item.retryCount > _maxRetries) {
        item.status = SyncItemStatus.failed;
      }
    }

    await _persist();
  }

  /// Route hành động tới endpoint tương ứng. Trả về true nếu thành công.
  Future<bool> _dispatch(SyncQueueItem item, String token) async {
    final headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
      // Idempotency key giúp backend không tạo trùng bản ghi khi retry.
      'Idempotency-Key': item.idempotencyKey,
    };

    switch (item.actionType) {
      case SyncAction.recordFuelPurchase:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/fuel'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.sosEmergencyBroadcast:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/safety/sos'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.submitEpod:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/pod/submit'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.ingestTelemetry:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/telematics/ingest'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.advanceTripStatus:
        final tripId = item.payload['tripId']?.toString();
        if (tripId == null || tripId.isEmpty) return false;
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/trips/$tripId/advance-status'),
          headers: headers,
          body: jsonEncode({
            'targetStatus': item.payload['targetStatus'],
            'reason': item.payload['reason'] ?? 'Cập nhật tiến trình bởi tài xế',
          }),
        );
        return res.statusCode == 200;

      case SyncAction.respondTripOffer:
        final orderId = item.payload['orderId']?.toString();
        if (orderId == null || orderId.isEmpty) return false;
        final accepted = item.payload['accepted'] == true;
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/dispatch/driver-offer/$orderId/respond'),
          headers: headers,
          body: jsonEncode({
            'accepted': accepted,
            'reason': item.payload['reason'] ??
                (accepted ? 'Tài xế đã nhận lệnh' : 'Tài xế từ chối chuyến'),
          }),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.completeChecklist:
        final checklistId = item.payload['checklistId']?.toString();
        if (checklistId == null || checklistId.isEmpty) return false;
        final res = await ApiService.client.put(
          Uri.parse('${ApiService.baseUrl}/fleet/checklists/$checklistId/complete'),
          headers: headers,
          body: jsonEncode(item.payload['driverSignatureHash']?.toString() ?? ''),
        );
        return res.statusCode == 200 || res.statusCode == 204;

      case SyncAction.updateChecklistItem:
        final checklistId = item.payload['checklistId']?.toString();
        final itemId = item.payload['itemId']?.toString();
        if (checklistId == null ||
            checklistId.isEmpty ||
            itemId == null ||
            itemId.isEmpty) {
          return false;
        }
        final res = await ApiService.client.put(
          Uri.parse(
            '${ApiService.baseUrl}/fleet/checklists/$checklistId/items/$itemId',
          ),
          headers: headers,
          body: jsonEncode(item.payload['isPassed'] == true),
        );
        return res.statusCode == 200 || res.statusCode == 204;

      case SyncAction.reportIncident:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/delivery/incidents'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.arrivedAtStop:
        final stopId = item.payload['stopId']?.toString();
        if (stopId == null || stopId.isEmpty) return false;
        final arrivalUtc = item.payload['arrivalUtc']?.toString() ??
            DateTime.now().toUtc().toIso8601String();
        final res = await ApiService.client.put(
          Uri.parse('${ApiService.baseUrl}/operations/stops/$stopId/arrival'),
          headers: headers,
          body: jsonEncode(arrivalUtc),
        );
        return res.statusCode == 200 || res.statusCode == 204;

      case SyncAction.scanPackageCode:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/delivery/package-codes/scan'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      case SyncAction.addTripHistory:
        final res = await ApiService.client.post(
          Uri.parse('${ApiService.baseUrl}/operations/trip-history'),
          headers: headers,
          body: jsonEncode(item.payload),
        );
        return res.statusCode == 200 || res.statusCode == 201;

      default:
        // Hành động không xác định -> coi như đã sync để không giữ hàng đợi.
        return true;
    }
  }

  /// Xoá các hàng đã đồng bộ thành công khỏi hàng đợi.
  Future<void> clearSynced() async {
    _queue.removeWhere((i) => i.status == SyncItemStatus.synced);
    await _persist();
  }

  void clearQueue() {
    _queue.clear();
    unawaited(_persist());
  }
}
