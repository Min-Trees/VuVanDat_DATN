import 'dart:convert';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'location_service.dart';

/// Ket qua mot loi goi API: hoac thanh cong (data) hoac that bai (message).
class ApiResult<T> {
  final T? data;
  final String? error;
  final int? statusCode;

  const ApiResult.success(this.data)
      : error = null,
        statusCode = 200;
  const ApiResult.failure(this.error, {this.statusCode}) : data = null;

  bool get isSuccess => error == null && data != null;
}

class ApiService {
  /// Client HTTP dung chung. Cho phep thay the trong test de khong phu thuoc
  /// mang that (dependency injection cho unit test va hang doi offline).
  static http.Client client = http.Client();

  static const String _configuredBaseUrl = String.fromEnvironment(
    'VDBUS_API_BASE_URL',
    defaultValue: '',
  );

  static String get baseUrl {
    if (_configuredBaseUrl.isNotEmpty) {
      return '${_configuredBaseUrl.replaceAll(RegExp(r'/+$'), '')}/api/v1';
    }
    if (kIsWeb) return 'http://localhost:5000/api/v1';
    try {
      if (Platform.isAndroid) return 'http://10.0.2.2:5000/api/v1';
    } catch (_) {}
    return 'http://localhost:5000/api/v1';
  }

  static final String _tokenKey = 'vdbus_driver_token';
  static final String _refreshTokenKey = 'vdbus_driver_refresh_token';
  static Future<void>? _refreshInFlight;

