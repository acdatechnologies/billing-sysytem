import 'package:flutter/material.dart';
import 'services/api_client.dart';
import 'screens/login_screen.dart';
import 'screens/home_shell.dart';
import 'screens/subscription_locked_screen.dart';

void main() {
  runApp(const VndBillingApp());
}

class VndBillingApp extends StatelessWidget {
  const VndBillingApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'VND Tech Billing',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFFE11D48)),
        useMaterial3: true,
      ),
      home: const AuthGate(),
    );
  }
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  bool _loading = true;
  bool _loggedIn = false;
  Map<String, dynamic>? _subscription;

  @override
  void initState() {
    super.initState();
    _checkSession();
  }

  Future<void> _checkSession() async {
    setState(() => _loading = true);
    try {
      final token = await ApiClient.getToken();
      if (token == null || token.isEmpty) {
        if (mounted) {
          setState(() {
            _loggedIn = false;
            _subscription = null;
          });
        }
        return;
      }

      final sub = await ApiClient.getSubscriptionStatus();
      if (mounted) {
        setState(() {
          _loggedIn = true;
          _subscription = sub;
        });
      }
    } catch (_) {
      await ApiClient.clearSession();
      if (mounted) {
        setState(() {
          _loggedIn = false;
          _subscription = null;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _logout() async {
    await ApiClient.clearSession();
    setState(() {
      _loggedIn = false;
      _subscription = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (!_loggedIn) {
      return LoginScreen(onSuccess: _checkSession);
    }

    final sub = _subscription ?? {};
    final isAdmin = sub['isSuperAdmin'] == true;
    final status = sub['planStatus']?.toString() ?? 'ACTIVE';

    if (!isAdmin && (status == 'EXPIRED' || status == 'SUSPENDED')) {
      return SubscriptionLockedScreen(
        subscription: sub,
        onRefresh: _checkSession,
        onLogout: _logout,
      );
    }

    return HomeShell(subscription: sub, onLogout: _logout);
  }
}
