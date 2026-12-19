import 'package:flutter/material.dart';
import '../core/theme/theme.dart';
import '../services/api_service.dart';

class WalletDocument {
  final String title;
  final String docNumber;
  final String issuer;
  final String expiryDate;
  final int daysRemaining;
  final bool isVehicleDoc;

  const WalletDocument({
    required this.title,
    required this.docNumber,
    required this.issuer,
    required this.expiryDate,
    required this.daysRemaining,
    required this.isVehicleDoc,
  });

  /// Chuyen tu DTO cua backend sang model hien thi.
  factory WalletDocument.fromApi(Map<String, dynamic> json) {
    return WalletDocument(
      title: json['title']?.toString() ?? 'Giấy tờ',
      docNumber: json['docNumber']?.toString() ?? '',
      issuer: json['issuer']?.toString() ?? '',
      expiryDate: json['expiryDate']?.toString() ?? '',
      daysRemaining: (json['daysRemaining'] as num?)?.toInt() ?? 0,
      isVehicleDoc: json['isVehicleDoc'] == true,
    );
  }
}

class DocumentWalletScreen extends StatefulWidget {
  final String driverName;
  final String vehiclePlate;

  const DocumentWalletScreen({
    super.key,
    this.driverName = 'Nguyễn Văn Tuấn',
    this.vehiclePlate = '43C-189.24',
  });

  @override
  State<DocumentWalletScreen> createState() => _DocumentWalletScreenState();
}

