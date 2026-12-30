import React, { useState, useEffect } from 'react';
import { PlusCircle, Calendar, Clock, Store, Menu } from 'lucide-react';
import { NavigationTab, BusinessInfo } from '../types';

interface HeaderProps {
  activeTab: NavigationTab;
  businessInfo?: BusinessInfo;
  onNewBill: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenMobileMenu?: () => void;
  onOpenProfile?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  businessInfo,
  onNewBill,
  onOpenMobileMenu,
  onOpenProfile,
}) => {
  const [time, setTime] = useState<string>('');
  const [date, setDate] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
      setDate(
        now.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const getPageTitle = (tab: NavigationTab) => {
    switch (tab) {
      case 'dashboard':
        return { title: 'Business Dashboard', subtitle: 'Real-time sales, inventory & performance metrics' };
      case 'billing':
        return { title: 'New Billing & Invoice', subtitle: 'Fast POS, barcode scan & GST compliant invoicing' };
      case 'products':
        return { title: 'Product Catalog', subtitle: 'Manage product pricing, GST rates, codes and units' };
      case 'inventory':
        return { title: 'Inventory Management', subtitle: 'Track physical stock, adjustments & low stock alerts' };
      case 'customers':
        return { title: 'Customer Directory', subtitle: 'Customer profiles, purchase records & GST details' };
      case 'whatsapp':
        return { title: 'WhatsApp & Offers', subtitle: 'Share invoices and customer promotional broadcasts' };
      case 'history':
        return { title: 'Bill History', subtitle: 'Search, view, print, reprint or cancel past invoices' };
      case 'reports':
        return { title: 'Sales & Tax Reports', subtitle: 'In-depth financial reports, GST summaries & export' };
      case 'settings':
        return { title: 'Software Settings', subtitle: 'Store details, printer setup, cloud sync and backup' };
      case 'profile':
        return { title: 'Company Profile', subtitle: 'View and update your registered company details' };
      case 'subscription':
        return { title: 'My Subscription', subtitle: 'Current plan, trial days & upgrade options' };
      case 'master-company':
        return { title: 'Master • Company', subtitle: 'Create and manage company accounts & schemas' };
      case 'master-groups':
        return { title: 'Master • User Group', subtitle: 'Define user groups and allowed screens' };
      case 'master-users':
        return { title: 'Master • User', subtitle: 'Create company users and assign user groups' };
      default:
        return { title: 'VND Tech Billing', subtitle: 'Business Technology Solutions' };
    }
  };

  const { title, subtitle } = getPageTitle(activeTab);

  return (
    <header className="h-16 md:h-18 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-3 shadow-xs select-none flex-shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 active:bg-slate-200"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="min-w-0">
          <h2 className="text-base md:text-xl font-bold text-slate-800 tracking-tight truncate">{title}</h2>
          <p className="hidden sm:block text-xs text-slate-500 font-medium truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
        {/* Business Badge */}
        <button
          type="button"
          onClick={onOpenProfile}
          className="hidden lg:flex items-center gap-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
          title="View & Edit Company Profile"
        >
          <Store className="w-3.5 h-3.5 text-rose-600" />
          <span>{businessInfo?.name || 'VND Tech Enterprises'}</span>
          {businessInfo?.gstin && (
            <span className="text-[10px] text-slate-400 font-normal border-l border-slate-300 pl-2">
              GST: {businessInfo.gstin}
            </span>
          )}
        </button>

        {/* Date & Time */}
        <div className="hidden md:flex items-center gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{date}</span>
          </div>
          <div className="flex items-center gap-1.5 border-l border-slate-300 pl-2 font-mono font-medium text-slate-800">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{time}</span>
          </div>
        </div>

        {/* Quick Action: New Bill */}
        {activeTab !== 'billing' && (
          <button
            onClick={onNewBill}
            className="flex items-center gap-1.5 md:gap-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 active:from-red-800 active:to-rose-800 text-white px-3 py-1.5 md:px-4 md:py-2 rounded-lg text-xs md:text-sm font-semibold shadow-md shadow-red-600/25 transition-all duration-150"
          >
            <PlusCircle className="w-4 h-4" />
            <span className="hidden sm:inline">+ New Bill</span>
            <span className="sm:hidden">Bill</span>
          </button>
        )}
      </div>
    </header>
  );
};
