import 'package:flutter/material.dart';
import '../services/api_client.dart';

class _CartItem {
  final Map<String, dynamic> product;
  int quantity;
  _CartItem(this.product, this.quantity);
}

class BillingScreen extends StatefulWidget {
  const BillingScreen({super.key});

  @override
  State<BillingScreen> createState() => _BillingScreenState();
}

class _BillingScreenState extends State<BillingScreen> {
  List<dynamic> _products = [];
  final List<_CartItem> _cart = [];
  final _custNameCtrl = TextEditingController(text: 'Walk-in Customer');
  final _custMobileCtrl = TextEditingController();
  final _searchCtrl = TextEditingController();
  String _paymentMethod = 'CASH';
  bool _loading = true;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadProducts();
  }

  @override
  void dispose() {
    _custNameCtrl.dispose();
    _custMobileCtrl.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadProducts() async {
    setState(() => _loading = true);
    try {
      final list = await ApiClient.getProducts();
      if (mounted) setState(() => _products = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _addToCart(Map<String, dynamic> product) {
    final pid = product['id'] ?? product['productId'];
    final idx = _cart.indexWhere((c) => (c.product['id'] ?? c.product['productId']) == pid);
    setState(() {
      if (idx >= 0) {
        _cart[idx].quantity += 1;
      } else {
        _cart.add(_CartItem(product, 1));
      }
    });
  }

  double get _grandTotal {
    double sum = 0;
    for (final item in _cart) {
      final price = ((item.product['selling_price'] ?? item.product['sellingPrice'] ?? 0) as num).toDouble();
      sum += price * item.quantity;
    }
    return sum;
  }

  Future<void> _saveInvoice() async {
    if (_cart.isEmpty) return;
    setState(() => _submitting = true);
    try {
      final now = DateTime.now();
      final dateStr =
          '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

      double subtotal = 0;
      double taxableTotal = 0;
      double cgstTotal = 0;
      double sgstTotal = 0;

      final items = _cart.map((c) {
        final p = c.product;
        final price = ((p['selling_price'] ?? p['sellingPrice'] ?? 0) as num).toDouble();
        final gstRate = ((p['gst_rate'] ?? p['gstRate'] ?? 0) as num).toDouble();
        final lineTotal = price * c.quantity;
        final taxable = gstRate > 0 ? lineTotal / (1 + gstRate / 100) : lineTotal;
        final tax = lineTotal - taxable;
        final cgst = tax / 2;
        final sgst = tax / 2;

        subtotal += lineTotal;
        taxableTotal += taxable;
        cgstTotal += cgst;
        sgstTotal += sgst;

        return {
          'productId': p['id'] ?? p['productId'],
          'productName': p['name'],
          'productCode': p['code'] ?? '',
          'unit': p['unit'] ?? 'PCS',
          'quantity': c.quantity,
          'unitPrice': price,
          'discountPercent': 0,
          'discountAmount': 0,
          'taxableValue': double.parse(taxable.toStringAsFixed(2)),
          'gstRate': gstRate,
          'cgstRate': gstRate / 2,
          'cgstAmount': double.parse(cgst.toStringAsFixed(2)),
          'sgstRate': gstRate / 2,
          'sgstAmount': double.parse(sgst.toStringAsFixed(2)),
          'igstRate': 0,
          'igstAmount': 0,
          'totalAmount': double.parse(lineTotal.toStringAsFixed(2)),
        };
      }).toList();

      final grand = double.parse(subtotal.toStringAsFixed(2));
      final invNum = 'MOB-${now.millisecondsSinceEpoch % 1000000}';

      final res = await ApiClient.createInvoice({
        'invoiceNumber': invNum,
        'invoiceDate': dateStr,
        'customerName': _custNameCtrl.text.trim().isEmpty ? 'Walk-in Customer' : _custNameCtrl.text.trim(),
        'customerMobile': _custMobileCtrl.text.trim(),
        'isInterstate': false,
        'items': items,
        'subtotal': grand,
        'itemDiscountTotal': 0,
        'invoiceDiscountTotal': 0,
        'taxableAmount': double.parse(taxableTotal.toStringAsFixed(2)),
        'cgstTotal': double.parse(cgstTotal.toStringAsFixed(2)),
        'sgstTotal': double.parse(sgstTotal.toStringAsFixed(2)),
        'igstTotal': 0,
        'roundOff': 0,
        'grandTotal': grand,
        'amountReceived': grand,
        'balanceDue': 0,
        'paymentMethod': _paymentMethod,
        'paymentStatus': 'PAID',
      });

      if (mounted) {
        setState(() => _cart.clear());
        final isOffline = res['offline'] == true;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              isOffline
                  ? 'Saved Offline ($invNum • ₹${grand.toStringAsFixed(2)}) — Will sync when online'
                  : 'Bill $invNum saved (₹${grand.toStringAsFixed(2)})!',
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final q = _searchCtrl.text.toLowerCase();
    final filtered = _products.where((p) {
      final m = p as Map<String, dynamic>;
      return (m['name']?.toString().toLowerCase().contains(q) ?? false) ||
          (m['code']?.toString().toLowerCase().contains(q) ?? false);
    }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 6),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _custNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'Customer Name',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _custMobileCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Mobile',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          child: TextField(
            controller: _searchCtrl,
            onChanged: (_) => setState(() {}),
            decoration: const InputDecoration(
              hintText: 'Tap product below to add to bill...',
              prefixIcon: Icon(Icons.search),
              isDense: true,
              border: OutlineInputBorder(),
            ),
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: filtered.take(16).map((p) {
                        final m = p as Map<String, dynamic>;
                        final price = ((m['selling_price'] ?? m['sellingPrice'] ?? 0) as num).toDouble();
                        return ActionChip(
                          label: Text('${m['name']} (₹${price.toStringAsFixed(0)})'),
                          onPressed: () => _addToCart(m),
                        );
                      }).toList(),
                    ),
                    const Divider(height: 24),
                    if (_cart.isEmpty)
                      const Padding(
                        padding: EdgeInsets.all(20),
                        child: Text('Cart is empty. Tap any product above.',
                            textAlign: TextAlign.center, style: TextStyle(color: Colors.grey)),
                      )
                    else
                      ..._cart.asMap().entries.map((entry) {
                        final idx = entry.key;
                        final item = entry.value;
                        final price =
                            ((item.product['selling_price'] ?? item.product['sellingPrice'] ?? 0) as num).toDouble();
                        return Card(
                          child: ListTile(
                            title: Text(item.product['name']?.toString() ?? ''),
                            subtitle: Text('₹${price.toStringAsFixed(2)} x ${item.quantity}'),
                            trailing: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                IconButton(
                                  icon: const Icon(Icons.remove_circle_outline),
                                  onPressed: () {
                                    setState(() {
                                      if (item.quantity > 1) {
                                        item.quantity -= 1;
                                      } else {
                                        _cart.removeAt(idx);
                                      }
                                    });
                                  },
                                ),
                                Text('${item.quantity}', style: const TextStyle(fontWeight: FontWeight.bold)),
                                IconButton(
                                  icon: const Icon(Icons.add_circle_outline),
                                  onPressed: () => setState(() => item.quantity += 1),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                  ],
                ),
        ),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border(top: BorderSide(color: Colors.grey.shade300)),
          ),
          child: Row(
            children: [
              DropdownButton<String>(
                value: _paymentMethod,
                items: const [
                  DropdownMenuItem(value: 'CASH', child: Text('CASH')),
                  DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                  DropdownMenuItem(value: 'CARD', child: Text('CARD')),
                ],
                onChanged: (v) => setState(() => _paymentMethod = v ?? 'CASH'),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: FilledButton(
                  onPressed: (_submitting || _cart.isEmpty) ? null : _saveInvoice,
                  style: FilledButton.styleFrom(
                    backgroundColor: const Color(0xFFE11D48),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  child: Text(
                    _submitting ? 'Saving...' : 'Save Bill • ₹${_grandTotal.toStringAsFixed(2)}',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
