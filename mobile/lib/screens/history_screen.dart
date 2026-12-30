import 'package:flutter/material.dart';
import '../services/api_client.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  bool _loading = true;
  List<dynamic> _invoices = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiClient.getInvoices();
      if (mounted) setState(() => _invoices = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    return RefreshIndicator(
      onRefresh: _load,
      child: _invoices.isEmpty
          ? ListView(
              children: const [
                SizedBox(height: 120),
                Center(child: Text('No invoices found.', style: TextStyle(color: Colors.grey))),
              ],
            )
          : ListView.builder(
              padding: const EdgeInsets.all(12),
              itemCount: _invoices.length,
              itemBuilder: (ctx, i) {
                final inv = _invoices[i] as Map<String, dynamic>;
                final status = inv['status']?.toString() ?? 'ACTIVE';
                final total = (inv['grand_total'] ?? inv['grandTotal'] ?? 0) as num;
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: status == 'CANCELLED'
                          ? Colors.red.shade50
                          : (status == 'PENDING_SYNC' ? Colors.amber.shade50 : Colors.green.shade50),
                      child: Icon(
                        status == 'PENDING_SYNC' ? Icons.cloud_off : Icons.receipt_long,
                        color: status == 'CANCELLED'
                            ? Colors.red
                            : (status == 'PENDING_SYNC' ? Colors.amber.shade800 : Colors.green.shade700),
                      ),
                    ),
                    title: Text(
                      '${inv['invoice_number'] ?? inv['invoiceNumber']} • ${inv['customer_name'] ?? inv['customerName'] ?? 'Walk-in'}',
                      style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                    ),
                    subtitle: Text(
                      status == 'PENDING_SYNC'
                          ? '${inv['invoice_date'] ?? inv['invoiceDate']} • PENDING SYNC'
                          : '${inv['invoice_date'] ?? inv['invoiceDate']} • ${inv['payment_method'] ?? inv['paymentMethod'] ?? 'CASH'}',
                    ),
                    trailing: Text(
                      '₹${total.toStringAsFixed(2)}',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ),
                );
              },
            ),
    );
  }
}
