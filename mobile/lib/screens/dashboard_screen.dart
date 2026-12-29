import 'package:flutter/material.dart';
import '../services/api_client.dart';

class DashboardScreen extends StatefulWidget {
  final VoidCallback onNewBill;
  const DashboardScreen({super.key, required this.onNewBill});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  bool _loading = true;
  String? _error;
  Map<String, dynamic> _metrics = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final data = await ApiClient.getDashboardMetrics();
      if (mounted) setState(() => _metrics = data);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: Colors.red)),
              const SizedBox(height: 12),
              FilledButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final todaySales = (_metrics['todaySales'] as num?)?.toDouble() ?? 0;
    final todayBills = (_metrics['todayBills'] as num?)?.toInt() ?? 0;
    final totalProducts = (_metrics['totalProducts'] as num?)?.toInt() ?? 0;
    final lowStockCount = (_metrics['lowStockCount'] as num?)?.toInt() ?? 0;
    final recent = (_metrics['recentTransactions'] as List?) ?? [];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 1.5,
            children: [
              _statCard("Today's Sales", '₹${todaySales.toStringAsFixed(0)}', Icons.currency_rupee, Colors.green),
              _statCard("Today's Bills", '$todayBills', Icons.receipt_long, Colors.blue),
              _statCard('Products', '$totalProducts', Icons.inventory_2_outlined, Colors.indigo),
              _statCard('Low Stock', '$lowStockCount', Icons.warning_amber_rounded, Colors.orange),
            ],
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: widget.onNewBill,
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFE11D48),
              padding: const EdgeInsets.symmetric(vertical: 14),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            icon: const Icon(Icons.add_circle_outline),
            label: const Text('Create New Bill', style: TextStyle(fontWeight: FontWeight.bold)),
          ),
          const SizedBox(height: 20),
          const Text(
            'Recent Bills',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          if (recent.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('No recent bills yet.', textAlign: TextAlign.center, style: TextStyle(color: Colors.grey)),
              ),
            )
          else
            ...recent.take(10).map((inv) {
              final m = inv as Map<String, dynamic>;
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFFFE4E6),
                    child: Icon(Icons.receipt, color: Color(0xFFE11D48), size: 20),
                  ),
                  title: Text(m['customer_name']?.toString() ?? 'Walk-in', style: const TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text('${m['invoice_number']} • ${m['invoice_date']}'),
                  trailing: Text(
                    '₹${((m['grand_total'] as num?) ?? 0).toStringAsFixed(2)}',
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }

  Widget _statCard(String title, String value, IconData icon, MaterialColor color) {
    return Card(
      elevation: 1,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(icon, color: color.shade600, size: 22),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
                Text(title, style: const TextStyle(fontSize: 11, color: Colors.grey)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
