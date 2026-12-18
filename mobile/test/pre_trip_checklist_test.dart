import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/screens/pre_trip_checklist_screen.dart';
import 'package:vdbus_driver/services/api_service.dart';
import 'package:vdbus_driver/widgets/signature_pad.dart';
import 'test_token.dart';
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'PreTripChecklistScreen loads checklist items, toggles switch via PUT, signs and completes checklist',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      SharedPreferences.setMockInitialValues({
        'vdbus_driver_token': testJwt,
        'vdbus_driver_vehicle_id': 'e1000000-0000-0000-0000-000000000001',
        'vdbus_driver_vehicle_plate': '43C-189.24',
      });

      const checklistId = 'c0000000-0000-0000-0000-000000000001';
      const item1Id = 'i0000000-0000-0000-0000-000000000001';
      const item2Id = 'i0000000-0000-0000-0000-000000000002';

      bool itemPutCalled = false;
      bool itemPutValue = false;
      bool completeCalled = false;
      String? completeBodyRaw;

      ApiService.client = MockClient((request) async {
        final path = request.url.path;

        if (request.method == 'GET' && path.endsWith('/fleet/checklists')) {
          return http.Response(
            jsonEncode([
              {
                'id': checklistId,
                'vehicleId': 'e1000000-0000-0000-0000-000000000001',
                'licensePlate': '43C-189.24',
                'checklistType': 'PreTrip',
                'status': 'InProgress',
                'totalItems': 2,
                'passedItems': 1,
                'failedItems': 1,
                'completionPercent': 50.0,
              },
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }

        if (request.method == 'GET' &&
            path.endsWith('/fleet/checklists/$checklistId/items')) {
          return http.Response(
            jsonEncode([
              {
                'id': item1Id,
                'checklistId': checklistId,
                'itemCode': 'CK-TPMS',
                'title': 'Áp suất lốp xe (TPMS 6 bánh)',
                'category': 'Tires',
                'isPassed': true,
                'isCritical': true,
                'note': '115 PSI',
              },
              {
                'id': item2Id,
                'checklistId': checklistId,
                'itemCode': 'CK-BRAKE',
                'title': 'Hệ thống phanh khí nén & ABS',
                'category': 'Brakes',
                'isPassed': false,
                'isCritical': true,
                'note': 'Kiểm tra áp suất 8.5 bar',
              },
            ]),
            200,
            headers: {'content-type': 'application/json'},
          );
        }

        if (request.method == 'PUT' &&
            path.endsWith('/fleet/checklists/$checklistId/items/$item2Id')) {
          itemPutCalled = true;
          itemPutValue = jsonDecode(request.body) == true;
          return http.Response(
            jsonEncode({
              'id': checklistId,
              'totalItems': 2,
              'passedItems': 2,
              'failedItems': 0,
              'completionPercent': 100.0,
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }

        if (request.method == 'PUT' &&
            path.endsWith('/fleet/checklists/$checklistId/complete')) {
          completeCalled = true;
          completeBodyRaw = request.body;
          return http.Response(
            jsonEncode({
              'id': checklistId,
              'status': 'Passed',
              'totalItems': 2,
              'passedItems': 2,
              'failedItems': 0,
              'completionPercent': 100.0,
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }

        return http.Response('Not found', 404);
      });
      addTearDown(() => ApiService.client = http.Client());

      await tester.pumpWidget(
        const MaterialApp(
          home: PreTripChecklistScreen(
            vehiclePlate: '43C-189.24',
            vehicleId: 'e1000000-0000-0000-0000-000000000001',
          ),
        ),
      );

      await tester.pumpAndSettle();

      expect(find.text('Áp suất lốp xe (TPMS 6 bánh)'), findsOneWidget);
      expect(find.text('Hệ thống phanh khí nén & ABS'), findsOneWidget);
      expect(find.text('Đạt: 1 / 2 hạng mục'), findsOneWidget);

      // Bật switch ở mục thứ 2 -> gọi PUT .../items/{itemId} với `true`.
      final switches = find.byType(Switch);
      expect(switches, findsNWidgets(2));
      await tester.tap(switches.at(1));
      await tester.pumpAndSettle();

      expect(itemPutCalled, isTrue);
      expect(itemPutValue, isTrue);
      expect(find.text('Đạt: 2 / 2 hạng mục'), findsOneWidget);

      // Ký tay vào SignaturePad rồi nhấn Xác nhận.
      final padFinder = find.byType(SignaturePad);
      await tester.drag(padFinder, const Offset(80, 20));
      await tester.pumpAndSettle();

      final submitBtn = find.text('XÁC NHẬN XE ĐỦ ĐIỀU KIỆN XUẤT BẾN');
      await tester.ensureVisible(submitBtn);
      await tester.tap(submitBtn);
      await tester.pump();
      await tester.runAsync(() async {
        await Future<void>.delayed(const Duration(milliseconds: 300));
      });
      await tester.pumpAndSettle();

      expect(completeCalled, isTrue);
      // Backend completeChecklist nhan [FromBody] string -> phai la chuoi JSON.
      expect(jsonDecode(completeBodyRaw!), isA<String>());
      expect((jsonDecode(completeBodyRaw!) as String).isNotEmpty, isTrue);
    },
  );
}
