import 'dart:convert';
import 'package:crypto/crypto.dart';
import 'package:flutter/material.dart';

import '../core/sync/sync_queue.dart';
import '../core/theme/theme.dart';
import '../services/api_service.dart';
import '../widgets/signature_pad.dart';

/// Màn hình Kiểm tra an toàn trước chuyến (Pre-trip Inspection).
///
/// Đồng bộ 2 chiều với Backend Fleet Checklist API (`/api/v1/fleet/checklists`)
/// và hỗ trợ hàng đợi offline-first (`SyncQueueService`) khi mất kết nối.
class PreTripChecklistScreen extends StatefulWidget {
  final String vehiclePlate;
  final String? vehicleId;
  final String? tripId;

  const PreTripChecklistScreen({
    super.key,
    required this.vehiclePlate,
    this.vehicleId,
    this.tripId,
  });

  @override
  State<PreTripChecklistScreen> createState() => _PreTripChecklistScreenState();
}

class _PreTripChecklistScreenState extends State<PreTripChecklistScreen> {
  final GlobalKey<SignaturePadState> _signatureKey = GlobalKey<SignaturePadState>();

  bool _loading = true;
  bool _submitting = false;
  bool _hasSignature = false;
  String? _error;

  String? _checklistId;
  String _checklistStatus = 'NotStarted';
  List<Map<String, dynamic>> _items = [];
  int _totalItems = 0;
  int _passedItems = 0;
  int _failedItems = 0;
  double _completionPercent = 0;

  static const List<Map<String, dynamic>> _defaultItemsSpec = [
    {
      'itemCode': 'CK-TPMS',
      'title': 'Áp suất lốp xe (TPMS 6 bánh)',
      'category': 'Tires',
      'isCritical': true,
      'note': 'Kiểm tra áp suất tiêu chuẩn 110 - 118 PSI',
    },
    {
      'itemCode': 'CK-FUEL',
      'title': 'Dầu Diesel và mức dầu bôi trơn',
      'category': 'Safety',
      'isCritical': true,
      'note': 'Đảm bảo đủ nhiên liệu và không rò rỉ dầu nhớt',
    },
    {
      'itemCode': 'CK-BRAKE',
      'title': 'Hệ thống phanh khí nén & ABS',
      'category': 'Brakes',
      'isCritical': true,
      'note': 'Áp suất hơi đạt 8.0 - 9.0 bar, không báo lỗi ABS',
    },
    {
      'itemCode': 'CK-REEFER',
      'title': 'Hệ thống máy lạnh thùng đông',
      'category': 'Safety',
      'isCritical': false,
      'note': 'Kiểm tra máy nén và cảm biến nhiệt độ thùng hàng',
    },
    {
      'itemCode': 'CK-DOCS',
      'title': 'Giấy tờ xe & Phù hiệu xe tải',
      'category': 'Documents',
      'isCritical': true,
      'note': 'Đăng kiểm, Bảo hiểm TNDS và Phù hiệu còn hiệu lực',
    },
  ];

  @override
  void initState() {
    super.initState();
    _loadChecklist();
  }

