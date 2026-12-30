import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiException implements Exception {
  final String message;
  final int statusCode;
  final String? code;

  ApiException(this.message, {this.statusCode = 500, this.code});

  @override
  String toString() => message;
}

class ApiClient {
  static const String baseUrl = 'https://vnd-tech-billing-api.onrender.com/api/v1';
  static const String _tokenKey = 'vnd_cloud_token';
  static const String _businessKey = 'vnd_cloud_business';

  static Future<String?> getToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_tokenKey);
  }

  static Future<Map<String, dynamic>?> getSavedBusiness() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_businessKey);
    if (raw == null || raw.isEmpty) return null;
    return jsonDecode(raw) as Map<String, dynamic>;
  }

  static Future<void> saveSession(String token, Map<String, dynamic> business) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, token);
    await prefs.setString(_businessKey, jsonEncode(business));
  }

  static Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
    await prefs.remove(_businessKey);
  }

  static Future<dynamic> request(
    String endpoint, {
    String method = 'GET',
    Map<String, dynamic>? body,
  }) async {
    final token = await getToken();
    final headers = <String, String>{
      'Content-Type': 'application/json',
    };
    if (token != null && token.isNotEmpty) {
      headers['Authorization'] = 'Bearer $token';
    }

    final path = endpoint.startsWith('/') ? endpoint : '/$endpoint';
    final uri = Uri.parse('$baseUrl$path');

    late http.Response res;
    switch (method.toUpperCase()) {
      case 'POST':
        res = await http.post(uri, headers: headers, body: jsonEncode(body ?? {}));
        break;
      case 'PUT':
        res = await http.put(uri, headers: headers, body: jsonEncode(body ?? {}));
        break;
      case 'PATCH':
        res = await http.patch(uri, headers: headers, body: jsonEncode(body ?? {}));
        break;
      case 'DELETE':
        res = await http.delete(uri, headers: headers);
        break;
      default:
        res = await http.get(uri, headers: headers);
    }

    final decoded = res.body.isNotEmpty ? jsonDecode(res.body) : {};
    if (res.statusCode < 200 || res.statusCode >= 300) {
      final msg = decoded is Map ? (decoded['error']?.toString() ?? 'Request failed') : 'Request failed';
      final code = decoded is Map ? decoded['code']?.toString() : null;
      throw ApiException(msg, statusCode: res.statusCode, code: code);
    }

    if (decoded is Map && decoded.containsKey('data')) {
      return decoded['data'];
    }
    return decoded;
  }

  static Future<Map<String, dynamic>> login(String email, String password) async {
    final res = await request('/auth/login', method: 'POST', body: {
      'email': email.trim(),
      'password': password,
    }) as Map<String, dynamic>;
    await saveSession(res['token'] as String, res['business'] as Map<String, dynamic>);
    return res;
  }

  static Future<Map<String, dynamic>> register({
    required String name,
    required String email,
    required String password,
    required String phone,
    String? gstin,
    String? address,
  }) async {
    final res = await request('/auth/register', method: 'POST', body: {
      'name': name.trim(),
      'email': email.trim(),
      'password': password,
      'phone': phone.trim(),
      if (gstin != null && gstin.trim().isNotEmpty) 'gstin': gstin.trim().toUpperCase(),
      if (address != null && address.trim().isNotEmpty) 'address': address.trim(),
    }) as Map<String, dynamic>;
    await saveSession(res['token'] as String, res['business'] as Map<String, dynamic>);
    return res;
  }

  static Future<Map<String, dynamic>> getSubscriptionStatus() async {
    final res = await request('/subscription/status') as Map<String, dynamic>;
    return (res['subscription'] as Map<String, dynamic>?) ?? res;
  }

  static Future<Map<String, dynamic>> getDashboardMetrics() async {
    final res = await request('/dashboard');
    return (res as Map<String, dynamic>?) ?? {};
  }

  static Future<List<dynamic>> getProducts() async {
    final res = await request('/products');
    if (res is List) return res;
    if (res is Map && res['products'] is List) return res['products'] as List;
    return [];
  }

  static Future<void> createProduct(Map<String, dynamic> product) async {
    await request('/products', method: 'POST', body: product);
  }

  static Future<List<dynamic>> getInvoices() async {
    final res = await request('/invoices?limit=50');
    if (res is List) return res;
    if (res is Map && res['invoices'] is List) return res['invoices'] as List;
    return [];
  }

  static Future<Map<String, dynamic>> createInvoice(Map<String, dynamic> invoice) async {
    final res = await request('/invoices', method: 'POST', body: invoice);
    return (res as Map<String, dynamic>?) ?? {};
  }

  static Future<List<dynamic>> adminListBusinesses() async {
    final res = await request('/admin/businesses') as Map<String, dynamic>;
    return (res['businesses'] as List?) ?? [];
  }

  static Future<void> adminCreateCompany(Map<String, dynamic> payload) async {
    await request('/admin/businesses', method: 'POST', body: payload);
  }

  static Future<void> adminUpdatePlan(String businessId, Map<String, dynamic> payload) async {
    await request('/admin/businesses/$businessId/plan', method: 'PATCH', body: payload);
  }

  static Future<List<dynamic>> adminListUsers(String businessId) async {
    final res = await request('/admin/businesses/$businessId/users') as Map<String, dynamic>;
    return (res['users'] as List?) ?? [];
  }

  static Future<void> adminCreateUser(String businessId, Map<String, dynamic> payload) async {
    await request('/admin/businesses/$businessId/users', method: 'POST', body: payload);
  }

  static Future<List<dynamic>> adminListUserGroups() async {
    final res = await request('/admin/user-groups') as Map<String, dynamic>;
    return (res['groups'] as List?) ?? [];
  }

  static Future<void> adminCreateUserGroup(Map<String, dynamic> payload) async {
    await request('/admin/user-groups', method: 'POST', body: payload);
  }
}
