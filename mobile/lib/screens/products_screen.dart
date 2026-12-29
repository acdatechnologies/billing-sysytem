import 'package:flutter/material.dart';
import '../services/api_client.dart';

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key});

  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  bool _loading = true;
  List<dynamic> _products = [];
  String _search = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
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

  Future<void> _showAddDialog() async {
    final nameCtrl = TextEditingController();
    final codeCtrl = TextEditingController();
    final priceCtrl = TextEditingController();
    final stockCtrl = TextEditingController(text: '10');
    final gstCtrl = TextEditingController(text: '5');

    final saved = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Product'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Product Name *')),
              TextField(controller: codeCtrl, decoration: const InputDecoration(labelText: 'Code / SKU *')),
              TextField(
                controller: priceCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Selling Price (₹) *'),
              ),
              TextField(
                controller: stockCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Opening Stock'),
              ),
              TextField(
                controller: gstCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'GST %'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isEmpty || priceCtrl.text.trim().isEmpty) return;
              await ApiClient.createProduct({
                'name': nameCtrl.text.trim(),
                'code': codeCtrl.text.trim().isEmpty
                    ? 'P${DateTime.now().millisecondsSinceEpoch % 100000}'
                    : codeCtrl.text.trim().toUpperCase(),
                'sellingPrice': double.tryParse(priceCtrl.text) ?? 0,
                'currentStock': int.tryParse(stockCtrl.text) ?? 0,
                'gstRate': double.tryParse(gstCtrl.text) ?? 5,
                'unit': 'PCS',
              });
              if (ctx.mounted) Navigator.pop(ctx, true);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );

    if (saved == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _products.where((p) {
      final m = p as Map<String, dynamic>;
      final q = _search.toLowerCase();
      return (m['name']?.toString().toLowerCase().contains(q) ?? false) ||
          (m['code']?.toString().toLowerCase().contains(q) ?? false) ||
          (m['barcode']?.toString().toLowerCase().contains(q) ?? false);
    }).toList();

    return Scaffold(
      floatingActionButton: FloatingActionButton(
        onPressed: _showAddDialog,
        backgroundColor: const Color(0xFFE11D48),
        foregroundColor: Colors.white,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              onChanged: (v) => setState(() => _search = v),
              decoration: InputDecoration(
                hintText: 'Search products by name, code, barcode...',
                prefixIcon: const Icon(Icons.search),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                isDense: true,
              ),
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView.builder(
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      itemCount: filtered.length,
                      itemBuilder: (ctx, i) {
                        final p = filtered[i] as Map<String, dynamic>;
                        final stock = (p['current_stock'] ?? p['currentStock'] ?? 0) as num;
                        final price = (p['selling_price'] ?? p['sellingPrice'] ?? 0) as num;
                        return Card(
                          margin: const EdgeInsets.only(bottom: 8),
                          child: ListTile(
                            title: Text(p['name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w600)),
                            subtitle: Text('Code: ${p['code']} • GST: ${p['gst_rate'] ?? p['gstRate'] ?? 0}%'),
                            trailing: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text('₹${price.toStringAsFixed(2)}', style: const TextStyle(fontWeight: FontWeight.bold)),
                                Text(
                                  'Stock: $stock',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: stock <= 5 ? Colors.red : Colors.green.shade700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