  Future<void> _loadChecklist() async {
    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final lists = await ApiService.getVehicleChecklists(checklistType: 'PreTrip');
      Map<String, dynamic>? active;

      if (lists.isNotEmpty) {
        active = lists.firstWhere(
          (c) {
            final st = c['status']?.toString() ?? '';
            return st == 'NotStarted' || st == 'InProgress' || st == '1' || st == '2';
          },
          orElse: () => lists.first,
        );
      } else {
        final vid = widget.vehicleId ?? await ApiService.getVehicleId();
        final plate = widget.vehiclePlate.isNotEmpty
            ? widget.vehiclePlate
            : (await ApiService.getVehicleLicensePlate() ?? '');
        if (vid != null && vid.isNotEmpty) {
          active = await ApiService.createChecklist(
            vehicleId: vid,
            licensePlate: plate,
            tripId: widget.tripId,
            checklistType: 'PreTrip',
          );
          if (active != null && active['id'] != null) {
            final cid = active['id'].toString();
            for (final spec in _defaultItemsSpec) {
              await ApiService.addChecklistItem(
                cid,
                itemCode: spec['itemCode'] as String,
                title: spec['title'] as String,
                category: spec['category'] as String,
                isPassed: false,
                isCritical: spec['isCritical'] == true,
                note: spec['note'] as String,
              );
            }
          }
        }
      }

      if (active != null && active['id'] != null) {
        final cid = active['id'].toString();
        final items = await ApiService.getChecklistItems(cid);
        if (!mounted) return;
        setState(() {
          _checklistId = cid;
          _checklistStatus = active?['status']?.toString() ?? 'NotStarted';
          _items = items.map((e) => Map<String, dynamic>.from(e)).toList();
          _recalculateFromItems(
            serverTotal: (active?['totalItems'] as num?)?.toInt(),
            serverPassed: (active?['passedItems'] as num?)?.toInt(),
            serverFailed: (active?['failedItems'] as num?)?.toInt(),
            serverPercent: (active?['completionPercent'] as num?)?.toDouble(),
          );
          _loading = false;
        });
        return;
      }

      if (!mounted) return;
      setState(() {
        _error = 'Chưa tải được phiếu kiểm tra từ máy chủ. Kiểm tra kết nối hoặc tạo phiếu mới.';
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = 'Không thể tải danh sách kiểm tra: $e';
        _loading = false;
      });
    }
  }

  Future<void> _createNewChecklist() async {
    final vid = widget.vehicleId ?? await ApiService.getVehicleId();
    if (vid == null || vid.isEmpty) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Không xác định được phương tiện gắn cho tài xế.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    final created = await ApiService.createChecklist(
      vehicleId: vid,
      licensePlate: widget.vehiclePlate,
      tripId: widget.tripId,
      checklistType: 'PreTrip',
    );

    if (created != null && created['id'] != null) {
      final cid = created['id'].toString();
      for (final spec in _defaultItemsSpec) {
        await ApiService.addChecklistItem(
          cid,
          itemCode: spec['itemCode'] as String,
          title: spec['title'] as String,
          category: spec['category'] as String,
          isPassed: false,
          isCritical: spec['isCritical'] == true,
          note: spec['note'] as String,
        );
      }
      await _loadChecklist();
    } else {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'Tạo phiếu kiểm tra mới thất bại.';
      });
    }
  }

  void _recalculateFromItems({
    int? serverTotal,
    int? serverPassed,
    int? serverFailed,
    double? serverPercent,
  }) {
    if (_items.isNotEmpty) {
      final total = _items.length;
      final passed = _items.where((i) => i['isPassed'] == true).length;
      final failed = total - passed;
      _totalItems = total;
      _passedItems = passed;
      _failedItems = failed;
      _completionPercent = total > 0 ? (passed / total) * 100.0 : 0.0;
    } else {
      _totalItems = serverTotal ?? 0;
      _passedItems = serverPassed ?? 0;
      _failedItems = serverFailed ?? 0;
      _completionPercent = serverPercent ?? 0.0;
    }
  }

  Future<void> _toggleItem(int index, bool value) async {
    final cid = _checklistId;
    if (cid == null || index < 0 || index >= _items.length) return;
    final item = _items[index];
    final itemId = item['id']?.toString();
    if (itemId == null || itemId.isEmpty) return;

    setState(() {
      _items[index] = {...item, 'isPassed': value};
      _recalculateFromItems();
    });

    final res = await ApiService.updateChecklistItem(cid, itemId, value);
    if (!mounted) return;

    if (res.isSuccess && res.data != null) {
      final data = res.data!;
      setState(() {
        if (data['totalItems'] is num) {
          _totalItems = (data['totalItems'] as num).toInt();
        }
        if (data['passedItems'] is num) {
          _passedItems = (data['passedItems'] as num).toInt();
        }
        if (data['failedItems'] is num) {
          _failedItems = (data['failedItems'] as num).toInt();
        }
        if (data['completionPercent'] is num) {
          _completionPercent = (data['completionPercent'] as num).toDouble();
        }
      });
    } else if (res.statusCode == null) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.updateChecklistItem,
        payload: {
          'checklistId': cid,
          'itemId': itemId,
          'isPassed': value,
        },
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Mất kết nối — đã lưu hạng mục vào hàng đợi đồng bộ.'),
          backgroundColor: VDBusColors.amberAction,
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.error ?? 'Cập nhật mục kiểm tra thất bại.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
    }
  }

  Future<void> _submitChecklist() async {
    final cid = _checklistId;
    if (cid == null) return;

    if (!_hasSignature) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Vui lòng ký tên xác nhận của tài xế trước khi hoàn tất.'),
          backgroundColor: VDBusColors.warningText,
        ),
      );
      return;
    }

    setState(() => _submitting = true);

    final sigBase64 = await _signatureKey.currentState?.exportBase64() ?? '';
    final signatureHash = sigBase64.isNotEmpty
        ? sha256.convert(utf8.encode(sigBase64)).toString()
        : '';

    final res = await ApiService.completeChecklist(
      cid,
      driverSignatureHash: signatureHash,
    );

    if (!mounted) return;
    setState(() => _submitting = false);

    if (res.isSuccess) {
      final data = res.data ?? const {};
      final total = (data['totalItems'] as num?)?.toInt() ?? _totalItems;
      final passed = (data['passedItems'] as num?)?.toInt() ?? _passedItems;
      final failed = (data['failedItems'] as num?)?.toInt() ?? _failedItems;
      final percent = (data['completionPercent'] as num?)?.toDouble() ?? _completionPercent;
      final status = data['status']?.toString() ?? (failed > 0 ? 'Failed' : 'Passed');

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Đã lưu kiểm tra xe ${widget.vehiclePlate}: $passed/$total hạng mục đạt (${percent.toStringAsFixed(0)}%).',
          ),
          backgroundColor: failed == 0 ? VDBusColors.successText : VDBusColors.warningText,
        ),
      );
      Navigator.of(context).pop({
        'passed': failed == 0 && status != 'Failed',
        'status': status,
        'completionPercent': percent,
        'passedItems': passed,
        'totalItems': total,
        'failedItems': failed,
      });
    } else if (res.statusCode == null) {
      await SyncQueueService().enqueue(
        actionType: SyncAction.completeChecklist,
        payload: {
          'checklistId': cid,
          'driverSignatureHash': signatureHash,
        },
      );
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Ngoại tuyến — đã xếp hàng đồng bộ xác nhận kiểm tra xe.'),
          backgroundColor: VDBusColors.amberAction,
        ),
      );
      Navigator.of(context).pop({
        'passed': _failedItems == 0,
        'status': _failedItems == 0 ? 'Passed' : 'Failed',
        'completionPercent': _completionPercent,
        'passedItems': _passedItems,
        'totalItems': _totalItems,
        'failedItems': _failedItems,
      });
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.error ?? 'Không thể hoàn tất phiếu kiểm tra.'),
          backgroundColor: VDBusColors.errorText,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final allPassed = _totalItems > 0 && _failedItems == 0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Kiểm tra xe trước chuyến'),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_task),
            tooltip: 'Tạo phiếu kiểm tra mới',
            onPressed: _loading ? null : _createNewChecklist,
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: 'Tải lại',
            onPressed: _loading ? null : _loadChecklist,
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(VDBusSpace.lg),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.error_outline, size: 40, color: VDBusColors.errorText),
                        const SizedBox(height: 12),
                        Text(
                          _error!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: VDBusColors.textSecondary),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton.icon(
                          onPressed: _loadChecklist,
                          icon: const Icon(Icons.refresh),
                          label: const Text('THỬ LẠI'),
                        ),
                      ],
                    ),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.all(VDBusSpace.lg),
                  children: [
                    // Summary Card
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: allPassed ? VDBusColors.successBg : VDBusColors.surface,
                        border: Border.all(
                          color: allPassed ? VDBusColors.successText : VDBusColors.borderDefault,
                        ),
                        borderRadius: BorderRadius.circular(VDBusRadius.md),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Xe: ${widget.vehiclePlate}',
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.bold,
                                  color: VDBusColors.textPrimary,
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  color: allPassed ? VDBusColors.surface : VDBusColors.warningBg,
                                  border: Border.all(
                                    color: allPassed ? VDBusColors.successText : VDBusColors.warningText,
                                  ),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  allPassed
                                      ? 'ĐẠT ${_completionPercent.toStringAsFixed(0)}%'
                                      : '${_completionPercent.toStringAsFixed(0)}% ($_checklistStatus)',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    color: allPassed ? VDBusColors.successText : VDBusColors.warningText,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          LinearProgressIndicator(
                            value: (_completionPercent / 100.0).clamp(0.0, 1.0),
                            minHeight: 8,
                            borderRadius: BorderRadius.circular(4),
                            color: allPassed ? VDBusColors.successText : VDBusColors.primary,
                            backgroundColor: VDBusColors.subtle,
                          ),
                          const SizedBox(height: 10),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Đạt: $_passedItems / $_totalItems hạng mục',
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: VDBusColors.successText,
                                ),
                              ),
                              Text(
                                'Chưa đạt: $_failedItems',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: _failedItems > 0 ? VDBusColors.errorText : VDBusColors.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    const Text(
                      'Hạng mục kiểm tra kỹ thuật',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),

                    if (_items.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: VDBusColors.surface,
                          border: Border.all(color: VDBusColors.borderSubtle),
                          borderRadius: BorderRadius.circular(VDBusRadius.sm),
                        ),
                        child: const Text(
                          'Chưa có hạng mục kiểm tra nào trong phiếu này.',
                          style: TextStyle(color: VDBusColors.textSecondary),
                        ),
                      )
                    else
                      ...List.generate(_items.length, (index) {
                        final item = _items[index];
                        final isPassed = item['isPassed'] == true;
                        final isCritical = item['isCritical'] == true;
                        final title = item['title']?.toString() ?? 'Hạng mục ${index + 1}';
                        final category = item['category']?.toString() ?? '';
                        final note = item['note']?.toString() ?? '';

                        return Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: VDBusColors.surface,
                            border: Border.all(
                              color: isPassed ? VDBusColors.successBorder : VDBusColors.borderSubtle,
                            ),
                            borderRadius: BorderRadius.circular(VDBusRadius.sm),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                _iconForCategory(category),
                                color: isPassed ? VDBusColors.successText : VDBusColors.primary,
                                size: 22,
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            title,
                                            style: const TextStyle(
                                              fontSize: 14,
                                              fontWeight: FontWeight.w600,
                                              color: VDBusColors.textPrimary,
                                            ),
                                          ),
                                        ),
                                        if (isCritical)
                                          Container(
                                            margin: const EdgeInsets.only(left: 6),
                                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                            decoration: BoxDecoration(
                                              color: VDBusColors.errorBg,
                                              borderRadius: BorderRadius.circular(4),
                                            ),
                                            child: const Text(
                                              'Bắt buộc',
                                              style: TextStyle(
                                                fontSize: 10,
                                                fontWeight: FontWeight.bold,
                                                color: VDBusColors.errorText,
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                    if (note.isNotEmpty) ...[
                                      const SizedBox(height: 2),
                                      Text(
                                        note,
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: VDBusColors.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              Switch(
                                value: isPassed,
                                onChanged: (val) => _toggleItem(index, val),
                              ),
                            ],
                          ),
                        );
                      }),

                    const SizedBox(height: 16),
                    const Text(
                      'Chữ ký xác nhận của tài xế',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: VDBusColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    SignaturePad(
                      key: _signatureKey,
                      onSignatureChanged: (hasSig) {
                        setState(() => _hasSignature = hasSig);
                      },
                    ),

                    const SizedBox(height: 20),
                    ElevatedButton.icon(
                      onPressed: _submitting ? null : _submitChecklist,
                      icon: _submitting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: VDBusColors.onPrimary),
                            )
                          : const Icon(Icons.check_circle_outline),
                      label: const Text('XÁC NHẬN XE ĐỦ ĐIỀU KIỆN XUẤT BẾN'),
                    ),
                  ],
                ),
    );
  }

  IconData _iconForCategory(String category) {
    switch (category) {
      case 'Tires':
        return Icons.tire_repair;
      case 'Brakes':
        return Icons.settings;
      case 'Lights':
        return Icons.lightbulb_outline;
      case 'Documents':
        return Icons.description_outlined;
      default:
        return Icons.fact_check_outlined;
    }
  }
}
