import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { DownloadCloud, RefreshCw, Sparkles, X } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Dashboard } from './components/Dashboard';
import { LoginPage } from './pages/LoginPage';
import { SubscriptionLockedModal } from './components/SubscriptionLockedModal';

const ProductsPage = lazy(() => import('./pages/ProductsPage').then((m) => ({ default: m.ProductsPage })));
const CustomersPage = lazy(() => import('./pages/CustomersPage').then((m) => ({ default: m.CustomersPage })));
const BillingPage = lazy(() => import('./pages/BillingPage').then((m) => ({ default: m.BillingPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const BillHistoryPage = lazy(() => import('./pages/BillHistoryPage').then((m) => ({ default: m.BillHistoryPage })));
const SalesReportsPage = lazy(() => import('./pages/SalesReportsPage').then((m) => ({ default: m.SalesReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SuperAdminPage = lazy(() => import('./pages/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage })));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage })));
import { AppUpdateStatus, NavigationTab, DashboardMetrics, BusinessInfo } from './types';
import { dashboardApi } from './api/dashboardApi';
import { settingsApi } from './api/settingsApi';
import { isElectron } from './api/apiClient';
import { authApi } from './api/authApi';
import { subscriptionApi, SubscriptionStatus } from './api/subscriptionApi';

const defaultMetrics: DashboardMetrics = {
  todaySales: 0,
  todayBills: 0,
  totalProducts: 0,
  availableStock: 0,
  lowStockCount: 0,
  lowStockProducts: [],
  recentTransactions: [],
  monthlySales: [],
};

export const App: React.FC = () => {
  const isWebMode = !isElectron();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return isElectron() || authApi.isAuthenticated();
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NavigationTab>('dashboard');
  const [metrics, setMetrics] = useState<DashboardMetrics>(defaultMetrics);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo | undefined>(undefined);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [updateStatus, setUpdateStatus] = useState<AppUpdateStatus | null>(null);
  const [dismissUpdateBanner, setDismissUpdateBanner] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionStatus | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);

  // Subscribe to Electron desktop auto-updater events
  useEffect(() => {
    if (isWebMode) return;
    settingsApi.getUpdateStatus().then(setUpdateStatus).catch(() => {});
    const unsubscribe = settingsApi.onUpdateStatus((status) => {
      setUpdateStatus(status);
      if (status.state === 'available' || status.state === 'downloaded') {
        setDismissUpdateBanner(false);
      }
    });
    return () => unsubscribe();
  }, [isWebMode]);

  // Monitor network connectivity for offline/online indication
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch live metrics, business information, and subscription status
  const loadData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      if (isWebMode) {
        try {
          setSubscriptionError(null);
          const subStatus = await subscriptionApi.getStatus();
          if (subStatus) {
            setSubscription(subStatus);
            if (
              !subStatus.isSuperAdmin &&
              subStatus.allowedScreens?.length &&
              !subStatus.allowedScreens.includes(activeTab)
            ) {
              setActiveTab(subStatus.allowedScreens[0] as NavigationTab);
            }
          }
        } catch (subErr: any) {
          setSubscription(null);
          setSubscriptionError(subErr?.message || 'Failed to load subscription details.');
        }
      }
      const [dashMetrics, bizInfo] = await Promise.all([
        dashboardApi.getDashboardMetrics(),
        settingsApi.getBusinessInfo(),
      ]);
      if (dashMetrics) setMetrics(dashMetrics);
      if (bizInfo) setBusinessInfo(bizInfo || undefined);
    } catch (error) {
      console.error('[App] Failed to load data:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [isWebMode]);

  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated, loadData]);

  const handleLogout = () => {
    authApi.logout();
    setIsAuthenticated(false);
    setBusinessInfo(undefined);
    setSubscription(null);
    setSubscriptionError(null);
    setMetrics(defaultMetrics);
  };

  if (isWebMode && !isAuthenticated) {
    return <LoginPage onSuccess={() => setIsAuthenticated(true)} />;
  }

  if (
    isWebMode &&
    subscription &&
    !subscription.isSuperAdmin &&
    (subscription.planStatus === 'EXPIRED' || subscription.planStatus === 'SUSPENDED')
  ) {
    return (
      <SubscriptionLockedModal
        subscription={subscription}
        onRefresh={loadData}
        onLogout={handleLogout}
      />
    );
  }

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard metrics={metrics} onNavigate={setActiveTab} />;
      case 'billing':
        return <BillingPage />;
      case 'products':
        return <ProductsPage />;
      case 'inventory':
        return <InventoryPage />;
      case 'customers':
        return <CustomersPage />;
      // case 'whatsapp':
      //   return <WhatsAppDataPage />;
      case 'history':
        return <BillHistoryPage />;
      case 'reports':
        return <SalesReportsPage />;
      case 'settings':
        return <SettingsPage businessInfo={businessInfo} onRefresh={loadData} />;
      case 'profile':
        return (
          <ProfilePage
            businessInfo={businessInfo}
            onRefresh={loadData}
            onCancel={() => setActiveTab('dashboard')}
          />
        );
      case 'subscription':
        return (
          <SubscriptionPage
            subscription={subscription}
            error={subscriptionError}
            isLoading={isRefreshing}
            onRefresh={loadData}
          />
        );
      case 'master-company':
        return subscription?.isSuperAdmin ? (
          <SuperAdminPage section="companies" />
        ) : (
          <Dashboard metrics={metrics} onNavigate={setActiveTab} />
        );
      case 'master-groups':
        return subscription?.isSuperAdmin ? (
          <SuperAdminPage section="groups" />
        ) : (
          <Dashboard metrics={metrics} onNavigate={setActiveTab} />
        );
      case 'master-users':
        return subscription?.isSuperAdmin ? (
          <SuperAdminPage section="users" />
        ) : (
          <Dashboard metrics={metrics} onNavigate={setActiveTab} />
        );
      default:
        return <Dashboard metrics={metrics} onNavigate={setActiveTab} />;
    }
  };

  return (
    <div className="flex h-[100dvh] w-screen overflow-hidden bg-slate-100 font-sans text-slate-800">
      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isOnline={isOnline}
        lowStockCount={metrics.lowStockCount}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isWebMode={isWebMode}
        onLogout={handleLogout}
        subscription={subscription}
        businessName={businessInfo?.name}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <Header
          activeTab={activeTab}
          businessInfo={businessInfo}
          onNewBill={() => setActiveTab('billing')}
          onRefresh={loadData}
          isRefreshing={isRefreshing}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenProfile={() => setActiveTab('profile')}
        />

        {/* One-Click Desktop Auto-Update Banner */}
        {!isWebMode &&
          !dismissUpdateBanner &&
          updateStatus &&
          (updateStatus.state === 'available' ||
            updateStatus.state === 'downloading' ||
            updateStatus.state === 'downloaded') && (
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 shadow-sm text-xs">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-red-600/20 text-red-400 border border-red-500/30">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <div>
                  {updateStatus.state === 'available' && (
                    <span>
                      <strong className="text-white">New Software Update Available (v{updateStatus.availableVersion})</strong>
                      <span className="text-slate-300 ml-2 hidden sm:inline">
                        All existing bills, products &amp; customer data remain 100% safe.
                      </span>
                    </span>
                  )}
                  {updateStatus.state === 'downloading' && (
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      <strong>Downloading update v{updateStatus.availableVersion}...</strong>
                      <span className="font-mono text-amber-300">{updateStatus.downloadProgress ?? 0}%</span>
                    </span>
                  )}
                  {updateStatus.state === 'downloaded' && (
                    <span>
                      <strong className="text-emerald-400">
                        Update v{updateStatus.availableVersion} Downloaded &amp; Ready!
                      </strong>
                      <span className="text-slate-300 ml-2 hidden sm:inline">
                        Click Restart &amp; Update to apply now.
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {updateStatus.state === 'available' && (
                  <button
                    type="button"
                    onClick={() => settingsApi.downloadUpdate()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold rounded-md shadow-xs transition-all cursor-pointer"
                  >
                    <DownloadCloud className="w-3.5 h-3.5" />
                    <span>Download Update</span>
                  </button>
                )}

                {updateStatus.state === 'downloading' && (
                  <div className="w-28 bg-slate-700 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-2 transition-all duration-200"
                      style={{ width: `${Math.min(100, updateStatus.downloadProgress ?? 0)}%` }}
                    />
                  </div>
                )}

                {updateStatus.state === 'downloaded' && (
                  <button
                    type="button"
                    onClick={() => settingsApi.installUpdate()}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-md shadow-xs transition-all cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Restart &amp; Update</span>
                  </button>
                )}

                {updateStatus.state !== 'downloading' && (
                  <button
                    type="button"
                    onClick={() => setDismissUpdateBanner(true)}
                    title="Dismiss for now"
                    className="p-1 text-slate-400 hover:text-white rounded transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 pb-20 md:pb-6">
          <Suspense
            fallback={
              <div className="flex items-center justify-center h-48 text-xs font-semibold text-slate-500">
                Loading...
              </div>
            }
          >
            {renderActivePage()}
          </Suspense>
        </main>

        {/* Desktop Footer */}
        <footer className="hidden md:flex h-9 bg-white border-t border-slate-200 px-6 items-center justify-between text-[11px] text-slate-500 flex-shrink-0 select-none">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Powered by VND Tech</span>
            <span className="text-slate-300">|</span>
            <span>Billing Software &bull; Business Technology Solutions</span>
          </div>
          <div className="flex items-center gap-4">
            <span>
              Website:{' '}
              <a
                href="https://vndtech.in"
                target="_blank"
                rel="noreferrer"
                className="text-red-600 hover:underline font-medium"
              >
                vndtech.in
              </a>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              Contact: <strong className="text-slate-700 font-mono">88255 08237</strong>
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenMenu={() => setIsMobileMenuOpen(true)}
        allowedScreens={subscription?.isSuperAdmin ? undefined : subscription?.allowedScreens}
      />
    </div>
  );
};
