import 'package:flutter/material.dart';
import 'dashboard_screen.dart';
import 'billing_screen.dart';
import 'products_screen.dart';
import 'history_screen.dart';
import 'subscription_screen.dart';
import 'super_admin_screen.dart';

class HomeShell extends StatefulWidget {
  final Map<String, dynamic> subscription;
  final VoidCallback onLogout;

  const HomeShell({
    super.key,
    required this.subscription,
    required this.onLogout,
  });

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final isAdmin = widget.subscription['isSuperAdmin'] == true;
    final shopName = widget.subscription['name']?.toString() ?? 'VND Tech Billing';
    final businessId = widget.subscription['businessId']?.toString() ?? '';
    final plan = widget.subscription['plan']?.toString() ?? 'TRIAL';
    final days = widget.subscription['daysRemaining'] ?? 0;
    final allowedRaw = (widget.subscription['allowedScreens'] as List?)?.map((e) => e.toString()).toList();

    bool canAccess(String key) {
      if (isAdmin || allowedRaw == null || allowedRaw.isEmpty) return true;
      return allowedRaw.contains(key);
    }

    final tabs = <({String key, Widget page, NavigationDestination dest})>[
      if (canAccess('dashboard'))
        (
          key: 'dashboard',
          page: DashboardScreen(onNewBill: () => setState(() => _index = 1)),
          dest: const NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Home'),
        ),
      if (canAccess('billing'))
        (
          key: 'billing',
          page: const BillingScreen(),
          dest: const NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'Bill'),
        ),
      if (canAccess('products'))
        (
          key: 'products',
          page: const ProductsScreen(),
          dest: const NavigationDestination(icon: Icon(Icons.inventory_2_outlined), label: 'Products'),
        ),
      if (canAccess('history'))
        (
          key: 'history',
          page: const HistoryScreen(),
          dest: const NavigationDestination(icon: Icon(Icons.history), label: 'History'),
        ),
      if (canAccess('subscription'))
        (
          key: 'subscription',
          page: SubscriptionScreen(subscription: widget.subscription),
          dest: const NavigationDestination(icon: Icon(Icons.workspace_premium_outlined), label: 'Plan'),
        ),
      if (isAdmin)
        (
          key: 'admin',
          page: const SuperAdminScreen(),
          dest: const NavigationDestination(icon: Icon(Icons.shield_outlined), label: 'Admin'),
        ),
    ];

    final safeIndex = _index < tabs.length ? _index : 0;

    return Scaffold(
      appBar: AppBar(
        backgroundColor: const Color(0xFF0F172A),
        foregroundColor: Colors.white,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(shopName, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
            Text(
              isAdmin ? 'Super Admin • ID: $businessId' : '$plan (${days}d left) • ID: $businessId',
              style: const TextStyle(fontSize: 10, color: Colors.white70),
            ),
          ],
        ),
        actions: [
          IconButton(
            onPressed: widget.onLogout,
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout, size: 20),
          ),
        ],
      ),
      body: tabs.isEmpty ? const Center(child: Text('No screens assigned')) : tabs[safeIndex].page,
      bottomNavigationBar: tabs.length < 2
          ? null
          : NavigationBar(
              selectedIndex: safeIndex,
              onDestinationSelected: (i) => setState(() => _index = i),
              destinations: tabs.map((t) => t.dest).toList(),
            ),
    );
  }
}