class _DocumentWalletScreenState extends State<DocumentWalletScreen> {
  List<WalletDocument> _documents = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadDocuments();
  }

  /// Tai ho so phuong tien + GPLX cua tai xe tu backend.
  Future<void> _loadDocuments() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final results = await Future.wait([
        ApiService.getVehicleDocuments(),
        ApiService.getDriverProfile(),
        ApiService.getDriverDocuments(),
      ]);
      final vehicleDocs = (results[0] as List).whereType<Map<String, dynamic>>().toList();
      final profile = results[1] as Map<String, dynamic>?;
      final driverDocs = (results[2] as List).whereType<Map<String, dynamic>>().toList();

      final docs = <WalletDocument>[];

      // Giay to cua tai xe tu bang DriverDocuments (Nguon chuan sau nang cap HR).
      for (final doc in driverDocs) {
        final expiry = DateTime.tryParse(doc['expiryDateUtc']?.toString() ?? '');
        docs.add(WalletDocument(
          title: _driverDocLabel(doc['documentType']?.toString() ?? ''),
          docNumber: doc['documentNumber']?.toString() ?? '',
          issuer: doc['issuedBy']?.toString() ?? '',
          expiryDate: expiry == null
              ? ''
              : '${expiry.year}-${expiry.month.toString().padLeft(2, '0')}-${expiry.day.toString().padLeft(2, '0')}',
          daysRemaining: expiry == null
              ? 9999
              : expiry.difference(DateTime.now()).inDays,
          isVehicleDoc: false,
        ));
      }

      // GPLX tu ho so tai xe chi khi chua co trong DriverDocuments.
      if (profile != null && driverDocs.isEmpty) {
        final licenseExpiry = profile['licenseExpiryDate']?.toString() ?? '';
        final expiry = DateTime.tryParse(licenseExpiry);
        docs.add(
          WalletDocument(
            title: 'Giấy phép lái xe hạng '
                '${profile['licenseClass']?.toString() ?? 'C'}',
            docNumber: profile['licenseNumber']?.toString() ?? '',
            issuer: 'Cơ quan cấp GPLX',
            expiryDate: expiry == null
                ? ''
                : '${expiry.year}-${expiry.month.toString().padLeft(2, '0')}-${expiry.day.toString().padLeft(2, '0')}',
            daysRemaining:
                expiry == null ? 0 : expiry.difference(DateTime.now()).inDays,
            isVehicleDoc: false,
          ),
        );
      }

      // Ho so phuong tien.
      docs.addAll(
        vehicleDocs.map(WalletDocument.fromApi),
      );

      if (!mounted) return;
      setState(() {
        _documents = docs;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Không tải được hồ sơ giấy tờ. Vui lòng kiểm tra kết nối.';
      });
    }
  }

  static String _driverDocLabel(String type) {
    switch (type) {
      case 'IdentityCard':
        return 'CCCD / CMND';
      case 'License':
      case 'DriverLicense':
        return 'Giấy phép lái xe';
      case 'Health':
        return 'Giấy khám sức khỏe';
      case 'Training':
        return 'Chứng chỉ tập huấn';
      default:
        return type.isEmpty ? 'Giấy tờ tài xế' : type;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Row(
          children: [
            Icon(Icons.badge_outlined, color: VDBusColors.primary, size: 22),
            SizedBox(width: 8),
            Text(
              'Ví Giấy tờ Số & Đăng kiểm',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
            ),
          ],
        ),
        backgroundColor: VDBusColors.surface,
        foregroundColor: VDBusColors.textPrimary,
        elevation: 0,
        actions: [
          IconButton(
            tooltip: 'Làm mới',
            onPressed: _loading ? null : _loadDocuments,
            icon: _loading
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.refresh),
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Driver Profile Header Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: VDBusColors.primary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'HỒ SƠ ĐIỆN TỬ TÀI XẾ & PHƯƠNG TIỆN',
                    style: TextStyle(
                      color: VDBusColors.textInverse,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.5,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      const Icon(Icons.person, color: VDBusColors.textInverse, size: 24),
                      const SizedBox(width: 8),
                      Text(
                        widget.driverName,
                        style: const TextStyle(
                          color: VDBusColors.textInverse,
                          fontSize: 20,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      const Icon(Icons.local_shipping_outlined, color: VDBusColors.subtle, size: 18),
                      const SizedBox(width: 6),
                      Text(
                        'Phương tiện gắn liền: ${widget.vehiclePlate}',
                        style: const TextStyle(
                          color: VDBusColors.subtle,
                          fontSize: 14,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: VDBusColors.primaryHover,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.wifi_off, size: 14, color: VDBusColors.textInverse),
                        SizedBox(width: 6),
                        Text(
                          'Chế độ ngoại tuyến: Sẵn sàng xuất trình cho CSGT / TTGT',
                          style: TextStyle(
                            color: VDBusColors.textInverse,
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            Row(
              children: [
                const Icon(Icons.folder_outlined, size: 18, color: VDBusColors.primary),
                const SizedBox(width: 6),
                Text(
                  'Danh mục giấy tờ lưu hành (${_documents.length} hạng mục)',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: VDBusColors.textPrimary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            if (_error != null)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: VDBusColors.errorBg,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: VDBusColors.errorText),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline, size: 18, color: VDBusColors.errorText),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        _error!,
                        style: const TextStyle(
                          fontSize: 12,
                          color: VDBusColors.errorText,
                        ),
                      ),
                    ),
                  ],
                ),
              ),

            if (_loading && _documents.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 32),
                child: Center(child: CircularProgressIndicator()),
              ),

            if (!_loading && _documents.isEmpty && _error == null)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: VDBusColors.subtle,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: VDBusColors.borderSubtle),
                ),
                child: const Text(
                  'Chưa có hồ sơ giấy tờ nào được ghi nhận cho tài xế và phương tiện.',
                  style: TextStyle(fontSize: 13, color: VDBusColors.textSecondary),
                ),
              ),

            ..._documents.map((doc) => _buildDocCard(context, doc)),

            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: VDBusColors.subtle,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: VDBusColors.borderSubtle),
              ),
              child: const Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.info_outline, size: 18, color: VDBusColors.textSecondary),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Lưu ý pháp lý: Cần xuất trình bản gốc hoặc giấy tờ điện tử có giá trị pháp lý theo Nghị định 10/2020/NĐ-CP khi được lực lượng chức năng yêu cầu kiểm tra.',
                      style: TextStyle(
                        fontSize: 12,
                        color: VDBusColors.textSecondary,
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDocCard(BuildContext context, WalletDocument doc) {
    Color badgeBg;
    Color badgeText;
    String badgeLabel;

    if (doc.daysRemaining <= 0) {
      badgeBg = VDBusColors.errorBg;
      badgeText = VDBusColors.errorText;
      badgeLabel = 'Hết hạn';
    } else if (doc.daysRemaining <= 30) {
      badgeBg = VDBusColors.warningBg;
      badgeText = VDBusColors.warningText;
      badgeLabel = 'Sắp hết hạn (${doc.daysRemaining} ngày)';
    } else {
      badgeBg = VDBusColors.successBg;
      badgeText = VDBusColors.successText;
      badgeLabel = 'Hợp lệ';
    }

    IconData cardIcon = doc.isVehicleDoc ? Icons.description_outlined : Icons.badge_outlined;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: VDBusColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: doc.daysRemaining <= 30 ? VDBusColors.warningText : VDBusColors.borderSubtle,
          width: doc.daysRemaining <= 30 ? 1.5 : 1.0,
        ),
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
                    Icon(cardIcon, size: 18, color: VDBusColors.primary),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        doc.title,
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          color: VDBusColors.textPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: badgeBg,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  badgeLabel,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: badgeText,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Số hiệu: ${doc.docNumber}',
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              fontFamily: 'monospace',
              color: VDBusColors.primary,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Cơ quan cấp: ${doc.issuer}',
            style: const TextStyle(
              fontSize: 12,
              color: VDBusColors.textSecondary,
            ),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(Icons.event_outlined, size: 14, color: VDBusColors.textSecondary),
              const SizedBox(width: 4),
              Text(
                'Hiệu lực đến: ${doc.expiryDate}',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                  color: VDBusColors.textPrimary,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
