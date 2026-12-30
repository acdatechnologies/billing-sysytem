import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

class SubscriptionScreen extends StatelessWidget {
  final Map<String, dynamic> subscription;

  const SubscriptionScreen({super.key, required this.subscription});

  Future<void> _openWhatsApp(String planName, int price) async {
    final msg = Uri.encodeComponent(
      'Hi VND Tech, please upgrade/renew my billing subscription.\n'
      'Company: ${subscription['name']}\n'
      'Email: ${subscription['email']}\n'
      'Company ID: ${subscription['businessId']}\n'
      'Plan: $planName (Rs.$price)',
    );
    final uri = Uri.parse('https://wa.me/918825508237?text=$msg');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final plans = (subscription['plans'] as List?) ?? [];
    final plan = subscription['plan']?.toString() ?? 'TRIAL';
    final status = subscription['planStatus']?.toString() ?? 'ACTIVE';
    final days = subscription['daysRemaining'] ?? 0;
    final isAdmin = subscription['isSuperAdmin'] == true;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          color: const Color(0xFF0F172A),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  subscription['name']?.toString() ?? '',
                  style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 4),
                Text(
                  'Company ID: ${subscription['businessId']} • Role: ${subscription['userGroupName'] ?? 'Owner'}',
                  style: const TextStyle(color: Colors.white70, fontSize: 11),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Chip(
                      label: Text('$plan • $status', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                      backgroundColor: Colors.green.shade100,
                    ),
                    Text(
                      (plan == 'LIFETIME' || isAdmin) ? 'Unlimited' : '$days Days Left',
                      style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        const Text('Available Plans', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
        const SizedBox(height: 8),
        ...plans.map((p) {
          final item = p as Map<String, dynamic>;
          final price = (item['priceInr'] as num?)?.toInt() ?? 499;
          final name = item['name']?.toString() ?? 'Plan';
          final features = (item['features'] as List?) ?? [];
          return Card(
            margin: const EdgeInsets.only(bottom: 12),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                  const SizedBox(height: 4),
                  Text('₹$price', style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  ...features.map((f) => Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: Row(
                          children: [
                            const Icon(Icons.check_circle, size: 16, color: Colors.green),
                            const SizedBox(width: 6),
                            Expanded(child: Text(f.toString(), style: const TextStyle(fontSize: 12))),
                          ],
                        ),
                      )),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: () => _openWhatsApp(name, price),
                      style: FilledButton.styleFrom(backgroundColor: Colors.green.shade700),
                      icon: const Icon(Icons.chat_outlined, size: 18),
                      label: const Text('Upgrade / Renew via WhatsApp'),
                    ),
                  ),
                ],
              ),
            ),
          );
        }),
      ],
    );
  }
}
