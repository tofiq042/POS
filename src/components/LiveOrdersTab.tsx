import React, { useState, useEffect, useMemo } from 'react';
import { TableBill, CartItem as CartItemType, PaymentMethodType } from '../types/billingTypes';
import { subscribeTables, subscribeInvoices, getIndiaBusinessDate } from '../services/firestoreService';
import { printThermalInvoice, printThermalKot } from '../utils/printUtils';
import {
  Flame,
  Search,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  Receipt,
  ChefHat,
  Printer,
  Eye,
  Filter,
  ArrowUpDown,
  UtensilsCrossed,
  Layers,
  Sparkles,
  Phone,
  User,
  ShoppingBag,
  CreditCard,
  Wallet,
  Tag,
  Check,
  X,
  Plus,
  ArrowRight,
  Wifi,
  WifiOff,
} from 'lucide-react';

interface LiveOrdersTabProps {
  onViewOrder: (tableId: number) => void;
  onSettleOrder: (bill: TableBill, cashAdded: number, upiAdded: number) => Promise<void>;
  onClearOrder?: (tableId: number) => void;
  onNavigateToBilling: (tableId?: number) => void;
}

type OrderViewMode = 'ACTIVE' | 'AWAITING_SETTLEMENT' | 'SETTLED';
type OrderFilterType = 'ALL' | 'DINE_IN' | 'TAKEAWAY' | 'PAYMENT_PENDING' | 'READY_TO_SETTLE';
type OrderSortType = 'NEWEST' | 'OLDEST' | 'AMOUNT_DESC' | 'AMOUNT_ASC';

