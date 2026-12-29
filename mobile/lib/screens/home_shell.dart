import 'package:flutter/material.dart';
import 'dashboard_screen.dart';
import 'billing_screen.dart';
import 'products_screen.dart';
import 'history_screen.dart';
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

    final pages = <Widget>[
      DashboardScreen(onNewBill: () => setState(() => _index = 1)),
      const BillingScreen(),
      const ProductsScreen(),
      const HistoryScreen(),
      if (isAdmin) const SuperAdminScreen(),
    ];

    final destinations = <NavigationDestination>[
      const NavigationDestination(icon: Icon(Icons.dashboard_outlined), label: 'Home'),
      const NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'Bill'),
      const NavigationDestination(icon: Icon(Icons.inventory_2_outlined), label: 'Products'),
      const NavigationDestination(icon: Icon(Icons.history), label: 'History'),
      if (isAdmin) const NavigationDestination(icon: Icon(Icons.shield_outlined), label: 'Admin'),
    ];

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
      body: pages[_index < pages.length ? _index : 0],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index < destinations.length ? _index : 0,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: destinations,
      ),
    );
  }
}
