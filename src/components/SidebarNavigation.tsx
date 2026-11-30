import React from 'react';
import { ActiveTab } from '../types';
import {
  Home,
  Receipt,
  FileText,
  Wallet,
  ShoppingCart,
  CheckCircle2,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Sparkles,
  Layers,
  Calendar,
  Building2,
  CloudCheck,
  Cloud,
  QrCode,
  Utensils,
  Flame,
} from 'lucide-react';

interface SidebarNavigationProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeOrdersCount?: number;
  unsettledInvoicesCount?: number;
  expensesCount?: number;
  vendorsCount?: number;
}

export const SidebarNavigation: React.FC<SidebarNavigationProps> = ({
  activeTab,
  onSelectTab,
  isCollapsed,
  onToggleCollapse,
  activeOrdersCount = 0,
  unsettledInvoicesCount = 0,
  expensesCount = 0,
}) => {
  const navItems: {
    id: ActiveTab;
    label: string;
    subLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    badgeColor?: string;
    hotkey: string;
  }[] = [
    {
      id: 'home',
      label: 'HOME',
      subLabel: 'Overview & Charts',
      icon: Home,
      hotkey: 'Alt+H',
    },
    {
      id: 'live_orders',
      label: 'LIVE ORDERS',
      subLabel: 'Active Cafe Orders',
      icon: Flame,
      badge: activeOrdersCount > 0 ? `${activeOrdersCount} Active` : undefined,
      badgeColor: 'bg-rose-600',
      hotkey: 'Alt+L',
    },
    {
      id: 'billing',
      label: 'BILLING',
      subLabel: 'POS & Order Terminal',
      icon: Layers,
      hotkey: 'Alt+1',
    },
    {
      id: 'invoices',
      label: 'INVOICES',
      subLabel: 'All Today Invoices',
      icon: FileText,
      badge: unsettledInvoicesCount > 0 ? `${unsettledInvoicesCount} Open` : undefined,
      hotkey: 'Alt+2',
    },
    {
      id: 'vendors',
      label: 'VENDORS & DUES',
      subLabel: 'Purchases & Payments',
      icon: Building2,
      badge: 'Vendors',
      hotkey: 'Alt+7',
    },
    {
      id: 'reports',
      label: 'REPORTS',
      subLabel: 'Analytics & Ledger',
      icon: BarChart3,
      badge: 'Charts',
      hotkey: 'Alt+6',
    },
    {
      id: 'qr_manager',
      label: 'QR CODE TABLES',
      subLabel: 'Self-Ordering QR Codes',
      icon: QrCode,
      badge: 'QR',
      hotkey: 'Alt+8',
    },
    {
      id: 'menu_manager',
      label: 'MENU & IMAGES',
      subLabel: 'Products & Bulk Upload',
      icon: Utensils,
      badge: 'Menu',
      hotkey: 'Alt+9',
    },
  ];

  return (
    <aside
      aria-label="Sidebar Navigation"
      className={`bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col justify-between transition-all duration-300 shrink-0 select-none z-20 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Top Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
        {!isCollapsed && (
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div className="leading-tight">
              <h1 className="font-black text-sm text-white tracking-tight font-sans truncate">
                Batchelors Cafe
              </h1>
              <span className="text-[10px] text-rose-400 font-mono font-bold uppercase tracking-wider block">
                POS & Invoicing
              </span>
            </div>
          </div>
        )}

        {isCollapsed && (
          <div className="w-9 h-9 mx-auto rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-sm">
            <Coffee className="w-5 h-5" />
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-100 transition cursor-pointer border border-slate-700/80"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Main 6 Tab Vertical Navigation Menu */}
      <nav className="p-3 space-y-1.5 flex-1 overflow-y-auto">
        <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-widest text-slate-500 font-mono">
          {!isCollapsed ? 'Navigation Menu' : 'Menu'}
        </div>

        {navItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={`${item.label} (${item.hotkey})`}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl transition cursor-pointer text-left font-sans group relative ${
                isActive
                  ? 'bg-rose-600 text-white font-black shadow-sm border border-rose-500'
                  : 'hover:bg-slate-800/80 text-slate-300 hover:text-white font-bold border border-transparent'
              }`}
            >
              <IconComponent
                className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-rose-400'
                }`}
              />

              {!isCollapsed && (
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs uppercase font-extrabold tracking-wide truncate">
                      {item.label}
                    </span>
                    {item.badge && (
                      <span
                        className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          isActive
                            ? 'bg-rose-700 text-rose-100 border-rose-500'
                            : 'bg-slate-800 text-slate-300 border-slate-700/80'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] block truncate font-medium ${
                      isActive ? 'text-rose-100 font-bold' : 'text-slate-500'
                    }`}
                  >
                    {item.subLabel}
                  </span>
                </div>
              )}

              {/* Active Indicator Bar */}
              {isActive && (
                <div className="absolute left-0 top-2 bottom-2 w-1.5 bg-white rounded-r-full" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Footer Info */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 text-[11px] text-slate-400 space-y-2">
        {!isCollapsed ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
              <span className="flex items-center gap-1 text-slate-400">
                <Cloud className="w-3 h-3 text-emerald-400" />
                DATABASE
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/30">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Cloud Synced
              </span>
            </div>
            <p className="text-[10px] text-slate-400 leading-tight">
              Shared Firestore database active across all devices
            </p>
          </div>
        ) : (
          <div className="text-center text-[10px] text-emerald-400 font-mono font-bold flex flex-col items-center gap-0.5" title="Cloud Synced - Firestore Active">
            <CloudCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-[9px]">SYNC</span>
          </div>
        )}
      </div>
    </aside>
  );
};
