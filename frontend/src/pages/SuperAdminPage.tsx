import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  Crown,
  Users,
  Plus,
  KeyRound,
  Trash2,
  Pencil,
} from 'lucide-react';
import {
  AdminBusinessRecord,
  CompanyUserRecord,
  UserGroupRecord,
  subscriptionApi,
} from '../api/subscriptionApi';
import { useToast } from '../components/common';

const SCREEN_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  billing: 'New Billing',
  products: 'Products',
  inventory: 'Inventory',
  customers: 'Customers',
  history: 'Bill History',
  reports: 'Sales Reports',
  settings: 'Settings',
  subscription: 'Subscription',
};

export const SuperAdminPage: React.FC = () => {
  const toast = useToast();
  const [activeSubTab, setActiveSubTab] = useState<'companies' | 'users' | 'groups'>('companies');

  const [businesses, setBusinesses] = useState<AdminBusinessRecord[]>([]);
  const [groups, setGroups] = useState<UserGroupRecord[]>([]);
  const [allScreens, setAllScreens] = useState<string[]>(Object.keys(SCREEN_LABELS));
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('');
  const [companyUsers, setCompanyUsers] = useState<CompanyUserRecord[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Create Company Form
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [compName, setCompName] = useState('');
  const [compEmail, setCompEmail] = useState('');
  const [compPassword, setCompPassword] = useState('');
  const [compPhone, setCompPhone] = useState('');
  const [compGstin, setCompGstin] = useState('');

  // Create User Form
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userGroupId, setUserGroupId] = useState('');

  // Create / Edit User Group Form
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupScreens, setGroupScreens] = useState<string[]>(['dashboard', 'billing', 'history']);

  const loadAll = useCallback(async () => {
    try {
      setIsLoading(true);
      const [bizList, grpRes] = await Promise.all([
        subscriptionApi.listBusinesses(),
        subscriptionApi.listUserGroups(),
      ]);
      setBusinesses(bizList);
      setGroups(grpRes.groups);
      if (grpRes.allScreens.length > 0) setAllScreens(grpRes.allScreens);
      if (!selectedBusinessId && bizList.length > 0) {
        const firstNonAdmin = bizList.find((b) => !b.isSuperAdmin) || bizList[0];
        setSelectedBusinessId(firstNonAdmin.businessId);
      }
      if (!userGroupId && grpRes.groups.length > 0) {
        setUserGroupId(grpRes.groups[0].groupId);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load admin data.');
    } finally {
      setIsLoading(false);
    }
  }, [toast, selectedBusinessId, userGroupId]);

  const loadUsersForSelected = useCallback(async (bizId: string) => {
    if (!bizId) return;
    try {
      const users = await subscriptionApi.listCompanyUsers(bizId);
      setCompanyUsers(users);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load users.');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedBusinessId && activeSubTab === 'users') {
      loadUsersForSelected(selectedBusinessId);
    }
  }, [selectedBusinessId, activeSubTab, loadUsersForSelected]);

  const handlePlanAction = async (
    businessId: string,
    payload: Parameters<typeof subscriptionApi.updateBusinessPlan>[1],
    label: string
  ) => {
    try {
      setUpdatingId(businessId);
      await subscriptionApi.updateBusinessPlan(businessId, payload);
      toast.success(label);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update subscription.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await subscriptionApi.createCompany({
        name: compName,
        email: compEmail,
        password: compPassword,
        phone: compPhone,
        gstin: compGstin,
        trialDays: 14,
      });
      toast.success('Company created with 14-day Free Trial!');
      setCompName('');
      setCompEmail('');
      setCompPassword('');
      setCompPhone('');
      setCompGstin('');
      setShowCreateCompany(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create company.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusinessId) return;
    try {
      await subscriptionApi.createCompanyUser(selectedBusinessId, {
        name: userName,
        email: userEmail,
        password: userPassword,
        phone: userPhone,
        userGroupId,
      });
      toast.success('Company user created!');
      setUserName('');
      setUserEmail('');
      setUserPassword('');
      setUserPhone('');
      await loadUsersForSelected(selectedBusinessId);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create user.');
    }
  };

  const resetGroupForm = () => {
    setEditingGroupId(null);
    setGroupName('');
    setGroupDesc('');
    setGroupScreens(['dashboard', 'billing', 'history']);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (groupScreens.length === 0) {
      toast.error('Select at least one screen.');
      return;
    }
    try {
      if (editingGroupId) {
        await subscriptionApi.updateUserGroup(editingGroupId, {
          name: groupName,
          description: groupDesc,
          allowedScreens: groupScreens,
        });
        toast.success('User Group updated!');
      } else {
        await subscriptionApi.createUserGroup({
          name: groupName,
          description: groupDesc,
          allowedScreens: groupScreens,
        });
        toast.success('User Group created!');
      }
      resetGroupForm();
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save user group.');
    }
  };

  const handleEditGroupClick = (g: UserGroupRecord) => {
    setEditingGroupId(g.groupId);
    setGroupName(g.name);
    setGroupDesc(g.description || '');
    setGroupScreens(g.allowedScreens || []);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleGroupScreen = (screen: string) => {
    setGroupScreens((prev) =>
      prev.includes(screen) ? prev.filter((s) => s !== screen) : [...prev, screen]
    );
  };

  const activeCount = businesses.filter((b) => b.effectiveStatus === 'ACTIVE').length;
  const expiredCount = businesses.filter((b) => b.effectiveStatus === 'EXPIRED').length;
  const suspendedCount = businesses.filter((b) => b.effectiveStatus === 'SUSPENDED').length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold">VND Tech Super Admin — Full Control</h2>
            <p className="text-xs text-slate-400">
              Create Companies (14-day Trial), Create Users, Assign User Groups & Manage Subscriptions
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-xl border border-slate-200 w-fit">
        <button
          type="button"
          onClick={() => setActiveSubTab('companies')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'companies'
              ? 'bg-rose-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Companies & Trials ({businesses.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('users')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'users'
              ? 'bg-rose-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Company Users</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('groups')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeSubTab === 'groups'
              ? 'bg-rose-600 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>User Groups ({groups.length})</span>
        </button>
      </div>

      {/* TAB 1: COMPANIES & SUBSCRIPTIONS */}
      {activeSubTab === 'companies' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500 font-medium">Total Companies</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{businesses.length}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-emerald-200">
              <p className="text-xs text-emerald-600 font-medium">Active</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-amber-200">
              <p className="text-xs text-amber-600 font-medium">Expired</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">{expiredCount}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-red-200">
              <p className="text-xs text-red-600 font-medium">Suspended</p>
              <p className="text-2xl font-bold text-red-700 mt-1">{suspendedCount}</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCreateCompany(!showCreateCompany)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateCompany ? 'Close Form' : 'Create New Company (14-Day Trial)'}</span>
            </button>
          </div>

          {showCreateCompany && (
            <form
              onSubmit={handleCreateCompany}
              className="bg-white p-5 rounded-xl border border-rose-200 space-y-3 shadow-xs"
            >
              <h3 className="text-sm font-bold text-slate-800">
                New Company Account (Starts with 14-Day Free Trial)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <input
                  required
                  placeholder="Company / Shop Name *"
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  type="email"
                  placeholder="Login Email *"
                  value={compEmail}
                  onChange={(e) => setCompEmail(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Password *"
                  value={compPassword}
                  onChange={(e) => setCompPassword(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={compPhone}
                  onChange={(e) => setCompPhone(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <input
                  placeholder="GSTIN (Optional)"
                  value={compGstin}
                  onChange={(e) => setCompGstin(e.target.value.toUpperCase())}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg"
                >
                  Create Company
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {businesses.map((b) => {
              const isBusy = updatingId === b.businessId;
              return (
                <div
                  key={b.businessId}
                  className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Store className="w-4 h-4 text-rose-600" />
                      <span className="font-bold text-sm text-slate-900">{b.name}</span>
                      {b.isSuperAdmin && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 flex items-center gap-1">
                          <Crown className="w-3 h-3" /> ADMIN
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.effectiveStatus === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-700'
                            : b.effectiveStatus === 'EXPIRED'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {b.effectiveStatus}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                        {b.plan}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                      <span>{b.email}</span>
                      <span>Ph: {b.phone}</span>
                      <span className="font-mono text-[11px]">ID: {b.businessId}</span>
                      <span className="flex items-center gap-1 text-slate-700 font-medium">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {b.plan === 'LIFETIME' || b.isSuperAdmin
                          ? 'Unlimited'
                          : `${b.daysRemaining} days left`}
                      </span>
                    </div>
                  </div>

                  {!b.isSuperAdmin && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handlePlanAction(
                            b.businessId,
                            { plan: 'MONTHLY', extendDays: 30 },
                            `Extended ${b.name} by 30 days (Monthly)`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold disabled:opacity-50"
                      >
                        +30 Days
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handlePlanAction(
                            b.businessId,
                            { plan: 'YEARLY', extendDays: 365 },
                            `Extended ${b.name} by 365 days (Yearly)`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold disabled:opacity-50"
                      >
                        +1 Year
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          handlePlanAction(
                            b.businessId,
                            { plan: 'LIFETIME', planStatus: 'ACTIVE', isActive: true },
                            `Activated Lifetime plan for ${b.name}`
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-semibold disabled:opacity-50"
                      >
                        Lifetime
                      </button>
                      {b.effectiveStatus === 'SUSPENDED' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handlePlanAction(
                              b.businessId,
                              { planStatus: 'ACTIVE', isActive: true },
                              `Reactivated ${b.name}`
                            )
                          }
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handlePlanAction(
                              b.businessId,
                              { planStatus: 'SUSPENDED', isActive: false },
                              `Suspended ${b.name}`
                            )
                          }
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Suspend
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: COMPANY USERS */}
      {activeSubTab === 'users' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
            <label className="text-xs font-bold text-slate-700">Select Company:</label>
            <select
              value={selectedBusinessId}
              onChange={(e) => setSelectedBusinessId(e.target.value)}
              className="p-2 border border-slate-300 rounded-lg text-xs font-medium min-w-[240px]"
            >
              {businesses.map((b) => (
                <option key={b.businessId} value={b.businessId}>
                  {b.name} ({b.businessId})
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={handleCreateUser}
            className="bg-white p-5 rounded-xl border border-slate-200 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-800">Create User for Selected Company</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <input
                required
                placeholder="Staff Name *"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg"
              />
              <input
                required
                type="email"
                placeholder="Login Email *"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Password *"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg"
              />
              <select
                value={userGroupId}
                onChange={(e) => setUserGroupId(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg font-medium"
              >
                {groups.map((g) => (
                  <option key={g.groupId} value={g.groupId}>
                    {g.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="p-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg"
              >
                + Add User
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {companyUsers.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                No staff users created for this company yet.
              </div>
            ) : (
              companyUsers.map((u) => (
                <div
                  key={u.userId}
                  className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-sm text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">
                      {u.email} • Group: <strong>{u.userGroupName}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={u.userGroupId || ''}
                      onChange={async (e) => {
                        await subscriptionApi.updateCompanyUser(u.userId, {
                          userGroupId: e.target.value,
                        });
                        toast.success('Updated user group');
                        loadUsersForSelected(selectedBusinessId);
                      }}
                      className="p-1.5 border border-slate-300 rounded-lg text-xs"
                    >
                      {groups.map((g) => (
                        <option key={g.groupId} value={g.groupId}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        await subscriptionApi.updateCompanyUser(u.userId, {
                          isActive: !u.isActive,
                        });
                        toast.success(u.isActive ? 'User disabled' : 'User enabled');
                        loadUsersForSelected(selectedBusinessId);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        u.isActive
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {u.isActive ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: USER GROUPS & SCREEN PERMISSIONS */}
      {activeSubTab === 'groups' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveGroup}
            className={`bg-white p-5 rounded-xl border space-y-4 ${
              editingGroupId ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800">
                {editingGroupId
                  ? `Edit User Group (${editingGroupId})`
                  : 'Create User Group (Choose Which Screens They Can Access)'}
              </h3>
              {editingGroupId && (
                <button
                  type="button"
                  onClick={resetGroupForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                required
                placeholder="Group Name (e.g. Cashier, Counter Staff) *"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg"
              />
              <input
                placeholder="Description (Optional)"
                value={groupDesc}
                onChange={(e) => setGroupDesc(e.target.value)}
                className="p-2.5 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Allowed Screens:</p>
              <div className="flex flex-wrap gap-2">
                {allScreens.map((scr) => {
                  const checked = groupScreens.includes(scr);
                  return (
                    <button
                      key={scr}
                      type="button"
                      onClick={() => toggleGroupScreen(scr)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        checked
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {SCREEN_LABELS[scr] || scr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg"
              >
                {editingGroupId ? 'Save Changes' : '+ Create User Group'}
              </button>
              {editingGroupId && (
                <button
                  type="button"
                  onClick={resetGroupForm}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {groups.map((g) => (
              <div key={g.groupId} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-slate-900">{g.name}</h4>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-slate-400 mr-1">{g.groupId}</span>
                    <button
                      type="button"
                      onClick={() => handleEditGroupClick(g)}
                      className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit Group"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await subscriptionApi.deleteUserGroup(g.groupId);
                        if (editingGroupId === g.groupId) resetGroupForm();
                        toast.success(`Deleted group "${g.name}"`);
                        await loadAll();
                      }}
                      className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete Group"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {g.description && <p className="text-xs text-slate-500">{g.description}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {g.allowedScreens.map((s) => (
                    <span
                      key={s}
                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                    >
                      {SCREEN_LABELS[s] || s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
