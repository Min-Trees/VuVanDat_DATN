import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/screens/trip_offer_screen.dart';
import 'package:vdbus_driver/screens/truck_navigation_screen.dart';
import 'package:vdbus_driver/services/api_service.dart';
import 'test_token.dart';
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('TripOfferScreen loads a real offer from the API and renders it', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    SharedPreferences.setMockInitialValues({
      'vdbus_driver_token': testJwt,
    });

    // Backend trả về 1 đơn hàng đang chờ điều xe/đã gán (OrderStatus: 2=PendingDispatch, 3=Assigned).
    ApiService.client = MockClient((request) async {
      expect(request.url.path, endsWith('/orders/paged'));
      return http.Response(
        jsonEncode({
          'items': [
            {
              'id': '0a000000-0000-0000-0000-000000000009',
              'orderCode': 'ORD-TEST-001',
              'status': 3,
              'customer': {'name': 'Công ty TNHH Minh Phát'},
              'pickupAddress': 'Kho Hòa Khánh, Đà Nẵng',
              'deliveryAddress': 'KCN Dung Quất, Quảng Ngãi',
              'totalWeightKg': 18500.0,
              'totalVolumeCbm': 42.0,
              'freightAmountVnd': 2850000.0,
              'pickupContactName': 'Anh Tuấn',
              'pickupContactPhone': '0905123456',
            },
          ],
          'totalCount': 1,
        }),
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    addTearDown(() => ApiService.client = http.Client());

    bool accepted = false;

    await tester.pumpWidget(
      MaterialApp(
        home: TripOfferScreen(
          onAccept: () {
            accepted = true;
          },
        ),
      ),
    );

    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    // Tiêu đề + cước phí + trọng tải đều lấy từ dữ liệu API.
    expect(find.text('ĐỀ NGHỊ CHUYẾN XE MỚI'), findsOneWidget);
    expect(find.text('2.850.000 đ'), findsOneWidget);
    expect(find.text('18.5 Tấn / 42.0 CBM'), findsOneWidget);
    expect(find.text('Kho Hòa Khánh, Đà Nẵng'), findsOneWidget);
    expect(find.text('KCN Dung Quất, Quảng Ngãi'), findsOneWidget);
    expect(find.textContaining('Công ty TNHH Minh Phát'), findsOneWidget);

    // Nút nhận chuyến vẫn hiển thị.
    expect(find.text('NHẬN CHUYẾN NGAY'), findsOneWidget);
    expect(accepted, isFalse);
  });

  testWidgets('TripOfferScreen shows empty state when no offers are returned', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    SharedPreferences.setMockInitialValues({
      'vdbus_driver_token': testJwt,
    });

    ApiService.client = MockClient((request) async {
      return http.Response(
        '[]',
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    addTearDown(() => ApiService.client = http.Client());

    await tester.pumpWidget(
      MaterialApp(
        home: TripOfferScreen(onAccept: () {}),
      ),
    );

    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    // Trạng thái rỗng: không có đề nghị nào để nhận.
    expect(
      find.text('Hiện chưa có chuyến nào đề nghị cho tài xế.'),
      findsOneWidget,
    );
  });

  testWidgets('TruckNavigationScreen renders banner, speed limit, bottom sheet and fast forward', (WidgetTester tester) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    bool epodTriggered = false;

    await tester.pumpWidget(
      MaterialApp(
        home: TruckNavigationScreen(
          onFinishToEpod: () {
            epodTriggered = true;
          },
        ),
      ),
    );

    // Speed limit and turn banner
    expect(find.text('60'), findsOneWidget);
    expect(find.textContaining('Tiến vào'), findsOneWidget);
    expect(find.textContaining('km'), findsWidgets);

    // Truck alerts
    expect(find.textContaining('BOT Điện Bàn'), findsOneWidget);

    // Bottom sheet
    expect(find.text('ĐIỂM 1: LẤY HÀNG'), findsOneWidget);
    expect(find.text('Kho Thép Hòa Phát Dung Quất'), findsOneWidget);
    expect(find.text('GỌI THỦ KHO'), findsOneWidget);

    // Action buttons
    expect(find.byIcon(Icons.close), findsOneWidget);
    expect(find.byIcon(Icons.warning_amber), findsOneWidget);
    expect(find.byIcon(Icons.fast_forward), findsOneWidget);

    // Tap fast forward
    await tester.tap(find.byIcon(Icons.fast_forward));
    await tester.pump();

    // Callback hoàn tất chuyến chưa được gọi ở bước này.
    expect(epodTriggered, isFalse);
  });
}
