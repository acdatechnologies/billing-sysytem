import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  Package,
  Boxes,
  Users,
  History,
  BarChart3,
  Settings,
  X,
  LogOut,
  ShieldCheck,
  Crown,
} from 'lucide-react';
import { NavigationTab } from '../types';
import { SubscriptionStatus } from '../api/subscriptionApi';

interface SidebarProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  isOnline: boolean;
  lowStockCount: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  isWebMode?: boolean;
  onLogout?: () => void;
  subscription?: SubscriptionStatus | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  lowStockCount,
  isOpenMobile = false,
  onCloseMobile,
  isWebMode = false,
  onLogout,
  subscription,
}) => {
  const allMenuItems: { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'billing', label: 'New Billing', icon: Receipt },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'inventory', label: 'Inventory', icon: Boxes, badge: lowStockCount > 0 ? lowStockCount : undefined },
    { id: 'customers', label: 'Customers', icon: Users },
    // { id: 'whatsapp', label: 'WhatsApp & Offers', icon: MessageCircle },
    { id: 'history', label: 'Bill History', icon: History },
    { id: 'reports', label: 'Sales Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    ...(isWebMode ? [{ id: 'subscription' as NavigationTab, label: 'Subscription', icon: Crown }] : []),
    ...(subscription?.isSuperAdmin
      ? [{ id: 'admin' as NavigationTab, label: 'Super Admin', icon: ShieldCheck }]
      : []),
  ];

  const allowed = subscription?.allowedScreens;
  const menuItems = allMenuItems.filter((item) => {
    if (item.id === 'admin') return Boolean(subscription?.isSuperAdmin);
    if (!isWebMode || !allowed || allowed.length === 0 || subscription?.isSuperAdmin) return true;
    return allowed.includes(item.id);
  });

  const handleSelect = (tab: NavigationTab) => {
    onTabChange(tab);
    onCloseMobile?.();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 shadow-xl select-none flex-shrink-0 h-full transform transition-transform duration-200 ease-out ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="overflow-y-auto flex-1">
          <div className="p-5 border-b border-slate-800/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 via-rose-600 to-red-500 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-red-600/30">
                V
              </div>
              <div>
                <h1 className="font-bold text-lg text-white tracking-tight flex items-center gap-1.5">
                  VND Tech
                </h1>
                <p className="text-[11px] text-slate-400 font-medium tracking-wide uppercase">
                  Billing & Inventory
                </p>
              </div>
            </div>

            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Navigation Menu */}
          <nav className="p-3 space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-md shadow-red-600/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                        isActive ? 'text-white' : 'text-slate-400 group-hover:text-rose-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Footer */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/40 space-y-2">
          {isWebMode && subscription && !subscription.isSuperAdmin && (
            <div className="px-3 py-2 rounded-lg bg-slate-800/70 border border-slate-700/70 text-[11px] flex items-center justify-between">
              <span className="font-semibold text-slate-300">{subscription.plan}</span>
              <span className="text-emerald-400 font-bold">
                {subscription.plan === 'LIFETIME' ? 'Unlimited' : `${subscription.daysRemaining}d left`}
              </span>
            </div>
          )}
          {isWebMode && onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-600/20 border border-rose-500/20 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
          <p className="text-[10px] text-slate-500 text-center">
            VND Tech Billing v1.0.0
          </p>
        </div>
      </aside>
    </>
  );
};
