import 'package:flutter/material.dart';
import '../services/api_client.dart';

class SuperAdminScreen extends StatefulWidget {
  const SuperAdminScreen({super.key});

  @override
  State<SuperAdminScreen> createState() => _SuperAdminScreenState();
}

class _SuperAdminScreenState extends State<SuperAdminScreen> {
  bool _loading = true;
  int _tab = 0; // 0: Companies, 1: Users, 2: Groups
  List<dynamic> _businesses = [];
  List<dynamic> _groups = [];
  List<dynamic> _users = [];
  String? _selectedBizId;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiClient.adminListBusinesses(),
        ApiClient.adminListUserGroups(),
      ]);
      if (mounted) {
        setState(() {
          _businesses = results[0];
          _groups = results[1];
          if (_selectedBizId == null && _businesses.isNotEmpty) {
            _selectedBizId = (_businesses.first as Map<String, dynamic>)['businessId']?.toString();
          }
        });
        if (_selectedBizId != null) {
          await _loadUsers(_selectedBizId!);
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _loadUsers(String businessId) async {
    try {
      final list = await ApiClient.adminListUsers(businessId);
      if (mounted) setState(() => _users = list);
    } catch (_) {}
  }

  Future<void> _updatePlan(String businessId, Map<String, dynamic> payload, String msg) async {
    try {
      await ApiClient.adminUpdatePlan(businessId, payload);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      await _load();
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _showCreateCompanyDialog() async {
    final nameCtrl = TextEditingController();
    final domainCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final panCtrl = TextEditingController();
    String? selectedGrp = _groups.isNotEmpty ? (_groups.first as Map<String, dynamic>)['groupId']?.toString() : null;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: const Text('Create Company (14-Day Trial)'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Company Name *')),
                TextField(controller: domainCtrl, decoration: const InputDecoration(labelText: 'Domain Name * (e.g. suriya)')),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email *')),
                TextField(controller: passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password *')),
                TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone *')),
                TextField(controller: panCtrl, decoration: const InputDecoration(labelText: 'PAN Card Number *')),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: selectedGrp,
                  decoration: const InputDecoration(labelText: 'User Group (Screens)'),
                  items: _groups.map((g) {
                    final m = g as Map<String, dynamic>;
                    return DropdownMenuItem(value: m['groupId'].toString(), child: Text(m['name'].toString()));
                  }).toList(),
                  onChanged: (v) => setDlgState(() => selectedGrp = v),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                await ApiClient.adminCreateCompany({
                  'name': nameCtrl.text,
                  'domainName': domainCtrl.text.trim().toLowerCase(),
                  'email': emailCtrl.text,
                  'password': passCtrl.text,
                  'phone': phoneCtrl.text,
                  'panNumber': panCtrl.text.toUpperCase(),
                  if (selectedGrp != null) 'userGroupId': selectedGrp,
                  'trialDays': 14,
                });
                if (ctx.mounted) Navigator.pop(ctx, true);
              },
              child: const Text('Create'),
            ),
          ],
        ),
      ),
    );
    if (ok == true) _load();
  }

  Future<void> _showCreateUserDialog() async {
    if (_selectedBizId == null) return;
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    String? selectedGrp = _groups.isNotEmpty ? (_groups.first as Map<String, dynamic>)['groupId']?.toString() : null;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: const Text('Create Company User'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Staff Name *')),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email *')),
                TextField(controller: passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password *')),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  initialValue: selectedGrp,
                  decoration: const InputDecoration(labelText: 'User Group'),
                  items: _groups.map((g) {
                    final m = g as Map<String, dynamic>;
                    return DropdownMenuItem(value: m['groupId'].toString(), child: Text(m['name'].toString()));
                  }).toList(),
                  onChanged: (v) => setDlgState(() => selectedGrp = v),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                await ApiClient.adminCreateUser(_selectedBizId!, {
                  'name': nameCtrl.text,
                  'email': emailCtrl.text,
                  'password': passCtrl.text,
                  'userGroupId': selectedGrp ?? '',
                });
                if (ctx.mounted) Navigator.pop(ctx, true);
              },
              child: const Text('Create User'),
            ),
          ],
        ),
      ),
    );
    if (ok == true && _selectedBizId != null) _loadUsers(_selectedBizId!);
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());

    return Scaffold(
      floatingActionButton: _tab == 0
          ? FloatingActionButton.extended(
              onPressed: _showCreateCompanyDialog,
              backgroundColor: const Color(0xFFE11D48),
              foregroundColor: Colors.white,
              icon: const Icon(Icons.add_business),
              label: const Text('New Company'),
            )
          : _tab == 1
              ? FloatingActionButton.extended(
                  onPressed: _showCreateUserDialog,
                  backgroundColor: const Color(0xFFE11D48),
                  foregroundColor: Colors.white,
                  icon: const Icon(Icons.person_add),
                  label: const Text('New User'),
                )
              : null,
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(10),
            child: SegmentedButton<int>(
              segments: const [
                ButtonSegment(value: 0, label: Text('Companies')),
                ButtonSegment(value: 1, label: Text('Users')),
                ButtonSegment(value: 2, label: Text('Groups')),
              ],
              selected: {_tab},
              onSelectionChanged: (v) => setState(() => _tab = v.first),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _load,
              child: _tab == 0
                  ? ListView.builder(
                      padding: const EdgeInsets.fromLTRB(12, 0, 12, 80),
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
                                      child: Text(b['name']?.toString() ?? '',
                                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                                    ),
                                    Chip(
                                      label: Text('$plan • $status', style: const TextStyle(fontSize: 10)),
                                      backgroundColor:
                                          status == 'ACTIVE' ? Colors.green.shade50 : Colors.amber.shade50,
                                      visualDensity: VisualDensity.compact,
                                    ),
                                  ],
                                ),
                                Text('${b['email']} • Ph: ${b['phone']}',
                                    style: const TextStyle(fontSize: 12, color: Colors.grey)),
                                Text('Schema: ${b['schemaName'] ?? b['businessId']} • ${isAdmin ? 'Admin' : '$days days left'}',
                                    style: const TextStyle(fontSize: 11, color: Colors.black54)),
                                if (!isAdmin) ...[
                                  const SizedBox(height: 8),
                                  Wrap(
                                    spacing: 8,
                                    children: [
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
                    )
                  : _tab == 1
                      ? ListView(
                          padding: const EdgeInsets.fromLTRB(12, 0, 12, 80),
                          children: [
                            DropdownButtonFormField<String>(
                              initialValue: _selectedBizId,
                              decoration: const InputDecoration(
                                labelText: 'Select Company',
                                border: OutlineInputBorder(),
                                isDense: true,
                              ),
                              items: _businesses.map((b) {
                                final m = b as Map<String, dynamic>;
                                return DropdownMenuItem(
                                  value: m['businessId'].toString(),
                                  child: Text('${m['name']} (${m['businessId']})'),
                                );
                              }).toList(),
                              onChanged: (v) {
                                setState(() => _selectedBizId = v);
                                if (v != null) _loadUsers(v);
                              },
                            ),
                            const SizedBox(height: 12),
                            if (_users.isEmpty)
                              const Padding(
                                padding: EdgeInsets.all(20),
                                child: Text('No users created for this company yet.',
                                    textAlign: TextAlign.center, style: TextStyle(color: Colors.grey)),
                              )
                            else
                              ..._users.map((u) {
                                final m = u as Map<String, dynamic>;
                                return Card(
                                  child: ListTile(
                                    title: Text(m['name']?.toString() ?? ''),
                                    subtitle: Text('${m['email']} • ${m['userGroupName'] ?? 'Staff'}'),
                                  ),
                                );
                              }),
                          ],
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.all(12),
                          itemCount: _groups.length,
                          itemBuilder: (ctx, i) {
                            final g = _groups[i] as Map<String, dynamic>;
                            final screens = (g['allowedScreens'] as List?)?.join(', ') ?? '';
                            return Card(
                              margin: const EdgeInsets.only(bottom: 10),
                              child: ListTile(
                                title: Text(g['name']?.toString() ?? '',
                                    style: const TextStyle(fontWeight: FontWeight.bold)),
                                subtitle: Text('Screens: $screens'),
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
