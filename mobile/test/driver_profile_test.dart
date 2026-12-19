import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/screens/driver_profile_screen.dart';
import 'package:vdbus_driver/services/api_service.dart';
import 'test_token.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const driverId = 'd1000000-0000-0000-0000-000000000001';

  setUp(() {
    SharedPreferences.setMockInitialValues({
      'vdbus_driver_token': testJwt,
      'vdbus_driver_id': driverId,
      'vdbus_driver_vehicle_id': 'e1000000-0000-0000-0000-000000000001',
    });
  });

  test('direct getDriverDocuments returns mapped rows', () async {
    ApiService.client = MockClient((request) async {
      return http.Response(
        jsonEncode([
          {
            'id': 'doc-1',
            'documentType': 'License',
            'documentNumber': 'GPLX-1234',
            'status': 'Expiring',
            'daysToExpiry': 20,
            'expiryDateUtc': DateTime.now().toUtc().add(const Duration(days: 20)).toIso8601String(),
          },
        ]),
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    final docs = await ApiService.getDriverDocuments();
    expect(docs, isNotEmpty);
    expect(docs.first['documentType'], 'License');
  });

  testWidgets('DriverProfileScreen renders documents, contracts, leaves and payroll', (tester) async {
    ApiService.client = MockClient((request) async {
      final path = request.url.path;
      if (path.endsWith('/hr/documents')) {
        return http.Response(
          jsonEncode([
            {
              'id': 'doc-1',
              'documentType': 'License',
              'documentNumber': 'GPLX-1234',
              'expiryDateUtc': DateTime.now().toUtc().add(const Duration(days: 20)).toIso8601String(),
              'status': 'Expiring',
              'daysToExpiry': 20,
            },
          ]),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (path.endsWith('/hr/contracts')) {
        return http.Response(
          jsonEncode([
            {
              'id': 'c-1',
              'contractNumber': 'HDLD-2026-00001',
              'contractType': 'Permanent',
              'startDateUtc': '2026-01-01T00:00:00Z',
              'baseSalaryVnd': 12000000,
              'status': 'Active',
            },
          ]),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (path.endsWith('/hr/leaves')) {
        return http.Response(
          jsonEncode([
            {
              'id': 'l-1',
              'leaveType': 'Annual',
              'startDateUtc': '2026-12-25T00:00:00Z',
              'endDateUtc': '2026-12-27T00:00:00Z',
              'requestedDays': 3,
              'reason': 'Nghỉ lễ',
              'status': 'Pending',
            },
          ]),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (path.endsWith('/driver-management/payrolls')) {
        return http.Response(
          jsonEncode([
            {
              'id': 'p-1',
              'periodStartUtc': '2026-11-01T00:00:00Z',
              'grossPayVnd': 15000000,
              'deductionAmountVnd': 2000000,
              'netPayVnd': 13000000,
              'status': 'Approved',
            },
          ]),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (path.endsWith('/driver-management/advances')) {
        return http.Response(
          jsonEncode([
            {'id': 'a-1', 'amountVnd': 2000000, 'settledAmountVnd': 0, 'status': 3},
          ]),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      return http.Response('[]', 200, headers: {'content-type': 'application/json'});
    });

    await tester.pumpWidget(const MaterialApp(home: DriverProfileScreen()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();

    // Tab Giay to (mac dinh)
    expect(find.text('Giấy phép lái xe'), findsOneWidget);
    expect(find.textContaining('Có 1 giấy tờ sắp/hết hạn'), findsOneWidget);

    // Tab Hop dong
    await tester.tap(find.text('Hợp đồng'));
    await tester.pumpAndSettle();
    expect(find.text('HDLD-2026-00001'), findsOneWidget);

    // Tab Phep
    await tester.tap(find.text('Phép'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Nghỉ lễ'), findsOneWidget);

    // Tab Luong
    await tester.tap(find.text('Lương'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Tạm ứng chưa khấu trừ'), findsOneWidget);
    expect(find.textContaining('13.000.000'), findsOneWidget);
  });

  test('submitLeaveRequest posts structured payload', () async {
    Map<String, dynamic>? posted;
    ApiService.client = MockClient((request) async {
      if (request.method == 'POST' && request.url.path.endsWith('/hr/leaves')) {
        posted = jsonDecode(request.body) as Map<String, dynamic>;
        return http.Response(
          jsonEncode({'id': 'new-leave', 'status': 'Pending'}),
          201,
          headers: {'content-type': 'application/json'},
        );
      }
      return http.Response('[]', 200, headers: {'content-type': 'application/json'});
    });

    final start = DateTime(2026, 12, 25, 7);
    final end = DateTime(2026, 12, 27, 17);
    final result = await ApiService.submitLeaveRequest(
      startDate: start,
      endDate: end,
      reason: 'Việc gia đình',
    );

    expect(result.isSuccess, isTrue);
    expect(posted!['driverId'], driverId);
    expect(posted!['leaveType'], 'Annual');
    expect(posted!['reason'], 'Việc gia đình');
    expect(DateTime.parse(posted!['startDateUtc']).isUtc, isTrue);
  });

  test('submitLeaveRequest rejects invalid date range locally', () async {
    final result = await ApiService.submitLeaveRequest(
      startDate: DateTime(2026, 12, 27),
      endDate: DateTime(2026, 12, 25),
      reason: 'Sai',
    );
    expect(result.isSuccess, isFalse);
    expect(result.error, contains('sau ngày bắt đầu'));
  });
}
