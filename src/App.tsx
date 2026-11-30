import React, { useState, useEffect } from 'react';
import { ActiveTab, DateRecord, ExpenseItem, ThemeMode } from './types';
import {
  getTodayString,
  getPreviousDateString,
  getNextDateString,
  formatDisplayDate,
} from './utils/dateUtils';
import {
  getRecordForDate,
  saveRecordForDate,
  calculateRecordTotals,
  resetAllDataToDefault,
} from './utils/storage';
import { subscribeDailyRecords } from './services/firestoreService';
import { exportToExcel } from './utils/excel';
import { getSavedTheme, saveTheme, applyThemeToDocument } from './utils/theme';
import { getTodayInvoices } from './utils/invoiceStorage';
import { auth, ALLOWED_ADMIN_EMAIL, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';

// UI Components
import { LoginScreen } from './components/LoginScreen';
import { TitleBar } from './components/TitleBar';
import { DateNavigator } from './components/DateNavigator';
import { QuickStatsBar } from './components/QuickStatsBar';
import { SidebarNavigation } from './components/SidebarNavigation';
import { HomeDashboardTab } from './components/HomeDashboardTab';
import { LiveOrdersTab } from './components/LiveOrdersTab';
import { TableBillingTab } from './components/TableBillingTab';
import { TodayInvoicesListView } from './components/TodayInvoicesListView';
import { VendorsTab } from './components/VendorsTab';
import { ReportsDashboardTab } from './components/ReportsDashboardTab';
import { QRTableManager } from './components/QROrdering/QRTableManager';
import { TableOrderPage } from './components/QROrdering/TableOrderPage';
import { DeliveryOrderPage } from './components/DeliveryPortal/DeliveryOrderPage';
import { GlobalQROrderListener } from './components/QROrdering/GlobalQROrderListener';
import { MenuManagerTab } from './components/MenuManager/MenuManagerTab';
import { ElectronGuideModal } from './components/ElectronGuideModal';
import { PrinterSettingsModal } from './components/PrinterSettingsModal';
import { OrderNotificationSettingsModal } from './components/OrderNotificationSettingsModal';
import { TableBill } from './types/billingTypes';
import { subscribeTables, subscribeInvoices } from './services/firestoreService';
import { saveOrUpdateInvoiceAsync } from './utils/invoiceStorage';
import { resetTableBill, saveAllTableStates } from './utils/billingStorage';
import { markQROrdersSettledForTable } from './services/qrOrderService';
import { releaseTable } from './services/tableSessionService';

import { FileSpreadsheet } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [accessDeniedError, setAccessDeniedError] = useState<string | null>(null);

  const [currentDate, setCurrentDate] = useState<string>(getTodayString());
  const [recordsMap, setRecordsMap] = useState<Record<string, DateRecord>>({});
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isElectronGuideOpen, setIsElectronGuideOpen] = useState<boolean>(false);
  const [isPrinterSettingsOpen, setIsPrinterSettingsOpen] = useState<boolean>(false);
  const [isSoundSettingsOpen, setIsSoundSettingsOpen] = useState<boolean>(false);
  const [currentTheme, setCurrentTheme] = useState<ThemeMode>(getSavedTheme());

  // Table selection and active orders state
  const [selectedBillingTableId, setSelectedBillingTableId] = useState<number>(1);
  const [activeTables, setActiveTables] = useState<Record<number, TableBill>>({});
  const [todayInvoicesLive, setTodayInvoicesLive] = useState<TableBill[]>([]);

  // Customer Home Delivery URL Detection
  const isDeliveryOrderRoute =
    window.location.pathname.startsWith('/delivery') ||
    window.location.hash.startsWith('#/delivery') ||
    window.location.hash.startsWith('#delivery') ||
    window.location.search.includes('delivery=') ||
    window.location.search.includes('channel=delivery');

  if (isDeliveryOrderRoute) {
    return <DeliveryOrderPage />;
  }

  // Customer QR Ordering URL Detection
  const isCustomerOrderRoute =
    window.location.pathname.startsWith('/order') ||
    window.location.search.includes('table=') ||
    window.location.hash.startsWith('#/order') ||
    window.location.hash.startsWith('#order');

  if (isCustomerOrderRoute) {
    return <TableOrderPage />;
  }

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const email = user.email?.toLowerCase() || '';
        if (email === ALLOWED_ADMIN_EMAIL.toLowerCase()) {
          setCurrentUser(user);
          setAccessDeniedError(null);
        } else {
          // Reject and sign out unpermitted user
          await logout();
          setCurrentUser(null);
          setAccessDeniedError(
            `Access Denied: Account (${user.email || 'No email'}) is not authorized to access Batchelors Cafe POS. Access is strictly restricted to ${ALLOWED_ADMIN_EMAIL}.`
          );
        }
      } else {
        setCurrentUser(null);
      }
      setAuthLoading(false);
    });

    return () => unsubAuth();
  }, []);

  // Load records from Firestore real-time listener and apply saved theme on mount (only when authenticated)
  useEffect(() => {
    applyThemeToDocument(currentTheme);

    if (!currentUser) return;

    const unsubscribe = subscribeDailyRecords((map) => {
      setRecordsMap(map);
    });

    const unsubTables = subscribeTables((tables) => {
      setActiveTables(tables);
    });

    const unsubInvoices = subscribeInvoices((invoices) => {
      setTodayInvoicesLive(invoices);
    });

    return () => {
      unsubscribe();
      unsubTables();
      unsubInvoices();
    };
  }, [currentUser]);

  // Compute Active Orders Count with Deduplication for Sidebar Badge
  const activeOrdersCount = React.useMemo(() => {
    const activeKeys = new Set<string>();

    Object.values(activeTables).forEach((tb) => {
      if (tb && tb.items && tb.items.length > 0) {
        const isSettled = tb.payment?.isSettled || tb.status === 'PAID';
        if (!isSettled) {
          const key = tb.billNo && tb.billNo > 0 ? `bill_${tb.billNo}` : `table_${tb.tableId}`;
          activeKeys.add(key);
        }
      }
    });

    todayInvoicesLive.forEach((inv) => {
      const isSettled = inv.payment?.isSettled || inv.status === 'PAID';
      if (!isSettled && inv.items && inv.items.length > 0) {
        const key = inv.billNo && inv.billNo > 0 ? `bill_${inv.billNo}` : (inv.invoiceId || inv.id || `inv_${Date.now()}`);
        activeKeys.add(key);
      }
    });

    return activeKeys.size;
  }, [activeTables, todayInvoicesLive]);

  // Keyboard navigation shortcuts (Alt+H for Home, Alt+L for Live Orders, Alt+1 for Billing)
  useEffect(() => {
    if (!currentUser) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) {
        if (e.key === 'h' || e.key === 'H' || e.key === '0') {
          e.preventDefault();
          setActiveTab('home');
        } else if (e.key === 'l' || e.key === 'L') {
          e.preventDefault();
          setActiveTab('live_orders');
        } else if (e.key === '1') {
          e.preventDefault();
          setActiveTab('billing');
        } else if (e.key === '2') {
          e.preventDefault();
          setActiveTab('invoices');
        } else if (e.key === '6') {
          e.preventDefault();
          setActiveTab('reports');
        } else if (e.key === '7') {
          e.preventDefault();
          setActiveTab('vendors');
        } else if (e.key === '8') {
          e.preventDefault();
          setActiveTab('qr_manager');
        } else if (e.key === '9') {
          e.preventDefault();
          setActiveTab('menu_manager');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser]);

  // Handle Sign Out
  const handleSignOut = async () => {
    await logout();
    setCurrentUser(null);
    setAccessDeniedError(null);
  };

  // Auth Loading Screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-mono text-slate-400">Verifying session...</p>
        </div>
      </div>
    );
  }

  // Login Screen if not authenticated or access denied
  if (!currentUser) {
    return <LoginScreen accessError={accessDeniedError} />;
  }


  // Theme Change Handler
  const handleThemeChange = (newTheme: ThemeMode) => {
    setCurrentTheme(newTheme);
    saveTheme(newTheme);
  };

  // Get active date record
  const currentRecord: DateRecord = getRecordForDate(currentDate, recordsMap);

  // Refresh records state helper (state automatically synchronized via Firestore subscription)
  const refreshRecords = () => {
    // No-op: Firestore real-time onSnapshot updates recordsMap automatically
  };

  // Change Date Handler
  const handleDateChange = (newDateStr: string) => {
    setCurrentDate(newDateStr);
  };

  // 1. Save Opening Balance Handler (Tab 1)
  const handleSaveOpening = (cash: number, upi: number) => {
    const updated: DateRecord = {
      ...currentRecord,
      openingCash: cash,
      openingUpi: upi,
      openingSaved: true,
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  // 2. Add Expense Handler (Tab 2)
  const handleAddExpense = (newExpenseData: Omit<ExpenseItem, 'id' | 'time'>) => {
    const timeStr = new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const newItem: ExpenseItem = {
      ...newExpenseData,
      id: 'exp_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      time: timeStr,
    };

    const updated: DateRecord = {
      ...currentRecord,
      expenses: [...(currentRecord.expenses || []), newItem],
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  // Delete Expense Handler
  const handleDeleteExpense = (expenseId: string) => {
    const updatedExpenses = (currentRecord.expenses || []).filter((e) => e.id !== expenseId);
    const updated: DateRecord = {
      ...currentRecord,
      expenses: updatedExpenses,
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  const handleDeleteExpenseForDate = (dateStr: string, expenseId: string) => {
    const rec = getRecordForDate(dateStr, recordsMap);
    const updatedExpenses = (rec.expenses || []).filter((e) => e.id !== expenseId);
    const updated: DateRecord = {
      ...rec,
      expenses: updatedExpenses,
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  // Update Expense Handler
  const handleUpdateExpense = (updatedExpense: ExpenseItem) => {
    const updatedExpenses = (currentRecord.expenses || []).map((e) =>
      e.id === updatedExpense.id ? updatedExpense : e
    );

    const updated: DateRecord = {
      ...currentRecord,
      expenses: updatedExpenses,
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  const handleUpdateExpenseForDate = (dateStr: string, updatedExpense: ExpenseItem) => {
    const rec = getRecordForDate(dateStr, recordsMap);
    const updatedExpenses = (rec.expenses || []).map((e) =>
      e.id === updatedExpense.id ? updatedExpense : e
    );

    const updated: DateRecord = {
      ...rec,
      expenses: updatedExpenses,
    };

    saveRecordForDate(updated);
    refreshRecords();
  };

  // 3. Final Save & Settlement Handler (Tab 3)
  const handleSaveSalesAndFinalize = (salesCash: number, salesUpi: number, notes?: string) => {
    const updatedToday: DateRecord = {
      ...currentRecord,
      salesCash,
      salesUpi,
      notes: notes || currentRecord.notes,
      isFinalSaved: true,
    };

    saveRecordForDate(updatedToday);

    // Auto-carryover to Tomorrow's Opening Balance!
    const totals = calculateRecordTotals(updatedToday);
    const tomorrowStr = getNextDateString(currentDate);
    const tomorrowRecord = getRecordForDate(tomorrowStr);

    // Only update tomorrow's opening if tomorrow hasn't been final saved yet
    if (!tomorrowRecord.isFinalSaved) {
      const updatedTomorrow: DateRecord = {
        ...tomorrowRecord,
        openingCash: totals.closingCash,
        openingUpi: totals.closingUpi,
      };
      saveRecordForDate(updatedTomorrow);
    }

    refreshRecords();
  };

  // Handle auto-syncing table billing sales into today's ledger
  const handleAddSalesFromTable = (cashAmount: number, upiAmount: number) => {
    const updatedToday: DateRecord = {
      ...currentRecord,
      salesCash: (currentRecord.salesCash || 0) + cashAmount,
      salesUpi: (currentRecord.salesUpi || 0) + upiAmount,
      updatedAt: new Date().toISOString(),
    };
    saveRecordForDate(updatedToday);
    refreshRecords();
  };

  // Export to Excel for current record or all records
  const handleExportExcelCurrent = () => {
    exportToExcel([currentRecord], `Batchelors_Cafe_${currentDate}`);
  };

  // Reset sample data handler
  const handleResetData = () => {
    if (confirm('Reset database to default sample cafe data?')) {
      const freshSeed = resetAllDataToDefault();
      setRecordsMap(freshSeed);
      setCurrentDate(getTodayString());
    }
  };

  // Count open/unsettled invoices for sidebar badge
  const todayInvoicesList = getTodayInvoices();
  const openInvoicesCount = todayInvoicesList.filter(
    (inv) => !inv.payment?.isSettled && inv.status !== 'PAID'
  ).length;

  // Authoritative Shared Settlement Handler for Live Orders & Billing
  const handleSharedSettleBill = async (finalBill: TableBill, cashAdded: number, upiAdded: number) => {
    // 1. Save invoice to Firestore & await write confirmation
    if (finalBill.items && finalBill.items.length > 0) {
      await saveOrUpdateInvoiceAsync(finalBill);
    }

    // 2. Log sale into daily ledger
    if (cashAdded > 0 || upiAdded > 0) {
      handleAddSalesFromTable(cashAdded, upiAdded);
    }

    // 3. Mark QR orders settled & release session if dine-in table
    if (finalBill.tableId >= 1 && finalBill.tableId <= 6) {
      await markQROrdersSettledForTable(finalBill.tableId).catch((err) => {
        console.warn('Could not mark QR orders settled:', err);
      });

      await releaseTable(finalBill.tableId).catch((err) => {
        console.warn('Could not release table session:', err);
      });
    }

    // 4. Reset table in tables collection & local state
    const freshBill = resetTableBill(finalBill.tableId);
    const updated = { ...activeTables, [finalBill.tableId]: freshBill };
    setActiveTables(updated);
    saveAllTableStates(updated);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header Bar */}
      <TitleBar
        currentDate={currentDate}
        isOpeningSaved={currentRecord.openingSaved}
        isFinalSaved={currentRecord.isFinalSaved}
        userEmail={currentUser.email}
        onSignOut={handleSignOut}
        onExportExcel={handleExportExcelCurrent}
        onResetData={handleResetData}
        onOpenPrinterSettings={() => setIsPrinterSettingsOpen(true)}
        onOpenSoundSettings={() => setIsSoundSettingsOpen(true)}
      />

      {/* Main Full-Height Vertical Sidebar + Main Canvas Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Vertical Menu */}
        <SidebarNavigation
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          activeOrdersCount={activeOrdersCount}
          unsettledInvoicesCount={openInvoicesCount}
          expensesCount={currentRecord.expenses?.length || 0}
        />

        {/* Right Main Content Panel */}
        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          {/* Top Date Navigator Bar & Quick Stats - Home Tab Only */}
          {activeTab === 'home' && (
            <div className="bg-slate-100 border-b border-slate-200 sticky top-0 z-10">
              <DateNavigator currentDate={currentDate} onDateChange={handleDateChange} />
              <QuickStatsBar record={currentRecord} onNavigateTab={(tab) => setActiveTab(tab as any)} />
            </div>
          )}

          {/* Active Tab View Rendering */}
          <main className={activeTab === 'billing' ? "flex-1 w-full max-w-full p-2 sm:p-4 bg-slate-100" : "flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6"}>
            {activeTab === 'home' && (
              <HomeDashboardTab
                recordsMap={recordsMap}
                currentDate={currentDate}
                onSelectDate={handleDateChange}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'live_orders' && (
              <LiveOrdersTab
                onViewOrder={(tableId) => {
                  setSelectedBillingTableId(tableId);
                  setActiveTab('billing');
                }}
                onSettleOrder={handleSharedSettleBill}
                onNavigateToBilling={(tableId = 1) => {
                  setSelectedBillingTableId(tableId);
                  setActiveTab('billing');
                }}
              />
            )}

            {activeTab === 'billing' && (
              <TableBillingTab
                initialTableId={selectedBillingTableId}
                onAddSalesToToday={handleAddSalesFromTable}
                onNavigateToLiveOrders={() => setActiveTab('live_orders')}
              />
            )}

            {activeTab === 'invoices' && (
              <TodayInvoicesListView onOpenTableBilling={() => setActiveTab('billing')} />
            )}

            {activeTab === 'vendors' && <VendorsTab currentDate={currentDate} />}

            {activeTab === 'reports' && (
              <ReportsDashboardTab
                recordsMap={recordsMap}
                currentDate={currentDate}
                onSelectDate={handleDateChange}
              />
            )}

            {activeTab === 'qr_manager' && (
              <QRTableManager onOpenSoundSettings={() => setIsSoundSettingsOpen(true)} />
            )}

            {activeTab === 'menu_manager' && (
              <MenuManagerTab />
            )}
          </main>

          {/* App Footer Status Bar */}
          <footer className="bg-slate-900 border-t border-slate-800 px-4 py-2 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 select-none shadow-inner shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Batchelors Cafe POS Ledger:{' '}
                <strong className="text-slate-200 font-semibold">Local Storage DB Connected</strong>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span>
                Active Date: <strong className="text-amber-400 font-mono">{currentDate}</strong>
              </span>
              <span className="text-slate-600">|</span>
              <button
                onClick={() => exportToExcel(Object.values(recordsMap), 'Batchelors_Cafe')}
                className="text-amber-400 hover:text-amber-300 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export XLSX</span>
              </button>
            </div>
          </footer>
        </div>
      </div>

      {/* Windows Native / Electron Architecture Modal */}
      <ElectronGuideModal
        isOpen={isElectronGuideOpen}
        onClose={() => setIsElectronGuideOpen(false)}
      />

      {/* ESC/POS Thermal Printer Settings Modal */}
      <PrinterSettingsModal
        isOpen={isPrinterSettingsOpen}
        onClose={() => setIsPrinterSettingsOpen(false)}
      />

      {/* Order Notification Sounds & Alerts Settings Modal */}
      <OrderNotificationSettingsModal
        isOpen={isSoundSettingsOpen}
        onClose={() => setIsSoundSettingsOpen(false)}
      />

      {/* Global Staff Alert Notification & Chime for Incoming Customer QR Orders */}
      <GlobalQROrderListener onNavigateToBilling={() => setActiveTab('billing')} />
    </div>
  );
}