export const LiveOrdersTab: React.FC<LiveOrdersTabProps> = ({
  onViewOrder,
  onSettleOrder,
  onClearOrder,
  onNavigateToBilling,
}) => {
  // Real-time raw data states
  const [tablesMap, setTablesMap] = useState<Record<number, TableBill>>({});
  const [todayInvoices, setTodayInvoices] = useState<TableBill[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting'>('connected');
  const [lastSyncTime, setLastSyncTime] = useState<string>(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  // UI Navigation & Filter States
  const [viewMode, setViewMode] = useState<OrderViewMode>('ACTIVE');
  const [filterType, setFilterType] = useState<OrderFilterType>('ALL');
  const [sortType, setSortType] = useState<OrderSortType>('NEWEST');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Settlement Modal State
  const [settlementOrder, setSettlementOrder] = useState<TableBill | null>(null);
  const [settlePaymentMethod, setSettlePaymentMethod] = useState<PaymentMethodType>('CASH');
  const [settleCashTendered, setSettleCashTendered] = useState<string>('');
  const [settleUpiRef, setSettleUpiRef] = useState<string>('');
  const [settlePartCash, setSettlePartCash] = useState<string>('');
  const [settlePartUpi, setSettlePartUpi] = useState<string>('');
  const [isSettlingOrder, setIsSettlingOrder] = useState<boolean>(false);
  const [settlementNotice, setSettlementNotice] = useState<string | null>(null);

  // Print Notice Toast
  const [printToast, setPrintToast] = useState<string | null>(null);

  // Monitor Network Online / Offline for Connection Status Indicator
  useEffect(() => {
    const handleOnline = () => setConnectionStatus('connected');
    const handleOffline = () => setConnectionStatus('reconnecting');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // 1. Real-time Subscription to Firestore Tables (Dine-In 1..6 & Takeaway 0)
  useEffect(() => {
    try {
      const unsubTables = subscribeTables((freshTables) => {
        setTablesMap(freshTables);
        setConnectionStatus('connected');
        setLastSyncTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      });

      return () => unsubTables();
    } catch (err) {
      console.error('Error establishing tables subscription:', err);
      setConnectionStatus('reconnecting');
    }
  }, []);

  // 2. Real-time Subscription to Today's Invoices (Settled & Saved Records)
  useEffect(() => {
    try {
      const unsubInvoices = subscribeInvoices((freshInvoices) => {
        setTodayInvoices(freshInvoices);
        setConnectionStatus('connected');
        setLastSyncTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      });

      return () => unsubInvoices();
    } catch (err) {
      console.error('Error establishing invoices subscription:', err);
      setConnectionStatus('reconnecting');
    }
  }, []);

  // Format INR currency
  const formatINR = (val: number) =>
    `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Calculate elapsed time text
  const getElapsedMinutesText = (timestampStr?: string) => {
    if (!timestampStr) return 'Just now';
    try {
      const parsedTime = new Date(timestampStr).getTime();
      if (isNaN(parsedTime)) return 'Active';
      const diffMs = Date.now() - parsedTime;
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins === 1) return '1 min ago';
      if (mins < 60) return `${mins} mins ago`;
      const hrs = Math.floor(mins / 60);
      return `${hrs}h ${mins % 60}m ago`;
    } catch {
      return 'Active';
    }
  };

  // =========================================================================
  // EXTRACT AUTHORITATIVE ORDERS WITH DEDUPLICATION (Stable ID)
  // =========================================================================
  const { activeOrders, awaitingSettlementOrders, settledOrders } = useMemo(() => {
    const activeMap = new Map<string, TableBill>();
    const settledList: TableBill[] = [];

    // A. Gather Active Table Orders from tablesMap (Tables 1..6 & Takeaway 0)
    Object.values(tablesMap).forEach((tb) => {
      if (tb && tb.items && tb.items.length > 0) {
        const isSettled = tb.payment?.isSettled || tb.status === 'PAID';
        if (!isSettled) {
          // Generate stable unique identity
          const stableId = tb.billNo && tb.billNo > 0 ? `bill_${tb.billNo}` : `table_${tb.tableId}`;
          activeMap.set(stableId, tb);
        }
      }
    });

    // B. Gather Invoices from today: Check if unsettled or settled
    todayInvoices.forEach((inv) => {
      const isSettled = inv.payment?.isSettled || inv.status === 'PAID';
      const stableId = inv.billNo && inv.billNo > 0 ? `bill_${inv.billNo}` : (inv.invoiceId || inv.id || `inv_${Date.now()}`);

      if (isSettled) {
        settledList.push(inv);
      } else if (inv.items && inv.items.length > 0) {
        // Unsettled invoice (e.g. saved bill awaiting payment):
        // If not already present with fresh table data, include it
        if (!activeMap.has(stableId)) {
          activeMap.set(stableId, inv);
        }
      }
    });

    const activeArray = Array.from(activeMap.values());

    // Separate into Active vs Awaiting Settlement
    const awaitingArray = activeArray.filter(
      (ord) => ord.isReadyToSettle || Boolean(ord.billNo && ord.billNo > 0)
    );

    return {
      activeOrders: activeArray,
      awaitingSettlementOrders: awaitingArray,
      settledOrders: settledList,
    };
  }, [tablesMap, todayInvoices]);

  // Determine current list based on View Mode
  const currentViewList = useMemo(() => {
    if (viewMode === 'ACTIVE') return activeOrders;
    if (viewMode === 'AWAITING_SETTLEMENT') return awaitingSettlementOrders;
    return settledOrders;
  }, [viewMode, activeOrders, awaitingSettlementOrders, settledOrders]);

  // Apply Secondary Filters
  const filteredOrders = useMemo(() => {
    let list = [...currentViewList];

    // Filter Type
    if (filterType === 'DINE_IN') {
      list = list.filter((o) => o.tableId > 0 && o.orderType !== 'TAKEAWAY');
    } else if (filterType === 'TAKEAWAY') {
      list = list.filter((o) => o.tableId === 0 || o.orderType === 'TAKEAWAY');
    } else if (filterType === 'PAYMENT_PENDING') {
      list = list.filter((o) => !o.payment?.isSettled && o.status !== 'PAID');
    } else if (filterType === 'READY_TO_SETTLE') {
      list = list.filter((o) => o.isReadyToSettle || Boolean(o.billNo && o.billNo > 0));
    }

    // Search Query (Order #, Table #, Customer name, Phone, Token)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((o) => {
        const billStr = String(o.billNo || '');
        const tokenStr = String(o.tokenNo || '');
        const tableStr = o.tableId === 0 ? 'takeaway' : `table ${o.tableId}`;
        const custName = (o.customerName || '').toLowerCase();
        const custPhone = (o.customerPhone || '').toLowerCase();
        const itemNames = (o.items || []).map((it) => it.name.toLowerCase()).join(' ');

        return (
          billStr.includes(q) ||
          tokenStr.includes(q) ||
          tableStr.includes(q) ||
          String(o.tableId) === q ||
          custName.includes(q) ||
          custPhone.includes(q) ||
          itemNames.includes(q)
        );
      });
    }

    // Sort
    list.sort((a: any, b: any) => {
      if (sortType === 'AMOUNT_DESC') {
        return (b.grandTotal || 0) - (a.grandTotal || 0);
      }
      if (sortType === 'AMOUNT_ASC') {
        return (a.grandTotal || 0) - (b.grandTotal || 0);
      }
      if (sortType === 'OLDEST') {
        const timeA = new Date(a.occupiedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.occupiedAt || b.createdAt || 0).getTime();
        return timeA - timeB;
      }
      // NEWEST First (default)
      const timeB = b.createdAtTimestamp?.toMillis?.() || new Date(b.occupiedAt || b.createdAt || 0).getTime() || (b.billNo || 0);
      const timeA = a.createdAtTimestamp?.toMillis?.() || new Date(a.occupiedAt || a.createdAt || 0).getTime() || (a.billNo || 0);
      return timeB - timeA;
    });

    return list;
  }, [currentViewList, filterType, searchQuery, sortType]);

  // Quick Stats
  const dineInCount = activeOrders.filter((o) => o.tableId > 0 && o.orderType !== 'TAKEAWAY').length;
  const takeawayCount = activeOrders.filter((o) => o.tableId === 0 || o.orderType === 'TAKEAWAY').length;
  const totalActiveValue = activeOrders.reduce((sum, o) => sum + (o.grandTotal || 0), 0);

  // =========================================================================
  // ACTIONS: PRINT KOT & RECEIPT
  // =========================================================================
  const handlePrintKOT = async (bill: TableBill) => {
    try {
      const res = await printThermalKot(bill);
      if (res.success) {
        setPrintToast(`⚡ KOT sent to printer for ${bill.tableId === 0 ? 'Takeaway' : `Table ${bill.tableId}`}`);
      } else {
        setPrintToast(res.message || 'KOT printed');
      }
      setTimeout(() => setPrintToast(null), 4000);
    } catch (e: any) {
      setPrintToast(`Print failed: ${e.message}`);
      setTimeout(() => setPrintToast(null), 4000);
    }
  };

  const handlePrintReceipt = async (bill: TableBill) => {
    try {
      const res = await printThermalInvoice(bill);
      if (res.success) {
        setPrintToast(`⚡ Receipt sent to printer for Bill #${bill.billNo || 'Draft'}`);
      } else {
        setPrintToast(res.message || 'Receipt printed');
      }
      setTimeout(() => setPrintToast(null), 4000);
    } catch (e: any) {
      setPrintToast(`Print failed: ${e.message}`);
      setTimeout(() => setPrintToast(null), 4000);
    }
  };

  // =========================================================================
  // SETTLEMENT MODAL ACTIONS (Reusing existing POS settlement logic)
  // =========================================================================
  const handleOpenSettleModal = (bill: TableBill) => {
    setSettlementOrder(bill);
    setSettlePaymentMethod(bill.payment?.method || 'CASH');
    setSettleCashTendered(bill.grandTotal ? bill.grandTotal.toString() : '');
    setSettleUpiRef('');
    setSettlePartCash('');
    setSettlePartUpi('');
  };

  const handleCloseSettleModal = () => {
    setSettlementOrder(null);
    setIsSettlingOrder(false);
  };

  const handleConfirmSettle = async () => {
    if (!settlementOrder || isSettlingOrder) return;

    setIsSettlingOrder(true);
    try {
      const grandTotal = settlementOrder.grandTotal || 0;
      let cashAdded = 0;
      let upiAdded = 0;

      let paymentObj = {
        method: settlePaymentMethod,
        cashAmount: 0,
        upiAmount: 0,
        tenderedCash: 0,
        changeGiven: 0,
        transactionRef: settleUpiRef,
        isSettled: true,
        settledAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
      };

      if (settlePaymentMethod === 'CASH') {
        const numTendered = parseFloat(settleCashTendered) || grandTotal;
        const changeGiven = Math.max(0, numTendered - grandTotal);
        paymentObj.cashAmount = grandTotal;
        paymentObj.tenderedCash = numTendered;
        paymentObj.changeGiven = changeGiven;
        cashAdded = grandTotal;
      } else if (settlePaymentMethod === 'UPI') {
        paymentObj.upiAmount = grandTotal;
        upiAdded = grandTotal;
      } else {
        // PART PAYMENT
        const parsedCash = parseFloat(settlePartCash) || 0;
        const parsedUpi = parseFloat(settlePartUpi) || 0;
        paymentObj.cashAmount = parsedCash;
        paymentObj.upiAmount = parsedUpi;
        cashAdded = parsedCash;
        upiAdded = parsedUpi;
      }

      const finalBillPayload: TableBill = {
        ...settlementOrder,
        status: 'PAID',
        payment: paymentObj,
        isSaved: true,
        isReadyToSettle: false,
        updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
      };

      // Reuse the authoritative POS settlement handler:
      // Awaits Firestore invoice save, records sales to today's ledger, releases session, resets table
      await onSettleOrder(finalBillPayload, cashAdded, upiAdded);

      setSettlementNotice(
        `Order #${finalBillPayload.billNo || 'Settled'} (${finalBillPayload.tableId === 0 ? 'Takeaway' : `Table ${finalBillPayload.tableId}`}) settled successfully for ${formatINR(grandTotal)}!`
      );
      setTimeout(() => setSettlementNotice(null), 5000);

      handleCloseSettleModal();
    } catch (err: any) {
      console.error('Settlement error on Live Orders:', err);
      alert(`Settlement failed: ${err?.message || 'Database error'}. Order was not cleared.`);
    } finally {
      setIsSettlingOrder(false);
    }
  };

  const grandTotalSettle = settlementOrder?.grandTotal || 0;
  const numTenderedSettle = parseFloat(settleCashTendered) || grandTotalSettle;
  const changeGivenSettle = Math.max(0, numTenderedSettle - grandTotalSettle);

  return (
    <div className="space-y-3 sm:space-y-3.5 animate-fadeIn font-sans">
      {/* Toast & Settlement Notices */}
      {printToast && (
        <div className="fixed top-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl font-mono text-xs font-bold border border-slate-700 shadow-xl flex items-center gap-2 animate-fadeIn">
          <Printer className="w-4 h-4 text-amber-400" />
          <span>{printToast}</span>
        </div>
      )}

      {settlementNotice && (
        <div className="bg-emerald-600 text-white p-3.5 rounded-2xl shadow-sm flex items-center justify-between gap-3 text-xs font-bold animate-fadeIn border border-emerald-500">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
            <span>{settlementNotice}</span>
          </div>
          <button
            onClick={() => setSettlementNotice(null)}
            className="text-white/80 hover:text-white font-black text-sm px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* QUICK STATS SUMMARY TILES */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block uppercase">Active Orders</span>
          <div className="text-xl font-mono font-black text-slate-900 mt-1">
            {activeOrders.length}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">In kitchen / counter</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block uppercase">Dine-In Tables</span>
          <div className="text-xl font-mono font-black text-indigo-600 mt-1">
            {dineInCount}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Seated at tables</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block uppercase">Takeaways</span>
          <div className="text-xl font-mono font-black text-amber-600 mt-1">
            {takeawayCount}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Parcel / Counter</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block uppercase">Active Value</span>
          <div className="text-xl font-mono font-black text-emerald-600 mt-1">
            {formatINR(totalActiveValue)}
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Pending settlement</span>
        </div>
      </div>

      {/* VIEWS & FILTERS BAR */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        {/* Primary View Switcher: Active vs Awaiting Settlement vs Settled */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('ACTIVE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'ACTIVE'
                  ? 'bg-rose-600 text-white shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>Active Orders</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${viewMode === 'ACTIVE' ? 'bg-white text-rose-950 font-black' : 'bg-slate-200 text-slate-700'}`}>
                {activeOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('AWAITING_SETTLEMENT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'AWAITING_SETTLEMENT'
                  ? 'bg-amber-500 text-white shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Awaiting Settlement</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${viewMode === 'AWAITING_SETTLEMENT' ? 'bg-white text-amber-950 font-black' : 'bg-slate-200 text-slate-700'}`}>
                {awaitingSettlementOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('SETTLED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'SETTLED'
                  ? 'bg-emerald-600 text-white shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Settled Orders</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${viewMode === 'SETTLED' ? 'bg-white text-emerald-950 font-black' : 'bg-slate-200 text-slate-700'}`}>
                {settledOrders.length}
              </span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search Bill #, Table #, Guest..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-1 focus:ring-rose-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Secondary Filter Pills & Sort Dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono mr-1">
              Filter:
            </span>
            {(['ALL', 'DINE_IN', 'TAKEAWAY', 'PAYMENT_PENDING', 'READY_TO_SETTLE'] as OrderFilterType[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilterType(f)}
                className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer text-[11px] ${
                  filterType === f
                    ? 'bg-slate-900 text-white shadow-2xs font-extrabold'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f === 'ALL' && 'All'}
                {f === 'DINE_IN' && 'Dine-In'}
                {f === 'TAKEAWAY' && 'Takeaway'}
                {f === 'PAYMENT_PENDING' && 'Payment Pending'}
                {f === 'READY_TO_SETTLE' && 'Ready to Settle'}
              </button>
            ))}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] text-slate-500 font-bold">Sort:</span>
            <select
              value={sortType}
              onChange={(e) => setSortType(e.target.value as OrderSortType)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 focus:outline-none"
            >
              <option value="NEWEST">Newest First</option>
              <option value="OLDEST">Oldest First (Waiting)</option>
              <option value="AMOUNT_DESC">Highest Amount</option>
              <option value="AMOUNT_ASC">Lowest Amount</option>
            </select>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* ORDERS CARDS GRID                                                     */}
      {/* ===================================================================== */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-2xs space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-slate-900 font-sans">
            {viewMode === 'ACTIVE'
              ? 'No Active Orders at the moment'
              : viewMode === 'AWAITING_SETTLEMENT'
              ? 'No Orders Awaiting Settlement'
              : 'No Settled Orders Found'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {viewMode === 'ACTIVE'
              ? 'Create a Dine-In or Takeaway order in Billing to view live orders and manage tickets here.'
              : 'Orders ready for payment will appear here automatically.'}
          </p>
          {viewMode === 'ACTIVE' && (
            <div className="pt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateToBilling(0)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-extrabold text-xs hover:bg-slate-800 transition cursor-pointer"
              >
                + Create Takeaway
              </button>
              <button
                type="button"
                onClick={() => onNavigateToBilling(1)}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-black text-xs hover:bg-rose-700 transition cursor-pointer"
              >
                Open Billing (Table 1)
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredOrders.map((order, idx) => {
            const isDineIn = order.tableId > 0 && order.orderType !== 'TAKEAWAY';
            const isSettled = order.payment?.isSettled || order.status === 'PAID';
            const isReady = order.isReadyToSettle || Boolean(order.billNo && order.billNo > 0);
            const itemsCount = (order.items || []).reduce((sum, it) => sum + (it.qty || 1), 0);
            const creationTimeStr = order.occupiedAt || order.createdAt || '';

            return (
              <div
                key={`ord-${order.billNo || order.tableId || idx}-${order.updatedAt || ''}`}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden relative"
              >
                {/* CARD TOP HEADER: Badges, Order / Table info */}
                <div className="p-4 space-y-3 border-b border-slate-100">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isDineIn ? (
                          <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 text-xs font-black font-mono">
                            TABLE {order.tableId}
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-950 border border-amber-300 text-xs font-black font-mono flex items-center gap-1">
                            <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                            <span>TAKEAWAY</span>
                          </span>
                        )}

                        <span className="text-xs font-mono font-extrabold text-slate-500">
                          {order.billNo ? `Bill #${order.billNo}` : 'Draft Order'}
                        </span>

                        {order.tokenNo > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold">
                            Token #{order.tokenNo}
                          </span>
                        )}
                      </div>

                      {/* Guest info if provided */}
                      {(order.customerName || order.customerPhone) && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate">
                            {order.customerName || 'Guest'}
                            {order.customerPhone ? ` (${order.customerPhone})` : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Status Badge */}
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {isSettled ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-extrabold text-[10px] flex items-center gap-1 font-mono">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>PAID</span>
                        </span>
                      ) : isReady ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 font-black text-[10px] flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>READY TO SETTLE</span>
                        </span>
                      ) : order.isKotSent ? (
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-900 border border-purple-300 font-black text-[10px] flex items-center gap-1 font-mono">
                          <ChefHat className="w-3 h-3 text-purple-600" />
                          <span>KOT SENT</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-300 font-black text-[10px] flex items-center gap-1 font-mono">
                          <Flame className="w-3 h-3 text-sky-600" />
                          <span>ACTIVE</span>
                        </span>
                      )}

                      <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{getElapsedMinutesText(creationTimeStr)}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* ITEMS LIST (Compact, scrollable) */}
                <div className="p-4 flex-1 space-y-2 bg-slate-50/50 text-xs">
                  <div className="flex items-center justify-between text-[11px] font-black text-slate-400 uppercase tracking-wider font-mono">
                    <span>Items ({itemsCount})</span>
                    <span>Price</span>
                  </div>

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {(order.items || []).map((it, itemIdx) => (
                      <div
                        key={`item-${it.id || itemIdx}`}
                        className="flex items-center justify-between gap-2 font-bold"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-rose-600 font-mono font-black shrink-0">
                            {it.qty}×
                          </span>
                          <span className="truncate text-slate-900">{it.name}</span>
                        </div>
                        <span className="font-mono text-slate-700 shrink-0">
                          {formatINR(it.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* FINANCIAL TOTALS BREAKDOWN */}
                <div className="p-4 border-t border-slate-100 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500 font-bold">
                    <span>Subtotal:</span>
                    <span className="font-mono">{formatINR(order.subTotal)}</span>
                  </div>

                  {order.discount > 0 && (
                    <div className="flex justify-between text-rose-600 font-bold">
                      <span className="flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        <span>Discount:</span>
                      </span>
                      <span className="font-mono">- {formatINR(order.discount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                    <div>
                      <span className="text-[11px] font-extrabold text-slate-500 block">Total Payable</span>
                      <span className="text-base font-black text-slate-900 font-mono">
                        {formatINR(order.grandTotal)}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-mono">Payment Status</span>
                      <span
                        className={`text-xs font-black font-mono ${
                          isSettled ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {isSettled
                          ? `PAID (${order.payment?.method || 'CASH'})`
                          : 'PENDING'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* CARD ACTION BUTTONS */}
                <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 flex-wrap">
                  {/* VIEW ORDER: Opens existing Billing Workspace */}
                  <button
                    type="button"
                    onClick={() => onViewOrder(order.tableId)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                  >
                    <Eye className="w-3.5 h-3.5 text-rose-400" />
                    <span>View Order</span>
                  </button>

                  {/* SETTLE BILL: Opens POS Settlement Modal */}
                  {!isSettled ? (
                    <button
                      type="button"
                      onClick={() => handleOpenSettleModal(order)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Settle Bill</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePrintReceipt(order)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5 text-slate-600" />
                      <span>Reprint</span>
                    </button>
                  )}

                  {/* Quick KOT / Print thermal buttons */}
                  {!isSettled && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handlePrintKOT(order)}
                        className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                        title="Print KOT (F6)"
                      >
                        <ChefHat className="w-3.5 h-3.5 text-rose-600" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintReceipt(order)}
                        className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                        title="Print Bill Receipt (F2)"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-700" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* DIRECT POS SETTLEMENT MODAL (Reusing Existing POS Settlement Logic)     */}
      {/* ===================================================================== */}
      {settlementOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 font-sans">
                  Settle Bill — {settlementOrder.tableId === 0 ? 'Takeaway' : `Table ${settlementOrder.tableId}`}
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {settlementOrder.billNo ? `Bill #${settlementOrder.billNo}` : 'Sequential Bill # will be generated'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseSettleModal}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            {/* Bill Payable Amount Display */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-500 font-bold block">Total Amount</span>
                <span className="text-xl font-black text-slate-900 font-mono">
                  {formatINR(grandTotalSettle)}
                </span>
              </div>
              <span className="text-xs font-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700">
                {settlementOrder.items?.length || 0} Items
              </span>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-700 block uppercase">
                Payment Method:
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSettlePaymentMethod('CASH')}
                  className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                    settlePaymentMethod === 'CASH'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-2 ring-rose-500/20 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 font-bold'
                  }`}
                >
                  <BanknoteIcon className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs">CASH</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettlePaymentMethod('UPI')}
                  className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                    settlePaymentMethod === 'UPI'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-2 ring-rose-500/20 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 font-bold'
                  }`}
                >
                  <Wallet className="w-4 h-4 text-purple-600" />
                  <span className="text-xs">UPI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettlePaymentMethod('PART_PAYMENT')}
                  className={`py-2 px-2 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-1 ${
                    settlePaymentMethod === 'PART_PAYMENT'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-2 ring-rose-500/20 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 font-bold'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-rose-600" />
                  <span className="text-xs">PART PAY</span>
                </button>
              </div>
            </div>

            {/* Payment Mode Specific Inputs */}
            {settlePaymentMethod === 'CASH' && (
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between items-center font-bold text-slate-900">
                  <span>Cash Tendered (₹):</span>
                  <input
                    type="number"
                    value={settleCashTendered}
                    onChange={(e) => setSettleCashTendered(e.target.value)}
                    className="w-28 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-right font-mono font-black text-slate-900 focus:ring-1 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-between items-center font-bold text-emerald-700 pt-1.5 border-t border-slate-200">
                  <span>Change Return:</span>
                  <span className="font-mono font-black text-sm">{formatINR(changeGivenSettle)}</span>
                </div>
              </div>
            )}

            {settlePaymentMethod === 'UPI' && (
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs space-y-1">
                <label className="font-bold text-slate-800 block text-[11px]">UPI Ref / Transaction #:</label>
                <input
                  type="text"
                  placeholder="Enter UPI Ref # (Optional)"
                  value={settleUpiRef}
                  onChange={(e) => setSettleUpiRef(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono font-bold text-slate-900 text-xs focus:ring-1 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            )}

            {settlePaymentMethod === 'PART_PAYMENT' && (
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">Cash Portion (₹):</span>
                  <input
                    type="number"
                    value={settlePartCash}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setSettlePartCash(e.target.value);
                      setSettlePartUpi(Math.max(0, grandTotalSettle - val).toString());
                    }}
                    className="w-28 bg-white border border-slate-300 rounded-lg px-2 py-1 text-right font-mono font-black text-slate-900 focus:ring-1 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-800">UPI Portion (₹):</span>
                  <input
                    type="number"
                    value={settlePartUpi}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setSettlePartUpi(e.target.value);
                      setSettlePartCash(Math.max(0, grandTotalSettle - val).toString());
                    }}
                    className="w-28 bg-white border border-slate-300 rounded-lg px-2 py-1 text-right font-mono font-black text-slate-900 focus:ring-1 focus:ring-rose-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Actions: Cancel vs Confirm Settle */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseSettleModal}
                disabled={isSettlingOrder}
                className="flex-1 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmSettle}
                disabled={isSettlingOrder}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
              >
                {isSettlingOrder ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving to Firestore...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm Settlement</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Fallback Icon Helper for Cash
function BanknoteIcon(props: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={props.className}
    >
      <rect width="20" height="12" x="2" y="6" rx="2" />
      <circle cx="12" cy="12" r="2" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  );
}
