import 'dart:async';
import 'package:flutter/material.dart';
import '../core/theme/theme.dart';
import '../core/sync/sync_queue.dart';
import '../services/api_service.dart';

/// Màn hình đề nghị chuyến cho tài xế.
///
/// Dữ liệu chuyến được tải từ backend (`GET /api/v1/orders`) và phản hồi
/// nhận/từ chối được gửi lại (`POST /api/v1/dispatch/assign`).
class TripOfferScreen extends StatefulWidget {
  final VoidCallback onAccept;
  final Function(String reason)? onReject;

  /// Id đơn hàng cụ thể (nếu có). Nếu null thì tự lấy đề xuất đầu tiên.
  final String? orderId;

  const TripOfferScreen({
    super.key,
    required this.onAccept,
    this.onReject,
    this.orderId,
  });

  @override
  State<TripOfferScreen> createState() => _TripOfferScreenState();
}

class _TripOfferScreenState extends State<TripOfferScreen> {
  int _secondsRemaining = 15;
  Timer? _timer;

  Map<String, dynamic>? _offer;
  bool _isLoading = true;
  bool _isSubmitting = false;
  String? _errorMessage;

  static const int _offerWindowSeconds = 15;

  @override
  void initState() {
    super.initState();
    _loadOffer();
  }

  /// Tải đề nghị chuyến từ backend.
  Future<void> _loadOffer() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final offers = await ApiService.getTripOffers();

    if (!mounted) return;