  static Future<String?> _readRawToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  static Future<String?> _readRefreshToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_refreshTokenKey);
  }

  /// Tra ve token con han; tu dong lam moi JWT neu da het han.
  static Future<String?> getToken() async {
    final token = await _readRawToken();
    if (token != null && !_isTokenExpired(token)) return token;
    await ensureValidToken();
    return _readRawToken();
  }

  static Future<String?> getDriverId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('vdbus_driver_id');
  }

  static Future<String?> getDriverName() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('vdbus_driver_name');
  }

  static Future<String?> getVehicleId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString('vdbus_driver_vehicle_id');
  }

  static Future<void> saveToken(
    String token,
    String fullName,
    String email,
    String role, {
    String? driverId,
    String? vehicleId,
    String? licensePlate,
    String? refreshToken,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await prefs.setString(_refreshTokenKey, refreshToken);
    }
    await prefs.setString('vdbus_driver_name', fullName);
    await prefs.setString('vdbus_driver_email', email);
    await prefs.setString('vdbus_driver_role', role);
    if (driverId != null) await prefs.setString('vdbus_driver_id', driverId);
    if (vehicleId != null) {
      await prefs.setString('vdbus_driver_vehicle_id', vehicleId);
    }
    if (licensePlate != null && licensePlate.isNotEmpty) {
      await prefs.setString('vdbus_driver_vehicle_plate', licensePlate);
    }
  }

  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_refreshTokenKey);
    await prefs.remove('vdbus_driver_name');
    await prefs.remove('vdbus_driver_email');
    await prefs.remove('vdbus_driver_role');
    await prefs.remove('vdbus_driver_id');
    await prefs.remove('vdbus_driver_vehicle_id');
    await prefs.remove('vdbus_driver_vehicle_plate');
  }

  /// Header chuan kem Bearer token (neu co).
  /// Tu dong dang nhap lai khi JWT da het han de khong lam gian doan luong GPS.
  static Future<Map<String, String>> authHeaders() async {
    final token = await getToken();
    return {
      'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };
  }

  /// Kiem tra `exp` cua JWT; neu het han thi goi /auth/refresh de tiep tuc
  /// luong GPS ma khong bat tai xe dang nhap lai. Chi xoa session khi refresh
  /// that bai (refresh token het han / bi thay the).
  /// Giai truong hop chay app tu Android Studio (cai moi / xoa du lieu app /
  /// het han ca refresh token): dam bao luon co phien hop le va vehicleId
  /// de mo duong dong bo telemetry len Web Admin ma khong can thao tac tay.
  static const String defaultDriverEmail = 'driver.tuan@vdbus.vn';
  static const String defaultDriverPassword = 'AdminPassword123!';
  static Future<void>? _autoLoginInFlight;

  static Future<void> ensureDriverSession() async {
    final token = await getToken();
    if (token != null && token.isNotEmpty) return;

    final inFlight = _autoLoginInFlight;
    if (inFlight != null) return inFlight;

    final future = _performAutoLogin();
    _autoLoginInFlight = future;
    try {
      await future;
    } finally {
      _autoLoginInFlight = null;
    }
  }

  static Future<void> _performAutoLogin() async {
    // Mặc định đăng nhập tài xế mẫu đã gán xe 43C-189.24; nếu phiên cũ có
    // email khác thì thử email đó trước rồi mới fallback về tài xế mặc định.
    final prefs = await SharedPreferences.getInstance();
    final savedEmail = (prefs.getString('vdbus_driver_email') ?? '').trim();
    if (savedEmail.isNotEmpty &&
        savedEmail.toLowerCase() != defaultDriverEmail) {
      final res = await login(savedEmail, defaultDriverPassword);
      if (res != null) return;
    }
    await login(defaultDriverEmail, defaultDriverPassword);
  }

  /// Đảm bảo luôn có `vdbus_driver_vehicle_id` trước khi đẩy telemetry.
  /// Nếu driver chưa được gán xe trong DB, fallback sang xe mẫu 43C-189.24.
  static Future<String?> ensureVehicleId() async {
    var vehicleId = await getVehicleId();
    if (vehicleId != null && vehicleId.isNotEmpty) return vehicleId;

    final token = await getToken();
    if (token == null) return null;
    try {
      final res = await client.get(
        Uri.parse('$baseUrl/vehicles'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 15));
      if (res.statusCode != 200) return null;
      final decoded = jsonDecode(res.body);
      final list = decoded is List ? decoded : <dynamic>[];
      Map<String, dynamic>? target;
      for (final item in list.whereType<Map<String, dynamic>>()) {
        final plate = item['licensePlate']?.toString() ?? '';
        if (plate.replaceAll(RegExp(r'[\s.-]'), '') == '43C18924') {
          target = item;
          break;
        }
      }
      target ??= list.whereType<Map<String, dynamic>>().firstOrNull;
      if (target == null) return null;
      vehicleId = target['id']?.toString();
      final plate = target['licensePlate']?.toString();
      final prefs = await SharedPreferences.getInstance();
      if (vehicleId != null && vehicleId.isNotEmpty) {
        await prefs.setString('vdbus_driver_vehicle_id', vehicleId);
      }
      if (plate != null && plate.isNotEmpty) {
        await prefs.setString('vdbus_driver_vehicle_plate', plate);
      }
      return vehicleId;
    } catch (_) {
      return null;
    }
  }

  static Future<void> ensureValidToken() async {
    final token = await _readRawToken();
    if (token != null && !_isTokenExpired(token)) return;

    // Nhieu luong (GPS, sync queue, API khac) co the goi getToken cung luc.
    // Dung chung 1 Future de tranh refresh Concurrent voi cung 1 refresh token
    // (backend rotate refresh token moi lan) -> luong thay 2 that bai/dang xuat.
    final inFlight = _refreshInFlight;
    if (inFlight != null) {
      await inFlight;
      return;
    }
    final future = _performTokenRefresh(token);
    _refreshInFlight = future;
    try {
      await future;
    } finally {
      _refreshInFlight = null;
    }
  }

  static Future<void> _performTokenRefresh(String? expiredToken) async {
    final refreshToken = await _readRefreshToken();
    if (expiredToken == null || refreshToken == null || refreshToken.isEmpty) {
      await clearSession();
      return;
    }
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/auth/refresh'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'accessToken': expiredToken,
          'refreshToken': refreshToken,
        }),
      ).timeout(const Duration(seconds: 15));
      if (res.statusCode != 200) {
        await clearSession();
        return;
      }
      final data = jsonDecode(res.body) as Map<String, dynamic>;
      final newToken = data['accessToken'] as String?;
      final newRefreshToken = data['refreshToken'] as String?;
      if (newToken == null || newToken.isEmpty) {
        await clearSession();
        return;
      }
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, newToken);
      if (newRefreshToken != null && newRefreshToken.isNotEmpty) {
        await prefs.setString(_refreshTokenKey, newRefreshToken);
      }
    } catch (_) {
      // Loi mang tam thoi: giu nguyen session de luong GPS thu lai o lan sau.
    }
  }

  static bool _isTokenExpired(String token) {
    try {
      final parts = token.split('.');
      if (parts.length != 3) return true;
      var payload = parts[1].replaceAll('-', '+').replaceAll('_', '/');
      while (payload.length % 4 != 0) {
        payload += '=';
      }
      final decoded = jsonDecode(utf8.decode(base64.decode(payload))) as Map<String, dynamic>;
      final exp = (decoded['exp'] as num?)?.toDouble();
      if (exp == null) return true;
      return DateTime.now().toUtc().add(const Duration(minutes: 2)).millisecondsSinceEpoch >= exp * 1000;
    } catch (_) {
      return true;
    }
  }

  // ==========================================================================
  // AUTH
  // ==========================================================================

  static Future<Map<String, dynamic>?> login(String email, String password) async {
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'email': email, 'password': password}),
      );

      if (res.statusCode == 200) {
        final data = jsonDecode(res.body) as Map<String, dynamic>;
        final token = data['accessToken'] as String;
        final user = data['user'] as Map<String, dynamic>;

        await saveToken(
          token,
          user['fullName'] ?? 'Tai xe',
          user['email'] ?? email,
          user['role']?.toString() ?? '5',
          driverId: user['id']?.toString(),
          refreshToken: data['refreshToken'] as String?,
        );

        // Backend `LoginResponse.User` khong tra ve `assignedVehicleId` va co the
        // dung `User.Id` khac `Driver.Id`. Resolve ca driverId + vehicleId theo email.
        await resolveDriverVehicle(
          user['id']?.toString(),
          email: user['email']?.toString() ?? email,
        );

        return data;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Lay thong tin xe dang gan cua tai xe (driverId + vehicleId + bien so) va cache lai.
  static Future<void> resolveDriverVehicle(
    String? driverId, {
    String? email,
  }) async {
    final token = await getToken();
    if (token == null) return;

    try {
      Map<String, dynamic>? driver;
      if (driverId != null && driverId.isNotEmpty) {
        final res = await client.get(
          Uri.parse('$baseUrl/drivers/$driverId'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
          },
        );
        if (res.statusCode == 200) {
          driver = jsonDecode(res.body) as Map<String, dynamic>;
        }
      }

      // Fallback: LoginResponse tra User.Id khac Driver.Id -> tim theo email
      if (driver == null) {
        final prefs = await SharedPreferences.getInstance();
        final targetEmail = (email ?? prefs.getString('vdbus_driver_email') ?? '')
            .trim()
            .toLowerCase();
        if (targetEmail.isNotEmpty) {
          final listRes = await client.get(
            Uri.parse('$baseUrl/drivers'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $token',
            },
          );
          if (listRes.statusCode == 200) {
            final decoded = jsonDecode(listRes.body);
            final list = decoded is List
                ? decoded
                : (decoded is Map && decoded['value'] is List
                    ? decoded['value'] as List<dynamic>
                    : const []);
            for (final item in list.whereType<Map<String, dynamic>>()) {
              if (item['email']?.toString().trim().toLowerCase() == targetEmail) {
                driver = item;
                break;
              }
            }
          }
        }
      }

      if (driver == null) return;

      final resolvedDriverId = driver['id']?.toString();
      final vehicleId = driver['assignedVehicleId']?.toString();
      final vehicle = driver['assignedVehicle'];
      final plate = vehicle is Map
          ? vehicle['licensePlate']?.toString()
          : null;

      final prefs = await SharedPreferences.getInstance();
      if (resolvedDriverId != null && resolvedDriverId.isNotEmpty) {
        await prefs.setString('vdbus_driver_id', resolvedDriverId);
      }
      if (vehicleId != null && vehicleId.isNotEmpty) {
        await prefs.setString('vdbus_driver_vehicle_id', vehicleId);
      }
      if (plate != null && plate.isNotEmpty) {
        await prefs.setString('vdbus_driver_vehicle_plate', plate);
      }
    } catch (_) {
      // An toan: van cho phep app chay tiep, chi thieu bien so/xe.
    }
  }

  // ==========================================================================
  // TRIPS
  // ==========================================================================

  static Future<Map<String, dynamic>?> getActiveTrip() async {
    final token = await getToken();
    if (token == null) return null;

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/trips/driver/active'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  static Future<bool> advanceTripStatus(
    String tripId,
    int targetStatus,
    String? reason,
  ) async {
    final token = await getToken();
    if (token == null) return false;

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/trips/$tripId/advance-status'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'targetStatus': targetStatus,
          'reason': reason ?? 'Cap nhat tien do boi tai xe',
        }),
      );

      return res.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  // ==========================================================================
  // TRIP OFFERS - chuyen duoc de xuat cho tai xe
  // ==========================================================================

  /// Danh sach chuyen chua phan cong ma tai xe co the nhan / tu choi.
  ///
  /// Backend chua co endpoint rieng cho driver, nen ta dung tu danh sach
  /// don hang dang cho (`Orders`) loc theo trang thai.
  static Future<List<Map<String, dynamic>>> getTripOffers() async {
    final token = await getToken();
    if (token == null) return const [];

    try {
      final res = await client
          .get(
            Uri.parse('$baseUrl/orders/paged?page=1&pageSize=25'),
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer $token',
            },
          )
          .timeout(const Duration(seconds: 15));

      if (res.statusCode != 200) return const [];

      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is Map && decoded['items'] is List
          ? decoded['items'] as List<dynamic>
          : (decoded is List ? decoded : const []);

      final pending = raw.where((o) {
        if (o is! Map) return false;
        final status = o['status'];
        // Backend OrderStatus: 2=PendingDispatch, 3=Assigned
        if (status is int) return status == 2 || status == 3;
        final s = status?.toString().toLowerCase();
        return s == 'pendingdispatch' || s == 'assigned' || s == '2' || s == '3';
      }).toList();

      return pending
          .whereType<Map<String, dynamic>>()
          .map((o) => _toTripOffer(o))
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Chuyen don hang thanh "trip offer" cho tai xe xem.
  static Map<String, dynamic> _toTripOffer(Map<String, dynamic> order) {
    final customer = order['customer'];
    final customerName = customer is Map
        ? (customer['name'] ?? customer['customerName'] ?? 'Khach hang')
        : 'Khach hang';

    final pickup = order['pickupAddress']?.toString() ?? '';
    final delivery = order['deliveryAddress']?.toString() ?? '';

    return {
      'orderId': order['id'],
      'orderCode': order['orderCode'],
      'customerName': customerName,
      'pickupAddress': pickup,
      'deliveryAddress': delivery,
      'totalWeightKg': (order['totalWeightKg'] as num?)?.toDouble() ?? 0,
      'totalVolumeCbm': (order['totalVolumeCbm'] as num?)?.toDouble() ?? 0,
      'freightAmountVnd': (order['freightAmountVnd'] as num?)?.toDouble() ?? 0,
      'pickupWindowStartUtc': order['pickupWindowStartUtc'],
      'pickupWindowEndUtc': order['pickupWindowEndUtc'],
      'deliveryWindowStartUtc': order['deliveryWindowStartUtc'],
      'deliveryWindowEndUtc': order['deliveryWindowEndUtc'],
      'notes': order['notes'],
      'contactName': order['pickupContactName'],
      'contactPhone': order['pickupContactPhone'],
    };
  }

  /// Tai xe nhan hoac tu choi lenh dieu xe qua endpoint chuan Driver.
  static Future<bool> respondTripOffer({
    required String orderId,
    required bool accepted,
    String? reason,
    String? vehicleId,
    String? driverId,
  }) async {
    final token = await getToken();
    if (token == null || orderId.isEmpty) return false;

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/dispatch/driver-offer/$orderId/respond'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'accepted': accepted,
          'reason': reason ?? (accepted ? 'Tài xế đã nhận lệnh' : 'Tài xế từ chối chuyến'),
        }),
      );
      return res.statusCode == 200 || res.statusCode == 201;
    } catch (_) {
      return false;
    }
  }

  // ==========================================================================
  // FUEL
  // ==========================================================================

  /// Ghi nhan lan mua nhien lieu. Tra ve loi de hien thi cho tai xe.
  static Future<ApiResult<Map<String, dynamic>>> recordFuel(
    Map<String, dynamic> data,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure(
        'Chua dang nhap. Vui long dang nhap lai.',
      );
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/fuel'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(data),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(
        _extractError(res.body),
        statusCode: res.statusCode,
      );
    } catch (e) {
      return ApiResult.failure('Khong the ket noi may chu: $e');
    }
  }

  // ==========================================================================
  // SOS
  // ==========================================================================

  /// Phat tin hieu cap cuu SOS.
  static Future<ApiResult<Map<String, dynamic>>> sendSosEmergency(
    Map<String, dynamic> data,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure(
        'Chua dang nhap. Vui long dang nhap lai.',
      );
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/safety/sos'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(data),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(
        _extractError(res.body),
        statusCode: res.statusCode,
      );
    } catch (e) {
      return ApiResult.failure('Khong the gui SOS: $e');
    }
  }

  // ==========================================================================
  // ePOD
  // ==========================================================================

  /// Gui bien ban giao hang dien tu (ePOD) len backend.
  ///
  /// Backend tu tinh ma bam SHA-256 (`PodService.ComputePodHash`) va tra ve
  /// `PodRecord` da kem `hashSha256`, nen client khong can - va khong nen -
  /// gui hash cua minh.
  static Future<ApiResult<Map<String, dynamic>>> submitPod({
    required String orderId,
    required String recipientName,
    required String recipientPhone,
    required String signatureBase64,
    required String photoUrl,
    required double lat,
    required double lng,
    String? notes,
  }) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure(
        'Chua dang nhap. Vui long dang nhap lai.',
      );
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/pod/submit'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'orderId': orderId,
          'recipientName': recipientName,
          'recipientPhone': recipientPhone,
          'signatureBase64': signatureBase64,
          'photoUrl': photoUrl,
          'latitude': lat,
          'longitude': lng,
          'notes': notes ?? 'Giao hang thanh cong day du theo bien ban',
        }),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(
        _extractError(res.body),
        statusCode: res.statusCode,
      );
    } catch (e) {
      return ApiResult.failure('Khong the gui bien ban giao hang: $e');
    }
  }

  /// Xac thuc toan ven bien ban ePOD (backend kiem tra lai ma bam).
  static Future<ApiResult<Map<String, dynamic>>> verifyPod(String orderId) async {
    try {
      final res = await client.get(
        Uri.parse('$baseUrl/pod/verify/$orderId'),
        headers: {'Content-Type': 'application/json'},
      );

      if (res.statusCode == 200) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(
        _extractError(res.body),
        statusCode: res.statusCode,
      );
    } catch (e) {
      return ApiResult.failure('Khong the xac thuc bien ban: $e');
    }
  }

  // ==========================================================================
  // HOS - trang thai gio lai cua tai xe
  // ==========================================================================

  /// Trang thai gio lai (HOS) hien tai cua tai xe.
  static Future<Map<String, dynamic>?> getDriverHosStatus() async {
    final token = await getToken();
    if (token == null) return null;

    final driverId = await getDriverId();
    if (driverId == null) return null;

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/hos/driver/$driverId'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  // ==========================================================================
  // TELMATICS - trang thai live cua phuong tien
  // ==========================================================================

  /// Telemetry moi nhat cua phuong tien dang gan (nhiet do thung, ap suat lop...).
  static Future<Map<String, dynamic>?> getVehicleLiveTelemetry() async {
    final token = await getToken();
    if (token == null) return null;

    final vehicleId = await getVehicleId();
    if (vehicleId == null) return null;

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/telematics/vehicle/$vehicleId/history'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode != 200) return null;

      final decoded = jsonDecode(res.body);
      if (decoded is! List || decoded.isEmpty) return null;
      final last = decoded.last;
      return last is Map<String, dynamic> ? last : null;
    } catch (_) {
      return null;
    }
  }

  // ==========================================================================
  // TOLLS - phi duong bo VETC / ePass
  // ==========================================================================

  /// Lich su phi duong bo cua phuong tien.
  static Future<List<Map<String, dynamic>>> getTollTransactions() async {
    final token = await getToken();
    if (token == null) return const [];

    // Backend loc theo `licensePlate` (string), khong phai vehicleId.
    final plate = await getVehicleLicensePlate();
    if (plate == null || plate.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/tolls').replace(
        queryParameters: {'licensePlate': plate},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode != 200) return const [];

      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);

      return raw
          .whereType<Map<String, dynamic>>()
          .map((t) => {
            'id': t['id'],
            'transactionCode': t['transactionCode'],
            'stationName': t['stationName'],
            'tollProvider': t['tollProvider'],
            'amountVnd': (t['amountVnd'] as num?)?.toDouble() ?? 0,
            'passedAtUtc': t['passedAtUtc'],
            'isReconciled': t['isReconciled'] == true,
          })
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Bien so xe dang gan (tu token / ho so tai xe).
  static Future<String?> getVehicleLicensePlate() async {
    final prefs = await SharedPreferences.getInstance();
    final cached = prefs.getString('vdbus_driver_vehicle_plate');
    if (cached != null && cached.isNotEmpty) return cached;

    // Thu tai tu thong tin xe gan gan nhat trong backend.
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null) return null;

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/drivers/$driverId'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );
      if (res.statusCode != 200) return null;

      final data = jsonDecode(res.body) as Map<String, dynamic>;
      final vehicle = data['assignedVehicle'];
      final plate = data['licensePlate']?.toString() ??
          (vehicle is Map ? vehicle['licensePlate']?.toString() : null);
      if (plate != null && plate.isNotEmpty) {
        await prefs.setString('vdbus_driver_vehicle_plate', plate);
      }
      return plate;
    } catch (_) {
      return null;
    }
  }

  // ==========================================================================
  // TELMATICS - gui telemetry that tu thiet bi
  // ==========================================================================
  /// Device ID on dinh cho moi lan cai dat, dung de phan biet nguon telemetry.
  static Future<String> getOrCreateDeviceId() async {
    final prefs = await SharedPreferences.getInstance();
    var id = prefs.getString('vdbus_device_id');
    if (id == null || id.isEmpty) {
      id = 'dev-${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}';
      await prefs.setString('vdbus_device_id', id);
    }
    return id;
  }

  /// Throttle dung chung: ba man hinh (cockpit/navigation/main) co the cung goi
  /// [ingestTelemetry]; chi mot payload duoc gui moi [minInterval].
  static DateTime? _lastTelemetryPushAt;

  /// Day du lieu vi tri/telemetry cua tai xe len backend.
  static Future<ApiResult<Map<String, dynamic>>> ingestTelemetry(
    Map<String, dynamic> data, {
    Duration minInterval = const Duration(seconds: 5),
    bool bypassThrottle = false,
  }) async {
    final now = DateTime.now().toUtc();
    if (!bypassThrottle &&
        _lastTelemetryPushAt != null &&
        now.difference(_lastTelemetryPushAt!) < minInterval) {
      return ApiResult.success(<String, dynamic>{
        'ok': true,
        'throttled': true,
      });
    }
    _lastTelemetryPushAt = now;

    // Luong GPS that la nguon duy nhat khi KHONG mo phong. Khi payload da danh
    // dau `isSimulated: true` (nut Mo phong tren app) thi GIU NGUYEN toa do va
    // toc do mo phong, khong de GPS xe dung yen ghi de ve 0 km/h.
    final isSimulated = data['isSimulated'] == true;
    final realGps = isSimulated ? null : LocationService().lastPosition;
    final normalized = realGps != null
        ? {
            ...data,
            'latitude': realGps.latitude,
            'longitude': realGps.longitude,
            'speedKmh': realGps.speed.isFinite && realGps.speed > 0
                ? (realGps.speed * 3.6).round()
                : (LocationService().lastSpeedKmh?.round() ?? 0),
            'headingDegrees': realGps.heading.isFinite ? realGps.heading.round() : 0,
            'isSimulated': false,
            'deviceId': await getOrCreateDeviceId(),
          }
        : {...data, 'deviceId': await getOrCreateDeviceId()};

    final headers = await authHeaders();
    if (!headers.containsKey('Authorization')) {
      return const ApiResult.failure(
        'Chua dang nhap. Vui long dang nhap lai.',
      );
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/telematics/ingest'),
        headers: headers,
        body: jsonEncode(normalized),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(
        _extractError(res.body),
        statusCode: res.statusCode,
      );
    } catch (e) {
      return ApiResult.failure('Khong the gui telemetry: $e');
    }
  }

  // ==========================================================================
  // DOCUMENTS - Vi giay to & ho so phuong tien
  // ==========================================================================

  /// Ho so phuong tien (giay kiem dinh, bao hiem, phu hieu...) cua xe dang gan.
  static Future<List<Map<String, dynamic>>> getVehicleDocuments() async {
    final token = await getToken();
    if (token == null) return const [];

    final vehicleId = await getVehicleId();
    if (vehicleId == null) return const [];

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/maintenance/documents').replace(
          queryParameters: {'vehicleId': vehicleId},
        ),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode != 200) return const [];

      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);

      return raw
          .whereType<Map<String, dynamic>>()
          .map((d) => _toWalletDocument(d))
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Ho so tai xe (GPLX + chung chi...) tu backend.
  static Future<Map<String, dynamic>?> getDriverProfile() async {
    final token = await getToken();
    if (token == null) return null;

    final driverId = await getDriverId();
    if (driverId == null) return null;

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/drivers/$driverId'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode == 200) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Chuyen ho so phuong tien thanh model hien thi tren ví giay to.
  static Map<String, dynamic> _toWalletDocument(Map<String, dynamic> doc) {
    final expiry = doc['expiryDateUtc']?.toString() ?? '';
    final expiryDate = DateTime.tryParse(expiry);

    return {
      'title': _documentTypeLabel(doc['documentType']?.toString() ?? ''),
      'docNumber': doc['documentNumber']?.toString() ?? '',
      'issuer': doc['issuer']?.toString() ?? '',
      'expiryDate': expiryDate == null
          ? ''
          : '${expiryDate.year}-${expiryDate.month.toString().padLeft(2, '0')}-${expiryDate.day.toString().padLeft(2, '0')}',
      'daysRemaining': expiryDate == null
          ? 0
          : expiryDate.difference(DateTime.now()).inDays,
      'isVehicleDoc': true,
      'notes': doc['notes']?.toString() ?? '',
    };
  }

  /// Ten tieng Viet cua loai giay to (DocumentType enum cua backend).
  static String _documentTypeLabel(String type) {
    switch (type) {
      case 'VehicleRegistration':
        return 'Giấy đăng ký xe (Cà-vẹt)';
      case 'InspectionCertificate':
        return 'Giấy chứng nhận Kiểm định ATKT & BVMT';
      case 'CivilLiabilityInsurance':
        return 'Bảo hiểm TNDS bắt buộc chủ xe cơ giới';
      case 'PhysicalDamageInsurance':
        return 'Bảo hiểm vật chất xe (thân vỏ)';
      case 'TransportBadge':
        return 'Phù hiệu xe tải';
      case 'DriverLicense':
        return 'Giấy phép lái xe';
      default:
        return type.isEmpty ? 'Giấy tờ' : type;
    }
  }

  // ==========================================================================
  // CHECKLIST - kiem tra xe truoc/ sau chuyen
  // ==========================================================================

  /// Danh sach checklist (PreTrip/PostTrip) cua phuong tien dang gan.
  static Future<List<Map<String, dynamic>>> getVehicleChecklists({
    String checklistType = 'PreTrip',
  }) async {
    final token = await getToken();
    if (token == null) return const [];

    final vehicleId = await getVehicleId();
    if (vehicleId == null) return const [];

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/fleet/checklists').replace(
          queryParameters: {'vehicleId': vehicleId},
        ),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode != 200) return const [];

      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);

      return raw
          .whereType<Map<String, dynamic>>()
          .where((c) =>
              checklistType.isEmpty ||
              c['checklistType']?.toString() == checklistType)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  /// Chi tiet cac muc kiem tra cua mot checklist.
  static Future<List<Map<String, dynamic>>> getChecklistItems(
    String checklistId,
  ) async {
    final token = await getToken();
    if (token == null) return const [];

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/fleet/checklists/$checklistId/items'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );

      if (res.statusCode != 200) return const [];

      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);

      return raw.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Tao checklist moi cho phuong tien (tai xe bat dau kiem tra truoc chuyen).
  static Future<Map<String, dynamic>?> createChecklist({
    required String vehicleId,
    required String licensePlate,
    String? tripId,
    String checklistType = 'PreTrip',
  }) async {
    final token = await getToken();
    if (token == null) return null;

    final driverId = await getDriverId();

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/fleet/checklists'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'vehicleId': vehicleId,
          'licensePlate': licensePlate,
          'tripId': tripId,
          'driverId': driverId,
          'checklistType': checklistType,
          'status': 2,
          'startedAtUtc': DateTime.now().toUtc().toIso8601String(),
        }),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Them mot muc kiem tra vao checklist (`POST /fleet/checklists/{id}/items`).
  static Future<Map<String, dynamic>?> addChecklistItem(
    String checklistId, {
    required String itemCode,
    required String title,
    required String category,
    bool isPassed = false,
    bool isCritical = false,
    String note = '',
  }) async {
    final token = await getToken();
    if (token == null) return null;

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/fleet/checklists/$checklistId/items'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'itemCode': itemCode,
          'title': title,
          'category': category,
          'isPassed': isPassed,
          'isCritical': isCritical,
          'note': note,
        }),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        return jsonDecode(res.body) as Map<String, dynamic>;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  /// Ghi nhan ket qua pass/fail cho mot muc kiem tra.
  static Future<ApiResult<Map<String, dynamic>>> updateChecklistItem(
    String checklistId,
    String itemId,
    bool isPassed,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final res = await client.put(
        Uri.parse('$baseUrl/fleet/checklists/$checklistId/items/$itemId'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(isPassed),
      );

      if (res.statusCode == 200 || res.statusCode == 204) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the cap nhat muc kiem tra: $e');
    }
  }

  /// Hoan tat checklist (backend tu tinh % dat).
  ///
  /// `FleetController.CompleteChecklist` nhan `[FromBody] string driverSignatureHash`
  /// nen body phai la chuoi JSON thuan.
  static Future<ApiResult<Map<String, dynamic>>> completeChecklist(
    String checklistId, {
    String? driverSignatureHash,
  }) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final res = await client.put(
        Uri.parse('$baseUrl/fleet/checklists/$checklistId/complete'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(driverSignatureHash ?? ''),
      );

      if (res.statusCode == 200 || res.statusCode == 204) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the hoan tat checklist: $e');
    }
  }

  // ==========================================================================
  // DELIVERY INCIDENTS & PACKAGE SCANNING (P1 / P2)
  // ==========================================================================

  /// Bao cao su co van hanh / hang hoa (`POST /delivery/incidents`).
  static Future<ApiResult<Map<String, dynamic>>> reportIncident(
    Map<String, dynamic> payload,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/delivery/incidents'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(payload),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the gui bao cao su co: $e');
    }
  }

  /// Cap nhat thoi diem xe toi diem dung (`PUT /operations/stops/{id}/arrival`).
  static Future<ApiResult<Map<String, dynamic>>> arrivedAtStop(
    String stopId, {
    DateTime? arrivalUtc,
  }) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final timestamp = (arrivalUtc ?? DateTime.now()).toUtc().toIso8601String();
      final res = await client.put(
        Uri.parse('$baseUrl/operations/stops/$stopId/arrival'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(timestamp),
      );

      if (res.statusCode == 200 || res.statusCode == 204) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the cap nhat diem dung: $e');
    }
  }

  /// Quet ma QR / Barcode kien hang (`POST /delivery/package-codes/scan`).
  static Future<ApiResult<Map<String, dynamic>>> scanPackageCode({
    required String codeValue,
    String scanLocation = '',
  }) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }
    final driverId = await getDriverId() ?? '';

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/delivery/package-codes/scan'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'codeValue': codeValue,
          'scannedByUserId': driverId,
          'scanLocation': scanLocation,
        }),
      );

      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the quet ma kien hang: $e');
    }
  }

  /// Cap nhat trang thai van don (`PUT /delivery/waybills/{id}/status`).
  static Future<ApiResult<Map<String, dynamic>>> updateWaybillStatus(
    String waybillId,
    int status,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final res = await client.put(
        Uri.parse('$baseUrl/delivery/waybills/$waybillId/status'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(status),
      );
      if (res.statusCode == 200) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the cap nhat van don: $e');
    }
  }

  /// Tao phieu giao nhan (`POST /delivery/delivery-notes`).
  static Future<ApiResult<Map<String, dynamic>>> createDeliveryNote(
    Map<String, dynamic> note,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/delivery/delivery-notes'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(note),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the tao phieu giao nhan: $e');
    }
  }

  /// Luu chu ky dien tu doc lap (`POST /delivery/signatures`).
  static Future<ApiResult<Map<String, dynamic>>> captureDeliverySignature(
    Map<String, dynamic> signature,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/delivery/signatures'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(signature),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the luu chu ky: $e');
    }
  }

  // ==========================================================================
  // ATTENDANCE, DETENTION, HISTORY, COPILOT & REGULATIONS (P2 §4)
  // ==========================================================================

  /// Danh sach cham cong ca lam viec cua tai xe (`GET /driver-management/attendance`).
  static Future<List<Map<String, dynamic>>> getDriverAttendance() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null) return const [];

    try {
      final res = await client.get(
        Uri.parse('$baseUrl/driver-management/attendance').replace(
          queryParameters: {'driverId': driverId},
        ),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);
      return raw.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Check-in ca lam viec (`POST /driver-management/attendance/check-in`).
  static Future<ApiResult<Map<String, dynamic>>> checkInAttendance({
    String? driverId,
  }) async {
    final token = await getToken();
    final id = driverId ?? await getDriverId();
    if (token == null || id == null || id.isEmpty) {
      return const ApiResult.failure('Thieu thong tin tai xe hoac phien dang nhap.');
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/driver-management/attendance/check-in'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(id),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the check-in ca lam: $e');
    }
  }

  /// Check-out ca lam viec (`POST /driver-management/attendance/check-out`).
  static Future<ApiResult<Map<String, dynamic>>> checkOutAttendance(
    String attendanceId,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/driver-management/attendance/check-out'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(attendanceId),
      );
      if (res.statusCode == 200) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the check-out ca lam: $e');
    }
  }

  /// Lenh dung xe / canh bao qua gio neo bai (`GET /geofences/detention-records`).
  static Future<List<Map<String, dynamic>>> getDetentionRecords({
    String? status,
  }) async {
    final token = await getToken();
    if (token == null) return const [];

    try {
      final uri = Uri.parse('$baseUrl/geofences/detention-records').replace(
        queryParameters: status != null ? {'status': status} : null,
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);
      return raw.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Lich su hanh trinh chuyen (`GET /operations/trip-history`).
  static Future<List<Map<String, dynamic>>> getTripHistory({
    String? tripId,
  }) async {
    final token = await getToken();
    if (token == null) return const [];

    try {
      final uri = Uri.parse('$baseUrl/operations/trip-history').replace(
        queryParameters: tripId != null ? {'tripId': tripId} : null,
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);
      return raw.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Ghi nhat ky hanh trinh (`POST /operations/trip-history`).
  static Future<ApiResult<Map<String, dynamic>>> addTripHistory(
    Map<String, dynamic> history,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/operations/trip-history'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode(history),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the luu nhat ky hanh trinh: $e');
    }
  }

  /// Tro ly AI Copilot hoi dap van hanh (`POST /copilot/query`).
  static Future<ApiResult<Map<String, dynamic>>> queryCopilot(
    String question,
  ) async {
    final token = await getToken();
    if (token == null) {
      return const ApiResult.failure('Chua dang nhap. Vui long dang nhap lai.');
    }
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/copilot/query'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({'question': question}),
      );
      if (res.statusCode == 200) {
        return ApiResult.success(jsonDecode(res.body) as Map<String, dynamic>);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Khong the truy van AI Copilot: $e');
    }
  }

  /// Quy dinh cam tai & giao thong (`GET /regulations`).
  static Future<List<Map<String, dynamic>>> getRegulations() async {
    final token = await getToken();
    if (token == null) return const [];
    try {
      final res = await client.get(
        Uri.parse('$baseUrl/regulations'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final List<dynamic> raw = decoded is List
          ? decoded
          : (decoded is Map && decoded['value'] is List
              ? decoded['value'] as List<dynamic>
              : const []);
      return raw.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  // ==========================================================================
  // TRANSOPS 2-WAY SYNC (DELTA, CHAT, SOS SLA, FUEL HISTORY, PROOF UPLOAD)
  // ==========================================================================

  static Future<Map<String, dynamic>?> getSyncDelta({DateTime? updatedSince, String? tripId}) async {
    final token = await getToken();
    if (token == null) return null;
    try {
      final params = <String, String>{};
      if (updatedSince != null) params['updatedSince'] = updatedSince.toUtc().toIso8601String();
      if (tripId != null && tripId.isNotEmpty) params['tripId'] = tripId;
      final uri = Uri.parse('$baseUrl/transops/sync/delta').replace(queryParameters: params.isEmpty ? null : params);
      final res = await client.get(uri, headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'});
      if (res.statusCode == 200) return jsonDecode(res.body) as Map<String, dynamic>;
      return null;
    } catch (_) {
      return null;
    }
  }

  static Future<List<Map<String, dynamic>>> getTripChat(String tripId) async {
    final token = await getToken();
    if (token == null || tripId.isEmpty) return const [];
    try {
      final res = await client.get(
        Uri.parse('$baseUrl/transops/chat/$tripId'),
        headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'},
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      return decoded is List ? decoded.whereType<Map<String, dynamic>>().toList() : const [];
    } catch (_) {
      return const [];
    }
  }

  static Future<bool> sendTripChat(String tripId, String message, {String? senderName}) async {
    final token = await getToken();
    if (token == null || tripId.isEmpty || message.trim().isEmpty) return false;
    try {
      final res = await client.post(
        Uri.parse('$baseUrl/transops/chat/$tripId'),
        headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'},
        body: jsonEncode({'message': message.trim(), if (senderName != null) 'senderName': senderName}),
      );
      return res.statusCode == 200 || res.statusCode == 201;
    } catch (_) {
      return false;
    }
  }

  static Future<List<Map<String, dynamic>>> getSosList() async {
    final token = await getToken();
    if (token == null) return const [];
    try {
      final res = await client.get(
        Uri.parse('$baseUrl/safety/sos'),
        headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'},
      );
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      return decoded is List ? decoded.whereType<Map<String, dynamic>>().toList() : const [];
    } catch (_) {
      return const [];
    }
  }

  static Future<List<Map<String, dynamic>>> getFuelHistory({String? vehicleId}) async {
    final token = await getToken();
    if (token == null) return const [];
    try {
      final vid = vehicleId ?? await getVehicleId();
      final uri = Uri.parse('$baseUrl/fuel').replace(
        queryParameters: (vid != null && vid.isNotEmpty) ? {'vehicleId': vid} : null,
      );
      final res = await client.get(uri, headers: {'Content-Type': 'application/json', 'Authorization': 'Bearer $token'});
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      return decoded is List ? decoded.whereType<Map<String, dynamic>>().toList() : const [];
    } catch (_) {
      return const [];
    }
  }

  // ==========================================================================
  // HR - HO SO TAI XE (hop dong, giay to, phep, luong) Phu hop role Driver
  // ==========================================================================

  /// Giay to cua chinh tai xe dang dang nhap (tu bang DriverDocuments moi).
  /// Tra ve [] neu backend chua co du lieu / tai xe chua resolve.
  static Future<List<Map<String, dynamic>>> getDriverDocuments() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/hr/documents').replace(
        queryParameters: {'driverId': driverId},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 12));
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final list = decoded is List
          ? decoded
          : (decoded is Map && decoded['items'] is List
              ? decoded['items'] as List<dynamic>
              : const []);
      return list.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Hop dong lao dong cua tai xe.
  static Future<List<Map<String, dynamic>>> getDriverContracts() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/hr/contracts').replace(
        queryParameters: {'driverId': driverId},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 12));
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final list = decoded is List ? decoded : const [];
      return list.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Don nghi phep cua tai xe.
  static Future<List<Map<String, dynamic>>> getDriverLeaves() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/hr/leaves').replace(
        queryParameters: {'driverId': driverId},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 12));
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final list = decoded is List ? decoded : const [];
      return list.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Gui don nghi phep.
  static Future<ApiResult<Map<String, dynamic>>> submitLeaveRequest({
    required DateTime startDate,
    required DateTime endDate,
    required String reason,
    String leaveType = 'Annual',
  }) async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) {
      return const ApiResult.failure('Chưa xác định tài xế. Vui lòng đăng nhập lại.');
    }
    if (!endDate.isAfter(startDate)) {
      return const ApiResult.failure('Ngày kết thúc phải sau ngày bắt đầu.');
    }

    try {
      final res = await client.post(
        Uri.parse('$baseUrl/hr/leaves'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'driverId': driverId,
          'leaveType': leaveType,
          'startDateUtc': startDate.toUtc().toIso8601String(),
          'endDateUtc': endDate.toUtc().toIso8601String(),
          'reason': reason,
        }),
      );
      if (res.statusCode == 200 || res.statusCode == 201) {
        final body = res.body.isEmpty
            ? <String, dynamic>{'ok': true}
            : jsonDecode(res.body) as Map<String, dynamic>;
        return ApiResult.success(body);
      }
      return ApiResult.failure(_extractError(res.body), statusCode: res.statusCode);
    } catch (e) {
      return ApiResult.failure('Không thể gửi đơn phép: $e');
    }
  }

  /// Bang luong cua tai xe (chi doc, khong cho phep tu duyet).
  static Future<List<Map<String, dynamic>>> getDriverPayrolls() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/driver-management/payrolls').replace(
        queryParameters: {'driverId': driverId},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 12));
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final list = decoded is List
          ? decoded
          : (decoded is Map && decoded['items'] is List
              ? decoded['items'] as List<dynamic>
              : const []);
      return list.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  /// Tam ung cua tai xe (de biet so da ung con phu khau tru).
  static Future<List<Map<String, dynamic>>> getDriverAdvances() async {
    final token = await getToken();
    final driverId = await getDriverId();
    if (token == null || driverId == null || driverId.isEmpty) return const [];

    try {
      final uri = Uri.parse('$baseUrl/driver-management/advances').replace(
        queryParameters: {'driverId': driverId},
      );
      final res = await client.get(
        uri,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
      ).timeout(const Duration(seconds: 12));
      if (res.statusCode != 200) return const [];
      final decoded = jsonDecode(res.body);
      final list = decoded is List ? decoded : const [];
      return list.whereType<Map<String, dynamic>>().toList();
    } catch (_) {
      return const [];
    }
  }

  // ==========================================================================
  // Helpers
  // ==========================================================================

  /// Trich thong diep loi tu response body cua backend.
  static String _extractError(String body) {
    if (body.isEmpty) return 'May chu tu choi yeu cau.';
    try {
      final decoded = jsonDecode(body);
      if (decoded is Map) {
        final message = decoded['message'] ??
            decoded['title'] ??
            decoded['error'];
        if (message is String && message.isNotEmpty) return message;
        if (decoded['errors'] is Map) {
          final errors = decoded['errors'] as Map;
          final messages = errors.values
              .expand((e) => e is List ? e : [e])
              .map((e) => e.toString())
              .join('; ');
          if (messages.isNotEmpty) return messages;
        }
      }
    } catch (_) {
      // body khong phai JSON
    }
    return body.length > 200 ? body.substring(0, 200) : body;
  }
}
