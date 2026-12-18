import 'package:flutter/material.dart';
import '../core/theme/theme.dart';
import '../models/trip_model.dart';
import '../services/api_service.dart';
import '../core/sync/sync_queue.dart';
import '../widgets/signature_pad.dart';

class EpodScreen extends StatefulWidget {
  final DriverTrip trip;
  final VoidCallback? onCompleted;

  const EpodScreen({
    super.key,
    required this.trip,
    this.onCompleted,
  });

  @override
  State<EpodScreen> createState() => _EpodScreenState();
}

class _EpodScreenState extends State<EpodScreen> {
  final _receiverController = TextEditingController();
  final _phoneController = TextEditingController();
  final _notesController = TextEditingController();
  final GlobalKey<SignaturePadState> _signatureKey = GlobalKey<SignaturePadState>();

  bool _hasSignature = false;
  bool _isSubmitting = false;
  String? _generatedHashSha256;

  /// Toa do GPS hien tai cua tai xe (neu thiet bi cap nhat).
  double? _currentLat;
  double? _currentLng;

  /// Khong tao URL anh gia. Chi gui anh neu co upload that (se bo sung camera/upload).
  String? _photoUrl;

  @override
  void dispose() {
    _receiverController.dispose();
    _phoneController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  void _submitEpod() async {
    final receiver = _receiverController.text.trim();
    if (receiver.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Vui lòng nhập họ tên người nhận hàng.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
      return;
    }

    if (!_hasSignature) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Vui lòng yêu cầu người nhận ký xác nhận.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    // Vi tri giao hang: dung toa do GPS hien tai cua tai xe neu co,
    // nguoc lai dung toa do moc dinh cua khu vuc giao hang.
    final deliveryLat = _currentLat ?? 16.0682;
    final deliveryLng = _currentLng ?? 108.2124;

    // Chup chu ky thanh chuoi Base64 de gui len backend.
    String? signatureBase64;
    try {
      signatureBase64 = await _signatureKey.currentState?.exportBase64();
    } catch (_) {
      signatureBase64 = null;
    }

    if (signatureBase64 == null || signatureBase64.isEmpty) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Không đọc được chữ ký. Vui lòng ký lại.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
      return;
    }

    final payload = {
      'orderId': widget.trip.orderId,
      'recipientName': receiver,
      'recipientPhone': _phoneController.text.trim(),
      'signatureBase64': signatureBase64,
      'photoUrl': _photoUrl,
      'latitude': deliveryLat,
      'longitude': deliveryLng,
      'notes': _notesController.text.trim().isEmpty
          ? 'Giao hàng thành công đầy đủ theo biên bản'
          : _notesController.text.trim(),
    };

    // 1. Thu gian goi API truc tiep.
    final result = await ApiService.submitPod(
      orderId: widget.trip.orderId,
      recipientName: receiver,
      recipientPhone: _phoneController.text.trim(),
      signatureBase64: signatureBase64,
      photoUrl: _photoUrl ?? '',
      lat: deliveryLat,
      lng: deliveryLng,
      notes: payload['notes'] as String,
    );

    if (!mounted) return;

    if (result.isSuccess) {
      // Doc ma bam do backend tra ve de hien thi len chung chi.
      final data = result.data ?? const <String, dynamic>{};
      final hash = (data['hashSha256'] ?? data['HashSha256'] ?? '').toString();

      setState(() {
        _isSubmitting = false;
        _generatedHashSha256 = hash.isEmpty ? 'Đã xác thực trên máy chủ' : hash;
      });
      return;
    }

    // 2. Khong co mang: luu vao hang doi xu ly offline.
    final item = await SyncQueueService().enqueue(
      actionType: SyncAction.submitEpod,
      payload: payload,
    );

    if (!mounted) return;

    final queued = item.status == SyncItemStatus.pending ||
        item.status == SyncItemStatus.failed;

    setState(() {
      _isSubmitting = false;
      _generatedHashSha256 = queued
          ? 'Đã lưu hàng đợi - sẽ gửi khi có mạng'
          : null;
    });

    if (!queued) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            result.error ?? 'Không gửi được biên bản giao hàng. Vui lòng thử lại.',
          ),
          backgroundColor: VDBusColors.errorText,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_generatedHashSha256 != null) {
      return Scaffold(
        appBar: AppBar(
          title: const Row(
            children: [
              Icon(Icons.verified, color: VDBusColors.primary, size: 22),
              SizedBox(width: 8),
              Text('Chứng Chỉ ePOD'),
            ],
          ),
          automaticallyImplyLeading: false,
        ),
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(20.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Spacer(),
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: VDBusColors.surface,
                    border: Border.all(color: VDBusColors.successText, width: 2),
                    borderRadius: BorderRadius.circular(8),
                    boxShadow: const [
                      BoxShadow(color: VDBusColors.shadowSm, blurRadius: 6, offset: Offset(0, 3)),
                    ],
                  ),
                  child: Column(
                    children: [
                      const Icon(Icons.check_circle, color: VDBusColors.successText, size: 48),
                      const SizedBox(height: 12),
                      const Text(
                        'XÁC NHẬN GIAO HÀNG THÀNH CÔNG',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          color: VDBusColors.successText,
                        ),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 16),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.inventory_2_outlined, size: 16, color: VDBusColors.primary),
                          const SizedBox(width: 6),
                          Text(
                            'Đơn hàng: ${widget.trip.orderCode}',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                              color: VDBusColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.person_outline, size: 16, color: VDBusColors.textSecondary),
                          const SizedBox(width: 6),
                          Text(
                            'Người nhận: ${_receiverController.text}',
                            style: const TextStyle(
                              fontSize: 14,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      const Divider(color: VDBusColors.borderSubtle),
                      const SizedBox(height: 12),
                      const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.fingerprint, size: 16, color: VDBusColors.primary),
                          SizedBox(width: 6),
                          Text(
                            'Mã băm bảo mật toàn vẹn (SHA-256):',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: VDBusColors.textMuted,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: VDBusColors.subtle,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(color: VDBusColors.borderSubtle),
                        ),
                        child: Text(
                          _generatedHashSha256!,
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: VDBusColors.textPrimary,
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ],
                  ),
                ),
                const Spacer(),
                ElevatedButton.icon(
                  onPressed: () {
                    if (widget.onCompleted != null) {
                      widget.onCompleted!();
                    } else if (Navigator.of(context).canPop()) {
                      Navigator.of(context).pop(true);
                    }
                  },
                  icon: const Icon(Icons.home, size: 20),
                  label: const Text('HOÀN TẤT & VỀ TRANG CHỦ'),
                  style: ElevatedButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(Icons.draw, color: VDBusColors.primary, size: 22),
            SizedBox(width: 8),
            Text('Ký Nhận Điện Tử (ePOD)'),
          ],
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Delivery Summary Card
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: VDBusColors.surface,
                  border: Border.all(color: VDBusColors.borderSubtle),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.inventory_2_outlined, size: 18, color: VDBusColors.primary),
                        const SizedBox(width: 6),
                        Text(
                          'Đơn hàng: ${widget.trip.orderCode}',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.bold,
                            color: VDBusColors.textPrimary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        const Icon(Icons.location_on_outlined, size: 16, color: VDBusColors.infoText),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'Điểm giao: ${widget.trip.stops.isNotEmpty ? widget.trip.stops.last.address : 'Chưa xác định điểm giao'}',
                            style: const TextStyle(
                              fontSize: 13,
                              color: VDBusColors.textSecondary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 18),

              // Receiver Full Name Input
              const Row(
                children: [
                  Icon(Icons.person_outline, size: 16, color: VDBusColors.primary),
                  SizedBox(width: 6),
                  Text(
                    'Họ tên người nhận hàng *',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: VDBusColors.textPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _receiverController,
                decoration: InputDecoration(
                  hintText: 'VD: Võ Minh Trí (Thủ kho)',
                  prefixIcon: const Icon(Icons.badge_outlined, size: 20),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),

              const SizedBox(height: 14),

              // Receiver Phone Input
              const Row(
                children: [
                  Icon(Icons.phone_outlined, size: 16, color: VDBusColors.primary),
                  SizedBox(width: 6),
                  Text(
                    'Số điện thoại người nhận',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: VDBusColors.textPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                decoration: InputDecoration(
                  hintText: 'VD: 0905333444',
                  prefixIcon: const Icon(Icons.phone_iphone, size: 20),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),

              const SizedBox(height: 18),

              // Interactive Signature Pad
              const Row(
                children: [
                  Icon(Icons.gesture, size: 16, color: VDBusColors.primary),
                  SizedBox(width: 6),
                  Text(
                    'Chữ ký điện tử người nhận *',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: VDBusColors.textPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SignaturePad(
                key: _signatureKey,
                onSignatureChanged: (hasSig) {
                  setState(() {
                    _hasSignature = hasSig;
                  });
                },
              ),

              const SizedBox(height: 14),

              // Trang thai anh that (chua co camera/upload thi khong gia nhan da chup)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: VDBusColors.subtle,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: VDBusColors.borderSubtle),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.camera_alt_outlined, color: VDBusColors.textSecondary, size: 20),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _photoUrl == null
                            ? 'Chưa có ảnh chứng từ / kiện hàng'
                            : 'Ảnh chứng từ đã đính kèm',
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: VDBusColors.textPrimary,
                        ),
                      ),
                    ),
                    Icon(
                      _photoUrl == null ? Icons.info_outline : Icons.check_circle,
                      color: _photoUrl == null ? VDBusColors.textSecondary : VDBusColors.successText,
                      size: 18,
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 14),

              // Delivery Notes
              const Row(
                children: [
                  Icon(Icons.note_alt_outlined, size: 16, color: VDBusColors.primary),
                  SizedBox(width: 6),
                  Text(
                    'Ghi chú tình trạng hàng hóa',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: VDBusColors.textPrimary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _notesController,
                decoration: InputDecoration(
                  hintText: 'VD: Hàng nguyên đai kiện, đầy đủ niêm phong chì',
                  prefixIcon: const Icon(Icons.edit_note, size: 20),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(6)),
                ),
              ),

              const SizedBox(height: 24),

              // Submit Button >= 48dp
              ElevatedButton.icon(
                onPressed: _isSubmitting ? null : _submitEpod,
                icon: const Icon(Icons.verified, size: 20),
                label: _isSubmitting
                    ? const SizedBox(
                        height: 20,
                        width: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: VDBusColors.textInverse,
                        ),
                      )
                    : const Text('XÁC NHẬN GIAO HÀNG (ePOD)'),
                style: ElevatedButton.styleFrom(
                  minimumSize: const Size.fromHeight(50),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
