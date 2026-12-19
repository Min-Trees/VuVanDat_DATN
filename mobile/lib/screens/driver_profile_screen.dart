import 'package:flutter/material.dart';
import '../core/theme/theme.dart';
import '../services/api_service.dart';

/// Man hinh ho so nhan su cua chinh tai xe: hop dong, giay to, phep, luong.
/// Chi doc + gui don nghi phep; khong cho phep tu duyet/staff actions.
class DriverProfileScreen extends StatefulWidget {
  const DriverProfileScreen({super.key, this.driverName});

  final String? driverName;

  @override
  State<DriverProfileScreen> createState() => _DriverProfileScreenState();
}

class _DriverProfileScreenState extends State<DriverProfileScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;

  bool _loading = true;
  List<Map<String, dynamic>> _documents = const [];
  List<Map<String, dynamic>> _contracts = const [];
  List<Map<String, dynamic>> _leaves = const [];
  List<Map<String, dynamic>> _payrolls = const [];
  List<Map<String, dynamic>> _advances = const [];

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
    _loadAll();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    final results = await Future.wait([
      ApiService.getDriverDocuments(),
      ApiService.getDriverContracts(),
      ApiService.getDriverLeaves(),
      ApiService.getDriverPayrolls(),
      ApiService.getDriverAdvances(),
    ]);
    if (!mounted) return;
    setState(() {
      _documents = results[0].cast<Map<String, dynamic>>();
      _contracts = results[1].cast<Map<String, dynamic>>();
      _leaves = results[2].cast<Map<String, dynamic>>();
      _payrolls = results[3].cast<Map<String, dynamic>>();
      _advances = results[4].cast<Map<String, dynamic>>();
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final expiring = _documents.where((d) {
      final days = (d['daysToExpiry'] as num?)?.toInt() ?? 9999;
      return days <= 30;
    }).length;

    return Scaffold(
      backgroundColor: VDBusColors.canvas,
      appBar: AppBar(
        title: Text('Hồ sơ nhân sự${widget.driverName != null ? ' • ${widget.driverName}' : ''}'),
        backgroundColor: VDBusColors.primary,
        foregroundColor: Colors.white,
        actions: [
          IconButton(onPressed: _loadAll, icon: const Icon(Icons.refresh), tooltip: 'Làm mới'),
        ],
        bottom: TabBar(
          controller: _tabs,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: Colors.white,
          isScrollable: true,
          tabs: const [
            Tab(text: 'Giấy tờ'),
            Tab(text: 'Hợp đồng'),
            Tab(text: 'Phép'),
            Tab(text: 'Lương'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabs,
              children: [
                _buildDocuments(expiring),
                _buildContracts(),
                _buildLeaves(),
                _buildPayrolls(),
              ],
            ),
    );
  }

  Widget _buildDocuments(int expiringCount) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (expiringCount > 0)
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: VDBusColors.warning.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text('Có $expiringCount giấy tờ sắp/hết hạn. Vui lòng liên hệ bộ phận nhân sự.',
                style: TextStyle(color: VDBusColors.warning, fontWeight: FontWeight.w600)),
          ),
        if (_documents.isEmpty)
          const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('Chưa có giấy tờ nào được lưu.')))
        else
          ..._documents.map((d) {
            final days = (d['daysToExpiry'] as num?)?.toInt() ?? 0;
            final expired = days < 0;
            final expiringSoon = days >= 0 && days <= 30;
            return Card(
              child: ListTile(
                leading: Icon(
                  expired || expiringSoon ? Icons.warning_amber : Icons.badge_outlined,
                  color: expired ? VDBusColors.errorText : expiringSoon ? VDBusColors.warning : VDBusColors.primary,
                ),
                title: Text(_documentLabel(d['documentType']?.toString() ?? '')),
                subtitle: Text('Số: ${d['documentNumber'] ?? ''}'),
                trailing: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(d['status']?.toString() ?? '', style: TextStyle(
                      color: expired ? VDBusColors.errorText : expiringSoon ? VDBusColors.warning : VDBusColors.success,
                      fontWeight: FontWeight.bold,
                    )),
                    if (d['expiryDateUtc'] != null)
                      Text(_formatDate(d['expiryDateUtc'].toString()), style: const TextStyle(fontSize: 12)),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildContracts() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (_contracts.isEmpty)
          const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('Chưa có hợp đồng lao động.')))
        else
          ..._contracts.map((c) => Card(
                child: ListTile(
                  leading: const Icon(Icons.description_outlined, color: VDBusColors.primary),
                  title: Text(c['contractNumber']?.toString() ?? 'Hợp đồng'),
                  subtitle: Text('${c['contractType'] ?? ''} • Từ ${_formatDate(c['startDateUtc']?.toString() ?? '')}${c['endDateUtc'] != null ? ' đến ${_formatDate(c['endDateUtc'].toString())}' : ''}'),
                  trailing: Text(_money(c['baseSalaryVnd'])),
                ),
              )),
      ],
    );
  }

  Widget _buildLeaves() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Gửi đơn nghỉ phép', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                const SizedBox(height: 12),
                ElevatedButton.icon(
                  onPressed: _openLeaveDialog,
                  icon: const Icon(Icons.add),
                  label: const Text('Tạo đơn phép'),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        if (_leaves.isEmpty)
          const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('Chưa có đơn phép nào.')))
        else
          ..._leaves.map((l) {
            final status = l['status']?.toString() ?? 'Pending';
            return Card(
              child: ListTile(
                leading: Icon(status == 'Approved' ? Icons.check_circle_outline : status == 'Rejected' ? Icons.cancel_outlined : Icons.pending_outlined,
                    color: status == 'Approved' ? VDBusColors.success : status == 'Rejected' ? VDBusColors.errorText : VDBusColors.warning),
                title: Text('${l['leaveType'] ?? ''} • ${l['requestedDays'] ?? ''} ngày'),
                subtitle: Text('${_formatDate(l['startDateUtc']?.toString() ?? '')} → ${_formatDate(l['endDateUtc']?.toString() ?? '')}\n${l['reason'] ?? ''}'),
                isThreeLine: true,
                trailing: Text(status),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildPayrolls() {
    final totalAdvance = _advances.fold<double>(
      0,
      (sum, a) => sum + ((a['amountVnd'] as num?)?.toDouble() ?? 0) -
          ((a['settledAmountVnd'] as num?)?.toDouble() ?? 0),
    );
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: VDBusColors.primary.withValues(alpha: 0.06),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Tạm ứng chưa khấu trừ', style: TextStyle(fontWeight: FontWeight.w600)),
                Text(_money(totalAdvance), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        if (_payrolls.isEmpty)
          const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('Chưa có bảng lương.')))
        else
          ..._payrolls.map((p) => Card(
                child: ListTile(
                  leading: const Icon(Icons.payments_outlined, color: VDBusColors.primary),
                  title: Text('Kỳ ${_formatDate(p['periodStartUtc']?.toString() ?? '')}'),
                  subtitle: Text('Chuyến: ${p['tripCount'] ?? 0} • KM: ${p['totalDistanceKm'] ?? 0}\nKhấu trừ: ${_money(p['deductionAmountVnd'])}'),
                  isThreeLine: true,
                  trailing: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(_money(p['netPayVnd']), style: const TextStyle(fontWeight: FontWeight.bold)),
                      Text(p['status']?.toString() ?? '', style: const TextStyle(fontSize: 12)),
                    ],
                  ),
                ),
              )),
      ],
    );
  }

  Future<void> _openLeaveDialog() async {
    final start = DateTime.now().add(const Duration(days: 1));
    final end = DateTime.now().add(const Duration(days: 3));
    final reasonController = TextEditingController();
    final picked = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Gửi đơn nghỉ phép'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: reasonController, decoration: const InputDecoration(labelText: 'Lý do')),
            const SizedBox(height: 8),
            Align(alignment: Alignment.centerLeft, child: Text('Từ ${_formatDate(start.toIso8601String())} đến ${_formatDate(end.toIso8601String())}')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Hủy')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Gửi')),
        ],
      ),
    );
    if (picked != true || !mounted) return;

    final result = await ApiService.submitLeaveRequest(
      startDate: start,
      endDate: end,
      reason: reasonController.text.trim().isEmpty ? 'Nghỉ phép cá nhân' : reasonController.text.trim(),
    );
    reasonController.dispose();
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(result.isSuccess ? 'Đã gửi đơn phép, chờ duyệt.' : result.error ?? 'Không thể gửi đơn.'),
    ));
    if (result.isSuccess) await _loadAll();
  }

  static String _documentLabel(String type) {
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

  static String _formatDate(String value) {
    final dt = DateTime.tryParse(value);
    if (dt == null) return '';
    return '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')}/${dt.year}';
  }

  static String _money(dynamic value) {
    final amount = (value as num?)?.toDouble() ?? 0;
    final formatted = amount.round().toString().replaceAllMapped(
          RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
          (m) => '${m[1]}.',
        );
    return '$formatted ₫';
  }
}
