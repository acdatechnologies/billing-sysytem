import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  Package,
  History,
  Menu,
} from 'lucide-react';
import { NavigationTab } from '../types';

interface MobileBottomNavProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  onOpenMenu: () => void;
  allowedScreens?: string[];
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenMenu,
  allowedScreens,
}) => {
  const allNavItems: {
    id: NavigationTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'billing', label: 'Bill', icon: Receipt },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'history', label: 'History', icon: History },
  ];

  const navItems = allowedScreens?.length
    ? allNavItems.filter((item) => allowedScreens.includes(item.id))
    : allNavItems;

  const isMoreActive = [
    'inventory',
    'customers',
    'reports',
    'settings',
    'subscription',
    'master-company',
    'master-groups',
    'master-users',
  ].includes(activeTab);

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onTabChange(item.id)}
            className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors min-w-[56px] ${
              isActive
                ? 'text-rose-600 bg-rose-50/80'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className={`w-5 h-5 ${isActive ? 'text-rose-600' : 'text-slate-500'}`} />
            <span className="text-[10px] font-semibold mt-0.5">{item.label}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={onOpenMenu}
        className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-colors min-w-[56px] ${
          isMoreActive ? 'text-rose-600 bg-rose-50/80' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <Menu className="w-5 h-5" />
        <span className="text-[10px] font-semibold mt-0.5">More</span>
      </button>
    </nav>
  );
};
