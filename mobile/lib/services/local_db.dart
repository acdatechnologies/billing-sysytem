import 'dart:convert';
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

class LocalDb {
  static Database? _db;

  static Future<Database> get database async {
    if (_db != null) return _db!;
    final dbPath = await getDatabasesPath();
    final fullPath = p.join(dbPath, 'vnd_billing_offline.db');
    _db = await openDatabase(
      fullPath,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE products_cache (
            id TEXT PRIMARY KEY,
            business_id TEXT NOT NULL,
            json_data TEXT NOT NULL
          )
        ''');
        await db.execute('''
          CREATE TABLE offline_invoices (
            local_id TEXT PRIMARY KEY,
            business_id TEXT NOT NULL,
            invoice_number TEXT NOT NULL,
            invoice_date TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            grand_total REAL NOT NULL,
            payload_json TEXT NOT NULL,
            is_synced INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
          )
        ''');
      },
    );
    return _db!;
  }

  static Future<void> cacheProducts(String businessId, List<dynamic> products) async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.delete('products_cache', where: 'business_id = ?', whereArgs: [businessId]);
      for (final item in products) {
        final m = item as Map<String, dynamic>;
        final id = (m['id'] ?? m['productId'] ?? '').toString();
        if (id.isEmpty) continue;
        await txn.insert(
          'products_cache',
          {
            'id': '${businessId}_$id',
            'business_id': businessId,
            'json_data': jsonEncode(m),
          },
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }
    });
  }

  static Future<List<dynamic>> getCachedProducts(String businessId) async {
    final db = await database;
    final rows = await db.query(
      'products_cache',
      where: 'business_id = ?',
      whereArgs: [businessId],
    );
    return rows.map((r) => jsonDecode(r['json_data'] as String)).toList();
  }

  static Future<void> saveOfflineInvoice(
    String businessId,
    Map<String, dynamic> payload,
  ) async {
    final db = await database;
    final localId = 'loc_${DateTime.now().millisecondsSinceEpoch}';
    await db.insert('offline_invoices', {
      'local_id': localId,
      'business_id': businessId,
      'invoice_number': payload['invoiceNumber']?.toString() ?? localId,
      'invoice_date': payload['invoiceDate']?.toString() ?? '',
      'customer_name': payload['customerName']?.toString() ?? 'Walk-in Customer',
      'grand_total': (payload['grandTotal'] as num?)?.toDouble() ?? 0.0,
      'payload_json': jsonEncode(payload),
      'is_synced': 0,
      'created_at': DateTime.now().toIso8601String(),
    });
  }

  static Future<List<Map<String, dynamic>>> getPendingInvoices(String businessId) async {
    final db = await database;
    return await db.query(
      'offline_invoices',
      where: 'business_id = ? AND is_synced = 0',
      whereArgs: [businessId],
      orderBy: 'created_at DESC',
    );
  }

  static Future<int> getPendingCount(String businessId) async {
    final db = await database;
    final res = await db.rawQuery(
      'SELECT COUNT(*) as cnt FROM offline_invoices WHERE business_id = ? AND is_synced = 0',
      [businessId],
    );
    return (res.first['cnt'] as int?) ?? 0;
  }

  static Future<void> markSynced(String localId) async {
    final db = await database;
    await db.update(
      'offline_invoices',
      {'is_synced': 1},
      where: 'local_id = ?',
      whereArgs: [localId],
    );
  }
}
