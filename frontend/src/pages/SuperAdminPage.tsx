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
import { useToast, DeleteConfirmModal, Pagination } from '../components/common';
import { locationApi } from '../api/locationApi';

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

const BUSINESS_TYPES = [
  'Retail',
  'Wholesale',
  'Distributor',
  'Service',
  'Manufacturing',
  'Restaurant / Cafe',
  'Other',
];

const BUSINESS_CATEGORIES = [
  'General Store',
  'Grocery & Supermarket',
  'Electronics & Mobile',
  'Apparel & Footwear',
  'Hardware & Electrical',
  'Pharmacy & Medical',
  'Cosmetics & Beauty',
  'Stationery & Books',
  'Home & Kitchen',
  'Other',
];

interface SuperAdminPageProps {
  section?: 'companies' | 'groups' | 'users';
}

export const SuperAdminPage: React.FC<SuperAdminPageProps> = ({ section = 'companies' }) => {
  const toast = useToast();
  const [activeSubTab, setActiveSubTab] = useState<'companies' | 'users' | 'groups'>(section);

  useEffect(() => {
    setActiveSubTab(section);
  }, [section]);

  const [businesses, setBusinesses] = useState<AdminBusinessRecord[]>([]);
  const [allBusinesses, setAllBusinesses] = useState<AdminBusinessRecord[]>([]);
  const [groups, setGroups] = useState<UserGroupRecord[]>([]);
  const [allGroups, setAllGroups] = useState<UserGroupRecord[]>([]);
  const [allScreens, setAllScreens] = useState<string[]>(Object.keys(SCREEN_LABELS));
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('');
  const [companyUsers, setCompanyUsers] = useState<CompanyUserRecord[]>([]);

  const PAGE_SIZE = 10;
  const [companyPage, setCompanyPage] = useState(1);
  const [companyTotal, setCompanyTotal] = useState(0);
  const [companyTotalPages, setCompanyTotalPages] = useState(1);

  const [userPage, setUserPage] = useState(1);
  const [userTotal, setUserTotal] = useState(0);
  const [userTotalPages, setUserTotalPages] = useState(1);

  const [groupPage, setGroupPage] = useState(1);
  const [groupTotal, setGroupTotal] = useState(0);
  const [groupTotalPages, setGroupTotalPages] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: 'company'; item: AdminBusinessRecord }
    | { type: 'user'; item: CompanyUserRecord }
    | { type: 'group'; item: UserGroupRecord }
    | null
  >(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Create / Edit Company Form
  const [showCreateCompany, setShowCreateCompany] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<string | null>(null);
  const [compName, setCompName] = useState('');
  const [compDomain, setCompDomain] = useState('');
  const [compEmail, setCompEmail] = useState('');
  const [compPassword, setCompPassword] = useState('');
  const [compPhone, setCompPhone] = useState('');
  const [compPan, setCompPan] = useState('');
  const [compGstin, setCompGstin] = useState('');
  const [compAddress, setCompAddress] = useState('');
  const [compCountry, setCompCountry] = useState('');
  const [compState, setCompState] = useState('');
  const [compCity, setCompCity] = useState('');
  const [compPincode, setCompPincode] = useState('');
  const [compBusinessType, setCompBusinessType] = useState('');
  const [compBusinessCategory, setCompBusinessCategory] = useState('');
  const [compUserGroupId, setCompUserGroupId] = useState('');

  // Cascading Country / State / City options (3rd-party API)
  const [countries, setCountries] = useState<string[]>([]);
  const [statesList, setStatesList] = useState<string[]>([]);
  const [citiesList, setCitiesList] = useState<string[]>([]);
  const [loadingStates, setLoadingStates] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingPincode, setLoadingPincode] = useState(false);

  // Create / Edit User Form
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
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
      const [bizPageRes, bizAllRes, grpPageRes, grpAllRes] = await Promise.all([
        subscriptionApi.listBusinessesPaginated(companyPage, PAGE_SIZE),
        subscriptionApi.listBusinessesPaginated(1, PAGE_SIZE, true),
        subscriptionApi.listUserGroups(groupPage, PAGE_SIZE),
        subscriptionApi.listUserGroups(1, PAGE_SIZE, true),
      ]);
      setBusinesses(bizPageRes.businesses);
      setCompanyTotal(bizPageRes.totalCount);
      setCompanyTotalPages(bizPageRes.totalPages);
      setAllBusinesses(bizAllRes.businesses);

      setGroups(grpPageRes.groups);
      setGroupTotal(grpPageRes.totalCount);
      setGroupTotalPages(grpPageRes.totalPages);
      setAllGroups(grpAllRes.groups);

      if (grpAllRes.allScreens.length > 0) setAllScreens(grpAllRes.allScreens);
      if (!selectedBusinessId && bizAllRes.businesses.length > 0) {
        const firstNonAdmin =
          bizAllRes.businesses.find((b) => !b.isSuperAdmin) || bizAllRes.businesses[0];
        setSelectedBusinessId(firstNonAdmin.businessId);
      }
      if (!userGroupId && grpAllRes.groups.length > 0) {
        setUserGroupId(grpAllRes.groups[0].groupId);
      }
      if (!compUserGroupId && grpAllRes.groups.length > 0) {
        setCompUserGroupId(grpAllRes.groups[0].groupId);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load admin data.');
    } finally {
      setIsLoading(false);
    }
  }, [toast, selectedBusinessId, userGroupId, compUserGroupId, companyPage, groupPage]);

  const loadUsersForSelected = useCallback(
    async (bizId: string, page = userPage) => {
      if (!bizId) return;
      try {
        const res = await subscriptionApi.listCompanyUsersPaginated(bizId, page, PAGE_SIZE);
        setCompanyUsers(res.users);
        setUserTotal(res.totalCount);
        setUserTotalPages(res.totalPages);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to load users.');
      }
    },
    [toast, userPage]
  );

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    locationApi
      .getCountries()
      .then(setCountries)
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!compCountry) {
      setStatesList([]);
      return;
    }
    let cancelled = false;
    setLoadingStates(true);
    locationApi
      .getStates(compCountry)
      .then((list) => {
        if (!cancelled) setStatesList(list);
      })
      .catch(() => {
        if (!cancelled) setStatesList([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingStates(false);
      });
    return () => {
      cancelled = true;
    };
  }, [compCountry]);

  useEffect(() => {
    const clean = compPincode.trim();
    if (!/^\d{6}$/.test(clean)) return;
    let cancelled = false;
    setLoadingPincode(true);
    locationApi
      .lookupPincode(clean)
      .then((loc) => {
        if (cancelled || !loc) return;
        setCompCountry(loc.country);
        setCompState(loc.state);
        setCompCity(loc.city);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPincode(false);
      });
    return () => {
      cancelled = true;
    };
  }, [compPincode]);

  useEffect(() => {
    if (!compCountry || !compState) {
      setCitiesList([]);
      return;
    }
    let cancelled = false;
    setLoadingCities(true);
    locationApi
      .getCities(compCountry, compState)
      .then((list) => {
        if (!cancelled) setCitiesList(list);
      })
      .catch(() => {
        if (!cancelled) setCitiesList([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingCities(false);
      });
    return () => {
      cancelled = true;
    };
  }, [compCountry, compState]);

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

  const resetCompanyForm = () => {
    setEditingCompanyId(null);
    setCompName('');
    setCompDomain('');
    setCompEmail('');
    setCompPassword('');
    setCompPhone('');
    setCompPan('');
    setCompGstin('');
    setCompAddress('');
    setCompCountry('');
    setCompState('');
    setCompCity('');
    setCompPincode('');
    setCompBusinessType('');
    setCompBusinessCategory('');
    setCompUserGroupId('');
    setShowCreateCompany(false);
  };

  const handleEditCompanyClick = (b: AdminBusinessRecord) => {
    setEditingCompanyId(b.businessId);
    setCompName(b.name);
    setCompDomain(b.domainName || b.schemaName || b.businessId);
    setCompEmail(b.email);
    setCompPassword('');
    setCompPhone(b.phone || '');
    setCompPan(b.panNumber || '');
    setCompGstin(b.gstin || '');
    setCompAddress(b.address || '');
    setCompCountry(b.country || '');
    setCompState(b.state || '');
    setCompCity(b.city || '');
    setCompPincode(b.pincode || '');
    setCompBusinessType(b.businessType || '');
    setCompBusinessCategory(b.businessCategory || '');
    setCompUserGroupId(b.userGroupId || '');
    setShowCreateCompany(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeleting(true);
      if (deleteTarget.type === 'company') {
        const b = deleteTarget.item;
        await subscriptionApi.deleteCompany(b.businessId);
        toast.success(`Company "${b.name}" deleted!`);
        if (editingCompanyId === b.businessId) resetCompanyForm();
        if (selectedBusinessId === b.businessId) setSelectedBusinessId('');
        await loadAll();
      } else if (deleteTarget.type === 'user') {
        const u = deleteTarget.item;
        await subscriptionApi.deleteCompanyUser(u.userId);
        toast.success('User deleted');
        if (editingUserId === u.userId) resetUserForm();
        await loadUsersForSelected(selectedBusinessId);
      } else if (deleteTarget.type === 'group') {
        const g = deleteTarget.item;
        await subscriptionApi.deleteUserGroup(g.groupId);
        if (editingGroupId === g.groupId) resetGroupForm();
        toast.success(`Deleted group "${g.name}"`);
        await loadAll();
      }
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCompanyId) {
        await subscriptionApi.updateCompany(editingCompanyId, {
          name: compName,
          email: compEmail,
          phone: compPhone,
          panNumber: compPan,
          gstin: compGstin,
          address: compAddress,
          country: compCountry,
          state: compState,
          city: compCity,
          pincode: compPincode,
          businessType: compBusinessType,
          businessCategory: compBusinessCategory,
          userGroupId: compUserGroupId,
          ...(compPassword ? { password: compPassword } : {}),
        });
        toast.success('Company updated!');
      } else {
        await subscriptionApi.createCompany({
          name: compName,
          domainName: compDomain,
          email: compEmail,
          password: compPassword,
          phone: compPhone,
          panNumber: compPan,
          gstin: compGstin,
          address: compAddress,
          country: compCountry,
          state: compState,
          city: compCity,
          pincode: compPincode,
          businessType: compBusinessType,
          businessCategory: compBusinessCategory,
          userGroupId: compUserGroupId || undefined,
          trialDays: 14,
        });
        toast.success('Company created with 14-day Free Trial!');
      }
      resetCompanyForm();
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || `Failed to ${editingCompanyId ? 'update' : 'create'} company.`);
    }
  };

  const resetUserForm = () => {
    setEditingUserId(null);
    setUserName('');
    setUserEmail('');
    setUserPassword('');
    setUserPhone('');
    if (groups.length > 0) setUserGroupId(groups[0].groupId);
  };

  const handleEditUserClick = (u: CompanyUserRecord) => {
    setEditingUserId(u.userId);
    setUserName(u.name);
    setUserEmail(u.email);
    setUserPassword('');
    setUserPhone(u.phone || '');
    setUserGroupId(u.userGroupId || (groups[0]?.groupId ?? ''));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusinessId) return;
    try {
      if (editingUserId) {
        await subscriptionApi.updateCompanyUser(editingUserId, {
          name: userName,
          email: userEmail,
          phone: userPhone,
          userGroupId,
          ...(userPassword ? { password: userPassword } : {}),
        });
        toast.success('Company user updated!');
      } else {
        await subscriptionApi.createCompanyUser(selectedBusinessId, {
          name: userName,
          email: userEmail,
          password: userPassword,
          phone: userPhone,
          userGroupId,
        });
        toast.success('Company user created!');
      }
      resetUserForm();
      await loadUsersForSelected(selectedBusinessId);
    } catch (err: any) {
      toast.error(err?.message || `Failed to ${editingUserId ? 'update' : 'create'} user.`);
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
            <h2 className="text-lg font-bold">
              Master —{' '}
              {activeSubTab === 'companies'
                ? 'Company Management'
                : activeSubTab === 'groups'
                ? 'User Group Management'
                : 'User Management'}
            </h2>
            <p className="text-xs text-slate-400">
              {activeSubTab === 'companies'
                ? 'Create and manage company accounts & database schemas'
                : activeSubTab === 'groups'
                ? 'Define user groups and screen-level access'
                : 'Create company users and assign user groups'}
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
              onClick={() => {
                if (showCreateCompany) {
                  resetCompanyForm();
                } else {
                  setEditingCompanyId(null);
                  setShowCreateCompany(true);
                }
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateCompany ? 'Close Form' : 'Create New Company (14-Day Trial)'}</span>
            </button>
          </div>

          {showCreateCompany && (
            <form
              onSubmit={handleCreateCompany}
              className={`bg-white p-5 rounded-xl border space-y-3 shadow-xs ${
                editingCompanyId ? 'border-blue-300 ring-1 ring-blue-100' : 'border-rose-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">
                  {editingCompanyId
                    ? 'Edit Company Account'
                    : 'New Company Account (Starts with 14-Day Free Trial)'}
                </h3>
                {editingCompanyId && (
                  <button
                    type="button"
                    onClick={resetCompanyForm}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <input
                  required
                  placeholder="Company / Shop Name *"
                  value={compName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCompName(val);
                    if (!editingCompanyId) {
                      setCompDomain(
                        val
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '')
                      );
                    }
                  }}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  disabled={Boolean(editingCompanyId)}
                  placeholder="Domain Name * (e.g. suriya)"
                  value={compDomain}
                  onChange={(e) =>
                    setCompDomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, ''))
                  }
                  className="p-2.5 border border-slate-300 rounded-lg font-mono disabled:bg-slate-100"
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
                  required={!editingCompanyId}
                  type="password"
                  minLength={6}
                  placeholder={editingCompanyId ? 'New Password (optional)' : 'Password *'}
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
                  required
                  placeholder="PAN Card Number * (e.g. ABCDE1234F)"
                  maxLength={10}
                  value={compPan}
                  onChange={(e) => setCompPan(e.target.value.toUpperCase())}
                  className="p-2.5 border border-slate-300 rounded-lg uppercase"
                />
                <input
                  placeholder="GSTIN (Optional)"
                  value={compGstin}
                  onChange={(e) => setCompGstin(e.target.value.toUpperCase())}
                  className="p-2.5 border border-slate-300 rounded-lg"
                />
                <select
                  required
                  value={compCountry}
                  onChange={(e) => {
                    setCompCountry(e.target.value);
                    setCompState('');
                    setCompCity('');
                  }}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium"
                >
                  <option value="">-- Select Country * --</option>
                  {countries.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  required
                  disabled={!compCountry || loadingStates}
                  value={compState}
                  onChange={(e) => {
                    setCompState(e.target.value);
                    setCompCity('');
                  }}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {loadingStates ? 'Loading states...' : '-- Select State * --'}
                  </option>
                  {compState && !statesList.includes(compState) && (
                    <option value={compState}>{compState}</option>
                  )}
                  {statesList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  required
                  disabled={!compState || loadingCities}
                  value={compCity}
                  onChange={(e) => setCompCity(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {loadingCities ? 'Loading cities...' : '-- Select City * --'}
                  </option>
                  {compCity && !citiesList.includes(compCity) && (
                    <option value={compCity}>{compCity}</option>
                  )}
                  {citiesList.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={compBusinessType}
                  onChange={(e) => setCompBusinessType(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium"
                >
                  <option value="">-- Select Business Type * --</option>
                  {BUSINESS_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={compBusinessCategory}
                  onChange={(e) => setCompBusinessCategory(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium"
                >
                  <option value="">-- Select Business Category * --</option>
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  required
                  maxLength={10}
                  placeholder={loadingPincode ? 'Looking up pincode...' : 'Pincode * (e.g. 624610)'}
                  value={compPincode}
                  onChange={(e) => setCompPincode(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg font-mono"
                />
                <select
                  required
                  value={compUserGroupId}
                  onChange={(e) => setCompUserGroupId(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg font-medium"
                >
                  <option value="">-- Select User Group (Screen Access) * --</option>
                  {groups.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Company Address *"
                  value={compAddress}
                  onChange={(e) => setCompAddress(e.target.value)}
                  className="p-2.5 border border-slate-300 rounded-lg sm:col-span-2"
                />
                <button
                  type="submit"
                  className={`p-2.5 text-white font-bold rounded-lg sm:col-span-2 lg:col-span-3 ${
                    editingCompanyId
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {editingCompanyId ? 'Update Company' : 'Create Company'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3 font-semibold w-16">S.No</th>
                    <th className="px-4 py-3 font-semibold">Company</th>
                    <th className="px-4 py-3 font-semibold">Contact & PAN</th>
                    <th className="px-4 py-3 font-semibold">Schema / Group</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {businesses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No companies found.
                      </td>
                    </tr>
                  ) : (
                    businesses.map((b, idx) => {
                      const isBusy = updatingId === b.businessId;
                      const sNo = (companyPage - 1) * PAGE_SIZE + idx + 1;
                      const grpName =
                        allGroups.find((g) => g.groupId === b.userGroupId)?.name ||
                        'All Screens';
                      return (
                        <tr key={b.businessId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-500">{sNo}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 font-bold text-slate-900">
                              <Store className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                              <span>{b.name}</span>
                              {b.isSuperAdmin && (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-purple-100 text-purple-700 inline-flex items-center gap-0.5">
                                  <Crown className="w-2.5 h-2.5" /> ADMIN
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">{b.email}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <div>Ph: {b.phone}</div>
                            {b.panNumber && <div className="font-mono text-[11px]">PAN: {b.panNumber}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono text-[11px] text-slate-700 font-semibold">
                              {b.domainName || b.schemaName || b.businessId}
                            </div>
                            {!b.isSuperAdmin && (
                              <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700">
                                {grpName}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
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
                            <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {b.plan === 'LIFETIME' || b.isSuperAdmin
                                ? 'Unlimited'
                                : `${b.daysRemaining}d left`}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {!b.isSuperAdmin && (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleEditCompanyClick(b)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-semibold disabled:opacity-50"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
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
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white font-semibold disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="w-3 h-3" /> Activate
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
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold disabled:opacity-50"
                                  >
                                    <XCircle className="w-3 h-3" /> Suspend
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setDeleteTarget({ type: 'company', item: b })}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 hover:bg-rose-50 border border-slate-200 text-rose-700 font-semibold disabled:opacity-50"
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={companyPage}
              totalPages={companyTotalPages}
              totalItems={companyTotal}
              pageSize={PAGE_SIZE}
              onPageChange={setCompanyPage}
              itemName="companies"
            />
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
              onChange={(e) => {
                setSelectedBusinessId(e.target.value);
                setUserPage(1);
              }}
              className="p-2 border border-slate-300 rounded-lg text-xs font-medium min-w-[240px]"
            >
              {allBusinesses.map((b) => (
                <option key={b.businessId} value={b.businessId}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={handleCreateUser}
            className={`bg-white p-5 rounded-xl border space-y-3 ${
              editingUserId ? 'border-blue-300 ring-1 ring-blue-100' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">
                {editingUserId ? 'Edit User' : 'Create User for Selected Company'}
              </h3>
              {editingUserId && (
                <button
                  type="button"
                  onClick={resetUserForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel Edit
                </button>
              )}
            </div>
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
                required={!editingUserId}
                type="password"
                minLength={6}
                placeholder={editingUserId ? 'New Password (optional)' : 'Password *'}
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
                className={`p-2.5 text-white font-bold rounded-lg ${
                  editingUserId ? 'bg-blue-600 hover:bg-blue-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {editingUserId ? 'Update User' : '+ Add User'}
              </button>
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3 font-semibold w-16">S.No</th>
                    <th className="px-4 py-3 font-semibold">User Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">User Group</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companyUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                        No staff users created for this company yet.
                      </td>
                    </tr>
                  ) : (
                    companyUsers.map((u, idx) => {
                      const sNo = (userPage - 1) * PAGE_SIZE + idx + 1;
                      return (
                        <tr key={u.userId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-500">{sNo}</td>
                          <td className="px-4 py-3 font-bold text-slate-900">{u.name}</td>
                          <td className="px-4 py-3 text-slate-600">{u.email}</td>
                          <td className="px-4 py-3">
                            <select
                              value={u.userGroupId || ''}
                              onChange={async (e) => {
                                await subscriptionApi.updateCompanyUser(u.userId, {
                                  userGroupId: e.target.value,
                                });
                                toast.success('Updated user group');
                                loadUsersForSelected(selectedBusinessId);
                              }}
                              className="p-1.5 border border-slate-300 rounded-md text-xs"
                            >
                              {allGroups.map((g) => (
                                <option key={g.groupId} value={g.groupId}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                u.isActive
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {u.isActive ? 'ACTIVE' : 'DISABLED'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditUserClick(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 font-semibold"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await subscriptionApi.updateCompanyUser(u.userId, {
                                    isActive: !u.isActive,
                                  });
                                  toast.success(u.isActive ? 'User disabled' : 'User enabled');
                                  loadUsersForSelected(selectedBusinessId);
                                }}
                                className={`px-2.5 py-1 rounded-md font-semibold ${
                                  u.isActive
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {u.isActive ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ type: 'user', item: u })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-rose-700 border border-slate-200 hover:bg-rose-50 font-semibold"
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={userPage}
              totalPages={userTotalPages}
              totalItems={userTotal}
              pageSize={PAGE_SIZE}
              onPageChange={setUserPage}
              itemName="users"
            />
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

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="px-4 py-3 font-semibold w-16">S.No</th>
                    <th className="px-4 py-3 font-semibold">Group Name</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold">Allowed Screens</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groups.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        No user groups created yet.
                      </td>
                    </tr>
                  ) : (
                    groups.map((g, idx) => {
                      const sNo = (groupPage - 1) * PAGE_SIZE + idx + 1;
                      return (
                        <tr key={g.groupId} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono font-semibold text-slate-500">{sNo}</td>
                          <td className="px-4 py-3">
                            <div className="font-bold text-slate-900">{g.name}</div>
                            <div className="text-[10px] font-mono text-slate-400">{g.groupId}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{g.description || '-'}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {g.allowedScreens.map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold"
                                >
                                  {SCREEN_LABELS[s] || s}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditGroupClick(g)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 font-semibold"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ type: 'group', item: g })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-rose-700 border border-slate-200 hover:bg-rose-50 font-semibold"
                              >
                                <Trash2 className="w-3 h-3" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              currentPage={groupPage}
              totalPages={groupTotalPages}
              totalItems={groupTotal}
              pageSize={PAGE_SIZE}
              onPageChange={setGroupPage}
              itemName="user groups"
            />
          </div>
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'company'
            ? 'Delete Company'
            : deleteTarget?.type === 'user'
            ? 'Delete User'
            : 'Delete User Group'
        }
        message={
          deleteTarget?.type === 'company' ? (
            <>
              Are you sure you want to delete company <strong>"{deleteTarget.item.name}"</strong> and all its users? This action cannot be undone.
            </>
          ) : deleteTarget?.type === 'user' ? (
            <>
              Are you sure you want to delete user <strong>"{deleteTarget.item.name}"</strong>?
            </>
          ) : deleteTarget?.type === 'group' ? (
            <>
              Are you sure you want to delete user group <strong>"{deleteTarget.item.name}"</strong>?
            </>
          ) : null
        }
        confirmLabel="Yes, Delete"
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