    if (offers.isEmpty) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'Hiện chưa có chuyến nào đề nghị cho tài xế.';
      });
      return;
    }

    // Ưu tiên đơn hàng được chỉ định, nếu không thì lấy đơn đầu tiên.
    final offer = widget.orderId != null
        ? offers.firstWhere(
            (o) => o['orderId'] == widget.orderId,
            orElse: () => offers.first,
          )
        : offers.first;

    setState(() {
      _offer = offer;
      _isLoading = false;
    });

    _startCountdown();
  }

  void _startCountdown() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return;
      if (_secondsRemaining > 1) {
        setState(() {
          _secondsRemaining--;
        });
      } else {
        _timer?.cancel();
        _rejectWithReason('Hết thời gian phản hồi (${_offerWindowSeconds}s)');
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  /// Gửi phản hồi nhận chuyến lên backend.
  Future<void> _acceptOffer() async {
    final offer = _offer;
    if (offer == null) return;

    setState(() {
      _isSubmitting = true;
      _errorMessage = null;
    });

    final orderId = offer['orderId']?.toString();
    final vehicleId = await ApiService.getVehicleId();
    final driverId = await ApiService.getDriverId();

    final ok = await ApiService.respondTripOffer(
      orderId: orderId ?? '',
      accepted: true,
      vehicleId: vehicleId,
      driverId: driverId,
    );

    if (!mounted) return;

    if (ok) {
      _timer?.cancel();
      Navigator.of(context).pop();
      widget.onAccept();
      return;
    }

    // Gửi trực tiếp thất bại -> lưu vào hàng đợi offline.
    if (vehicleId != null && driverId != null) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.respondTripOffer,
        payload: {
          'orderId': orderId,
          'accepted': true,
          'vehicleId': vehicleId,
          'driverId': driverId,
        },
      );
    }

    if (!mounted) return;
    setState(() {
      _isSubmitting = false;
      _errorMessage = 'Không gửi được phản hồi nhận chuyến. Vui lòng thử lại.';
    });
  }

  /// Gửi phản hồi từ chối lên backend rồi đóng màn hình.
  Future<void> _rejectWithReason(String reason) async {
    _timer?.cancel();

    final offer = _offer;
    final orderId = offer?['orderId']?.toString();

    if (orderId != null && orderId.isNotEmpty) {
      final ok = await ApiService.respondTripOffer(
        orderId: orderId,
        accepted: false,
        reason: reason,
      );
      if (!ok) {
        // Mất mạng -> lưu vào hàng đợi.
        await SyncQueueService().enqueue(
          actionType: SyncAction.respondTripOffer,
          payload: {
            'orderId': orderId,
            'accepted': false,
            'reason': reason,
          },
        );
      }
    }

    if (!mounted) return;
    if (widget.onReject != null) {
      widget.onReject!(reason);
    }
    Navigator.of(context).pop();
  }

  void _showRejectDialog() {
    _timer?.cancel();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text(
          'Lý do từ chối chuyến',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.build, color: VDBusColors.textSecondary),
              title: const Text('Xe gặp sự cố kỹ thuật / Hỏng lốp'),
              onTap: () {
                Navigator.of(ctx).pop();
                _rejectWithReason('Xe gặp sự cố kỹ thuật');
              },
            ),
            ListTile(
              leading: const Icon(Icons.access_time, color: VDBusColors.warning),
              title: const Text('Sắp quá giờ lái xe liên tục HOS (4h)'),
              onTap: () {
                Navigator.of(ctx).pop();
                _rejectWithReason('Hết giờ lái xe HOS');
              },
            ),
            ListTile(
              leading: const Icon(Icons.traffic, color: VDBusColors.textSecondary),
              title: const Text('Kẹt đường / Kẹt hầm Hải Vân'),
              onTap: () {
                Navigator.of(ctx).pop();
                _rejectWithReason('Kẹt đường');
              },
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              _startCountdown();
            },
            child: const Text('Quay lại'),
          ),
        ],
      ),
    );
  }

  String _formatVnd(Object? value) {
    final amount = value is num ? value.toDouble() : 0.0;
    final digits = amount.round().toString();
    final buffer = StringBuffer();
    for (var i = 0; i < digits.length; i++) {
      if (i > 0 && (digits.length - i) % 3 == 0) buffer.write('.');
      buffer.write(digits[i]);
    }
    return '${buffer.toString()} đ';
  }

  @override
  Widget build(BuildContext context) {
    final progress = _secondsRemaining / _offerWindowSeconds;
    final offer = _offer;

    return Scaffold(
      backgroundColor: VDBusColors.overlay.withValues(alpha: 0.85),
      body: SafeArea(
        child: Center(
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: VDBusColors.surface,
              borderRadius: BorderRadius.circular(16),
              boxShadow: const [
                BoxShadow(
                  color: VDBusColors.shadowMd,
                  blurRadius: 20,
                  offset: Offset(0, 10),
                ),
              ],
            ),
            child: _isLoading
                ? const Padding(
                    padding: EdgeInsets.symmetric(vertical: 40),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        CircularProgressIndicator(color: VDBusColors.primary),
                        SizedBox(height: 16),
                        Text('Đang tải đề nghị chuyến từ hệ thống...'),
                      ],
                    ),
                  )
                : offer == null
                    ? Padding(
                        padding: const EdgeInsets.symmetric(vertical: 24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.inbox_outlined,
                              size: 48,
                              color: VDBusColors.textMuted,
                            ),
                            const SizedBox(height: 12),
                            Text(
                              _errorMessage ?? 'Không có đề nghị chuyến.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                color: VDBusColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 16),
                            OutlinedButton(
                              onPressed: _loadOffer,
                              child: const Text('Tải lại'),
                            ),
                            const SizedBox(height: 8),
                            TextButton(
                              onPressed: () => Navigator.of(context).pop(),
                              child: const Text('Đóng'),
                            ),
                          ],
                        ),
                      )
                    : Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          // Thanh đếm ngược
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: VDBusColors.amberAction.withValues(
                                    alpha: 0.15,
                                  ),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: const Text(
                                  'ĐỀ NGHỊ CHUYẾN XE MỚI',
                                  style: TextStyle(
                                    color: VDBusColors.amberAction,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                              Text(
                                'Tự động hủy sau ${_secondsRemaining}s',
                                style: TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: _secondsRemaining <= 5
                                      ? VDBusColors.error
                                      : VDBusColors.textSecondary,
                                  fontSize: 13,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(3),
                            child: LinearProgressIndicator(
                              value: progress,
                              backgroundColor: VDBusColors.bgCanvas,
                              valueColor: AlwaysStoppedAnimation<Color>(
                                _secondsRemaining <= 5
                                    ? VDBusColors.error
                                    : VDBusColors.amberAction,
                              ),
                              minHeight: 6,
                            ),
                          ),
                          const SizedBox(height: 16),

                          // Cước phí & trọng tải
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: VDBusColors.primarySubtle,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: VDBusColors.primary.withValues(alpha: 0.2),
                              ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text(
                                      'CƯỚC CHUYẾN DỰ KIẾN',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: VDBusColors.textSecondary,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      _formatVnd(offer['freightAmountVnd']),
                                      style: const TextStyle(
                                        fontSize: 24,
                                        fontWeight: FontWeight.bold,
                                        color: VDBusColors.primary,
                                      ),
                                    ),
                                  ],
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    const Text(
                                      'TỔNG TẢI TRỌNG',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: VDBusColors.textSecondary,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 4,
                                      ),
                                      decoration: BoxDecoration(
                                        color: VDBusColors.surface,
                                        borderRadius: BorderRadius.circular(4),
                                        border: Border.all(
                                          color: VDBusColors.borderSubtle,
                                        ),
                                      ),
                                      child: Text(
                                        // Backend luu khoi luong theo kg -> hien thi theo tan.
                                        '${((offer['totalWeightKg'] as num?) ?? 0) / 1000} Tấn / '
                                        '${(offer['totalVolumeCbm'] as num?)?.toStringAsFixed(1) ?? '0'} CBM',
                                        style: const TextStyle(
                                          fontSize: 13,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 16),

                          // Tuyến hành trình 2 điểm dừng
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: VDBusColors.bgCanvas,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: VDBusColors.borderSubtle,
                              ),
                            ),
                            child: Column(
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(4),
                                      decoration: const BoxDecoration(
                                        color: VDBusColors.primary,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.arrow_upward,
                                        color: VDBusColors.onPrimary,
                                        size: 12,
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          const Text(
                                            'ĐIỂM 1: LẤY HÀNG',
                                            style: TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.bold,
                                              color: VDBusColors.primary,
                                            ),
                                          ),
                                          Text(
                                            offer['pickupAddress']
                                                ?.toString() ??
                                                'Chưa cập nhật',
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                          Text(
                                            'Khách hàng: ${offer['customerName'] ?? '-'}',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              color: VDBusColors.textSecondary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const Padding(
                                  padding: EdgeInsets.only(left: 10),
                                  child: Align(
                                    alignment: Alignment.centerLeft,
                                    child: SizedBox(
                                      height: 16,
                                      child: VerticalDivider(
                                        thickness: 2,
                                        color: VDBusColors.borderSubtle,
                                      ),
                                    ),
                                  ),
                                ),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(4),
                                      decoration: const BoxDecoration(
                                        color: VDBusColors.amberAction,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.location_on,
                                        color: VDBusColors.onPrimary,
                                        size: 12,
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          const Text(
                                            'ĐIỂM 2: GIAO HÀNG',
                                            style: TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.bold,
                                              color: VDBusColors.amberAction,
                                            ),
                                          ),
                                          Text(
                                            offer['deliveryAddress']
                                                ?.toString() ??
                                                'Chưa cập nhật',
                                            style: const TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                          Text(
                                            'Người liên hệ: ${offer['contactName'] ?? '-'}'
                                            '${offer['contactPhone'] != null ? ' (${offer['contactPhone']})' : ''}',
                                            style: const TextStyle(
                                              fontSize: 11,
                                              color: VDBusColors.textSecondary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),

                          if (_errorMessage != null) ...[
                            const SizedBox(height: 12),
                            Text(
                              _errorMessage!,
                              style: const TextStyle(
                                fontSize: 12,
                                color: VDBusColors.error,
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),

                          // 2 nút hành động
                          Row(
                            children: [
                              Expanded(
                                flex: 1,
                                child: OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    minimumSize: const Size(0, 52),
                                    side: const BorderSide(
                                      color: VDBusColors.borderDefault,
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                  ),
                                  onPressed: _isSubmitting
                                      ? null
                                      : _showRejectDialog,
                                  child: const Text(
                                    'TỪ CHỐI',
                                    style: TextStyle(
                                      color: VDBusColors.textSecondary,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                flex: 2,
                                child: ElevatedButton(
                                  style: ElevatedButton.styleFrom(
                                    minimumSize: const Size(0, 52),
                                    backgroundColor: VDBusColors.amberAction,
                                    foregroundColor: VDBusColors.onPrimary,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(4),
                                    ),
                                    elevation: 2,
                                  ),
                                  onPressed: _isSubmitting ? null : _acceptOffer,
                                  child: _isSubmitting
                                      ? const SizedBox(
                                          width: 20,
                                          height: 20,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2,
                                            color: VDBusColors.onPrimary,
                                          ),
                                        )
                                      : const Text(
                                          'NHẬN CHUYẾN NGAY',
                                          style: TextStyle(
                                            fontWeight: FontWeight.bold,
                                            fontSize: 15,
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
      ),
    );
  }
}
