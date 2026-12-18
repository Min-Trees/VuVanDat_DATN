import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/core/sync/sync_queue.dart';
import 'package:vdbus_driver/services/api_service.dart';
import 'test_token.dart';
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({
      'vdbus_driver_token': testJwt,
      'vdbus_driver_id': 'd1000000-0000-0000-0000-000000000001',
      'vdbus_driver_vehicle_id': 'e1000000-0000-0000-0000-000000000001',
      'vdbus_driver_vehicle_plate': '43C-189.24',
    });
  });

  tearDown(() {
    ApiService.client = http.Client();
  });

  test('ApiService.reportIncident sends POST /delivery/incidents with GPS and type', () async {
    late http.Request captured;
    ApiService.client = MockClient((request) async {
      captured = request;
      return http.Response(
        jsonEncode({'id': 'inc-1', 'incidentCode': 'SC-20261207-01'}),
        200,
        headers: {'content-type': 'application/json'},
      );
    });

    final res = await ApiService.reportIncident({
      'tripId': 'b1000000-0000-0000-0000-000000000001',
      'type': 'Delay',
      'description': 'Kẹt hầm Hải Vân',
      'latitude': 16.178,
      'longitude': 108.131,
      'photoUrls': 'https://vdbus.vn/inc.jpg',
    });

    expect(res.isSuccess, isTrue);
    expect(captured.method, equals('POST'));
    expect(captured.url.path, endsWith('/delivery/incidents'));
    final body = jsonDecode(captured.body) as Map<String, dynamic>;
    expect(body['type'], equals('Delay'));
    expect(body['latitude'], equals(16.178));
  });

  test('ApiService.arrivedAtStop sends PUT /operations/stops/{id}/arrival with ISO timestamp string', () async {
    late http.Request captured;
    const stopId = '5a000000-0000-0000-0000-000000000002';

    ApiService.client = MockClient((request) async {
      captured = request;
      return http.Response(
        jsonEncode({'id': stopId, 'status': 'Arrived'}),
        200,
        headers: {'content-type': 'application/json'},
      );
    });

    final res = await ApiService.arrivedAtStop(stopId);
    expect(res.isSuccess, isTrue);
    expect(captured.method, equals('PUT'));
    expect(captured.url.path, endsWith('/operations/stops/$stopId/arrival'));
    expect(jsonDecode(captured.body), isA<String>());
  });

  test('ApiService.getTollTransactions queries by licensePlate rather than vehicleId', () async {
    late Uri capturedUri;
    ApiService.client = MockClient((request) async {
      capturedUri = request.url;
      return http.Response(
        jsonEncode([
          {
            'id': '0f000000-0000-0000-0000-000000000001',
            'stationName': 'Trạm BOT Điện Bàn',
            'amountVnd': 76000,
            'isReconciled': true,
          },
        ]),
        200,
        headers: {'content-type': 'application/json'},
      );
    });

    final tolls = await ApiService.getTollTransactions();
    expect(capturedUri.path, endsWith('/tolls'));
    expect(capturedUri.queryParameters['licensePlate'], equals('43C-189.24'));
    expect(tolls.length, equals(1));
    expect(tolls.first['stationName'], equals('Trạm BOT Điện Bàn'));
  });

  test('Driver P2 endpoints: checkIn, checkOut, scanPackageCode, and getDetentionRecords', () async {
    final paths = <String>[];
    ApiService.client = MockClient((request) async {
      paths.add('${request.method} ${request.url.path}');
      if (request.url.path.endsWith('/attendance/check-in')) {
        return http.Response(jsonEncode({'id': 'att-1'}), 200);
      }
      if (request.url.path.endsWith('/attendance/check-out')) {
        return http.Response(jsonEncode({'id': 'att-1', 'workedHours': 8.0}), 200);
      }
      if (request.url.path.endsWith('/package-codes/scan')) {
        return http.Response(jsonEncode({'codeValue': 'PKG-001', 'isScanned': true}), 200);
      }
      if (request.url.path.endsWith('/geofences/detention-records')) {
        return http.Response(jsonEncode([{'id': 'det-1', 'detentionMinutes': 45}]), 200);
      }
      return http.Response('{}', 404);
    });

    final ci = await ApiService.checkInAttendance();
    final co = await ApiService.checkOutAttendance('att-1');
    final scan = await ApiService.scanPackageCode(codeValue: 'PKG-001', scanLocation: 'Đà Nẵng');
    final det = await ApiService.getDetentionRecords();

    expect(ci.isSuccess, isTrue);
    expect(co.isSuccess, isTrue);
    expect(scan.isSuccess, isTrue);
    expect(det.length, equals(1));
    expect(paths, contains('POST /api/v1/driver-management/attendance/check-in'));
    expect(paths, contains('POST /api/v1/driver-management/attendance/check-out'));
    expect(paths, contains('POST /api/v1/delivery/package-codes/scan'));
    expect(paths, contains('GET /api/v1/geofences/detention-records'));
  });

  test('SyncQueueService dispatches incident report and stop arrival on reconnect', () async {
    final dispatched = <String>[];
    ApiService.client = MockClient((request) async {
      dispatched.add('${request.method} ${request.url.path}');
      return http.Response('{"ok":true}', 200);
    });

    final queue = SyncQueueService();
    await queue.init();
    queue.clearQueue();
    queue.setConnectivity(false);

    await queue.enqueue(
      actionType: SyncAction.reportIncident,
      payload: {'type': 'Delay', 'description': 'Kẹt cầu'},
    );
    await queue.enqueue(
      actionType: SyncAction.arrivedAtStop,
      payload: {'stopId': 'stop-99'},
    );
    expect(queue.pendingCount, equals(2));

    queue.setConnectivity(true);
    // Cho flushQueue bat dong bo duoc kich hoat tu setConnectivity(true) hoan tat
    await Future<void>.delayed(const Duration(milliseconds: 100));
    await queue.flushQueue();

    expect(queue.pendingCount, equals(0));
    expect(dispatched, contains('POST /api/v1/delivery/incidents'));
    expect(dispatched, contains('PUT /api/v1/operations/stops/stop-99/arrival'));
  });
}
