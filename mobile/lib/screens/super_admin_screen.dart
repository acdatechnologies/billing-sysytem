import 'package:flutter/material.dart';
import '../services/api_client.dart';

class SuperAdminScreen extends StatefulWidget {
  const SuperAdminScreen({super.key});

  @override
  State<SuperAdminScreen> createState() => _SuperAdminScreenState();
}

class _SuperAdminScreenState extends State<SuperAdminScreen> {
  bool _loading = true;
  List<dynamic> _businesses = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final list = await ApiClient.adminListBusinesses();
      if (mounted) setState(() => _businesses = list);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _updatePlan(String businessId, Map<String, dynamic> payload, String msg) async {
    try {
      await ApiClient.adminUpdatePlan(businessId, payload);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      }
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView.builder(
        padding: const EdgeInsets.all(12),
        itemCount: _businesses.length,
        itemBuilder: (ctx, i) {
          final b = _businesses[i] as Map<String, dynamic>;
          final isAdmin = b['isSuperAdmin'] == true;
          final status = b['effectiveStatus']?.toString() ?? 'ACTIVE';
          final plan = b['plan']?.toString() ?? 'TRIAL';
          final days = b['daysRemaining'] ?? 0;

          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          b['name']?.toString() ?? '',
                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                        ),
                      ),
                      Chip(
                        label: Text('$plan • $status', style: const TextStyle(fontSize: 10)),
                        backgroundColor: status == 'ACTIVE' ? Colors.green.shade50 : Colors.amber.shade50,
                        visualDensity: VisualDensity.compact,
                      ),
                    ],
                  ),
                  Text('${b['email']} • Ph: ${b['phone']}', style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  Text('Company ID: ${b['businessId']} • ${isAdmin ? 'Admin' : '$days days left'}',
                      style: const TextStyle(fontSize: 11, color: Colors.black54)),
                  if (!isAdmin) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: [
                        OutlinedButton(
                          onPressed: () => _updatePlan(
                            b['businessId'].toString(),
                            {'plan': 'MONTHLY', 'extendDays': 30},
                            'Extended +30 days',
                          ),
                          child: const Text('+30 Days'),
                        ),
                        OutlinedButton(
                          onPressed: () => _updatePlan(
                            b['businessId'].toString(),
                            {'plan': 'YEARLY', 'extendDays': 365},
                            'Extended +1 Year',
                          ),
                          child: const Text('+1 Year'),
                        ),
                        OutlinedButton(
                          onPressed: () => _updatePlan(
                            b['businessId'].toString(),
                            status == 'SUSPENDED'
                                ? {'planStatus': 'ACTIVE', 'isActive': true}
                                : {'planStatus': 'SUSPENDED', 'isActive': false},
                            status == 'SUSPENDED' ? 'Reactivated' : 'Suspended',
                          ),
                          child: Text(status == 'SUSPENDED' ? 'Activate' : 'Suspend'),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
