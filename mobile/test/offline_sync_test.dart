import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:vdbus_driver/core/sync/sync_queue.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('SyncQueueService Offline-First Tests', () {
    late SyncQueueService syncQueue;

    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      syncQueue = SyncQueueService();
      await syncQueue.init();
      syncQueue.clearQueue();
      syncQueue.setConnectivity(false);
    });

    test('generates deterministic idempotency key and enqueues action', () async {
      final payload = {'tripId': 'trip-1', 'amount': 500000};
      final item = await syncQueue.enqueue(
        actionType: SyncAction.submitEpod,
        payload: payload,
      );

      expect(item.id, isNotEmpty);
      expect(item.idempotencyKey, isNotEmpty);
      expect(item.actionType, equals(SyncAction.submitEpod));
      expect(syncQueue.items.length, equals(1));
      expect(syncQueue.pendingCount, equals(1));
    });

    test('retains pending status while offline', () async {
      syncQueue.setConnectivity(false);
      expect(syncQueue.isOnline, isFalse);

      final item1 = await syncQueue.enqueue(
        actionType: SyncAction.recordFuelPurchase,
        payload: {'litres': 100, 'cost': 2200000},
      );
      final item2 = await syncQueue.enqueue(
        actionType: SyncAction.sosEmergencyBroadcast,
        payload: {'lat': 16.0544, 'lng': 108.2022},
      );

      expect(syncQueue.pendingCount, equals(2));
      expect(item1.status, equals(SyncItemStatus.pending));
      expect(item2.status, equals(SyncItemStatus.pending));
    });

    test('persists queue items to SharedPreferences', () async {
      await syncQueue.enqueue(
        actionType: SyncAction.ingestTelemetry,
        payload: {'latitude': 16.0745, 'longitude': 108.163},
      );

      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('vdbus_sync_queue');

      expect(raw, isNotNull);
      expect(raw, contains('INGEST_TELEMATICS'));
    });

    test('reloads persisted queue on init', () async {
      await syncQueue.enqueue(
        actionType: SyncAction.recordFuelPurchase,
        payload: {'litres': 50},
      );

      // Mô phỏng app khởi động lại: nạp lại từ bộ nhớ cục bộ.
      final reloaded = SyncQueueService();
      await reloaded.init();

      expect(reloaded.items.length, equals(1));
      expect(reloaded.items.first.actionType, equals(SyncAction.recordFuelPurchase));
    });

    test('clearSynced removes only successfully synced items', () async {
      final item = await syncQueue.enqueue(
        actionType: SyncAction.recordFuelPurchase,
        payload: {'litres': 50},
      );

      // Chưa đồng bộ được (offline) -> vẫn giữ trong hàng đợi.
      await syncQueue.clearSynced();
      expect(syncQueue.items.length, equals(1));
      expect(item.status, equals(SyncItemStatus.pending));
    });

    test('idempotency key is a stable 32-char hash for action + payload', () {
      final key1 = syncQueue.generateIdempotencyKey(
        SyncAction.recordFuelPurchase,
        {'a': 1},
      );
      final key2 = syncQueue.generateIdempotencyKey(
        SyncAction.recordFuelPurchase,
        {'a': 1},
      );

      expect(key1.length, equals(32));
      expect(key1, isNotEmpty);
      // Cùng hành động + payload trong cùng mili-giây -> cùng khoá.
      expect(key1, equals(key2));

      // Khác hành động -> khác khoá.
      final key3 = syncQueue.generateIdempotencyKey(
        SyncAction.sosEmergencyBroadcast,
        {'a': 1},
      );
      expect(key3, isNot(equals(key1)));
    });
  });
}
