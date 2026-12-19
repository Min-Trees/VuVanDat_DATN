import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/core/sync/sync_queue.dart';
import 'package:vdbus_driver/screens/document_wallet_screen.dart';
import 'package:vdbus_driver/screens/fuel_entry_screen.dart';
import 'package:vdbus_driver/services/api_service.dart';
import 'test_token.dart';
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('DocumentWalletScreen & FuelEntryScreen Tests', () {
    testWidgets('renders document wallet items and expiration indicators', (WidgetTester tester) async {
      SharedPreferences.setMockInitialValues({
        'vdbus_driver_token': testJwt,
        'vdbus_driver_vehicle_id': 'e1000000-0000-0000-0000-000000000001',
        'vdbus_driver_id': 'd1000000-0000-0000-0000-000000000001',
      });

      // Mock backend: ho so tai xe + ho so phuong tien.
      ApiService.client = MockClient((request) async {
        if (request.url.path.endsWith('/drivers/d1000000-0000-0000-0000-000000000001')) {
          return http.Response(
            jsonEncode({
              'id': 'd1000000-0000-0000-0000-000000000001',
              'fullName': 'Nguyễn Văn Tuấn',
              'licenseNumber': 'GPLX-4301928471',
              'licenseClass': 'FC',
              'licenseExpiryDate': '2029-08-20T00:00:00Z',
              'status': 'Available',
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (request.url.path.endsWith('/maintenance/documents')) {
          return http.Response(
            jsonEncode([
              {
                'id': 'doc-1',
                'vehicleId': 'e1000000-0000-0000-0000-000000000001',
                'documentType': 'InspectionCertificate',
                'documentNumber': 'KD-4301S-19284',
                'issuer': 'Trung tâm Đăng kiểm 43-01S',
                'issuedDateUtc': '2026-05-10T00:00:00Z',
                'expiryDateUtc': DateTime.now().toUtc().add(const Duration(days: 20)).toIso8601String(),
              },
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('[]', 200, headers: {'content-type': 'application/json'});
      });
      addTearDown(() => ApiService.client = http.Client());

      await tester.pumpWidget(
        const MaterialApp(
          home: DocumentWalletScreen(
            driverName: 'Nguyễn Văn Tuấn',
            vehiclePlate: '43C-189.24',
          ),
        ),
      );

      await tester.pumpAndSettle();

      expect(find.text('Ví Giấy tờ Số & Đăng kiểm'), findsOneWidget);
      expect(find.text('Nguyễn Văn Tuấn'), findsOneWidget);
      expect(find.text('Phương tiện gắn liền: 43C-189.24'), findsOneWidget);
      expect(find.text('Giấy phép lái xe hạng FC'), findsOneWidget);
      expect(find.text('Giấy chứng nhận Kiểm định ATKT & BVMT'), findsOneWidget);
      expect(find.textContaining('KD-4301S-19284'), findsOneWidget);
      // Ngay het han nam trong 30 ngay -> canh bao "sap het han".
      expect(find.textContaining('Sắp hết hạn'), findsOneWidget);
    });

    testWidgets('fuel entry form validates and submits', (WidgetTester tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      SharedPreferences.setMockInitialValues({
        'vdbus_driver_token': testJwt,
        'vdbus_driver_vehicle_id': 'e1000000-0000-0000-0000-000000000001',
        'vdbus_driver_id': 'd1000000-0000-0000-0000-000000000001',
      });

      // Backend không phản hồi (mất mạng) -> app phải đưa vào hàng đợi offline.
      ApiService.client = MockClient((request) async {
        throw const SocketException('Network unreachable');
      });
      addTearDown(() => ApiService.client = http.Client());

      final syncQueue = SyncQueueService();
      await syncQueue.init();
      syncQueue.clearQueue();
      syncQueue.setConnectivity(false);

      await tester.pumpWidget(
        const MaterialApp(
          home: FuelEntryScreen(
            vehiclePlate: '43C-189.24',
            driverName: 'Nguyễn Văn Tuấn',
          ),
        ),
      );

      expect(find.text('Ghi Nhận Đổ Xăng Dầu'), findsOneWidget);
      expect(find.textContaining('hóa đơn:'), findsOneWidget);

      final submitBtn = find.text('Xác Nhận Ghi Nhận Nhiên Liệu');
      expect(submitBtn, findsOneWidget);

      await tester.ensureVisible(submitBtn);
      await tester.tap(submitBtn);
      await tester.pumpAndSettle();

      // Không có mạng -> hàng đợi offline giữ lại bản ghi nhiên liệu.
      expect(syncQueue.pendingCount, equals(1));
      expect(
        syncQueue.items.first.actionType,
        equals(SyncAction.recordFuelPurchase),
      );
      expect(find.textContaining('Thành công'), findsOneWidget);
    });
  });
}
