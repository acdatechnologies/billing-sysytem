import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

class SubscriptionLockedScreen extends StatelessWidget {
  final Map<String, dynamic> subscription;
  final VoidCallback onRefresh;
  final VoidCallback onLogout;

  const SubscriptionLockedScreen({
    super.key,
    required this.subscription,
    required this.onRefresh,
    required this.onLogout,
  });

  Future<void> _openWhatsApp(String planName, int price) async {
    final msg = Uri.encodeComponent(
      'Hi VND Tech, please renew my subscription.\n'
      'Shop: ${subscription['name']}\n'
      'Email: ${subscription['email']}\n'
      'Company ID: ${subscription['businessId']}\n'
      'Plan: $planName (Rs.$price)',
    );
    final uri = Uri.parse('https://wa.me/918825508237?text=$msg');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final status = subscription['planStatus']?.toString() ?? 'EXPIRED';
    final isSuspended = status == 'SUSPENDED';
    final plans = (subscription['plans'] as List?) ?? [];

    return Scaffold(
      backgroundColor: const Color(0xFF0F172A),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Card(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          isSuspended ? 'Account Suspended' : 'Subscription Expired',
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            color: Color(0xFFE11D48),
                          ),
                        ),
                      ),
                      TextButton.icon(
                        onPressed: onLogout,
                        icon: const Icon(Icons.logout, size: 18),
                        label: const Text('Sign Out'),
                      ),
                    ],
                  ),
                  Text(
                    '${subscription['name']} • ID: ${subscription['businessId']}',
                    style: const TextStyle(fontSize: 12, color: Colors.grey),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.amber.shade50,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: Colors.amber.shade200),
                    ),
                    child: Text(
                      isSuspended
                          ? 'Your account is suspended. Contact VND Tech support to reactivate.'
                          : 'Your trial or subscription has ended. All your bills & stock data are safe — renew below to unlock.',
                      style: TextStyle(fontSize: 12, color: Colors.amber.shade900),
                    ),
                  ),
                  const SizedBox(height: 16),
                  if (!isSuspended)
                    ...plans.map((p) {
                      final plan = p as Map<String, dynamic>;
                      final price = (plan['priceInr'] as num?)?.toInt() ?? 499;
                      final name = plan['name']?.toString() ?? 'Plan';
                      return Card(
                        margin: const EdgeInsets.only(bottom: 12),
                        color: Colors.grey.shade50,
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(name, style: const TextStyle(fontWeight: FontWeight.bold)),
                              const SizedBox(height: 4),
                              Text(
                                '₹$price',
                                style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                              ),
                              const SizedBox(height: 10),
                              SizedBox(
                                width: double.infinity,
                                child: FilledButton.icon(
                                  onPressed: () => _openWhatsApp(name, price),
                                  style: FilledButton.styleFrom(backgroundColor: Colors.green.shade700),
                                  icon: const Icon(Icons.chat_outlined, size: 18),
                                  label: const Text('Activate via WhatsApp / UPI'),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    }),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: onRefresh,
                    icon: const Icon(Icons.refresh),
                    label: const Text('Check Plan Status'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
