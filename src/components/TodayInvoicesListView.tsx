import React, { useState, useEffect } from 'react';
import { TableBill } from '../types/billingTypes';
import {
  getTodayInvoices,
  saveOrUpdateInvoice,
  saveOrUpdateInvoiceAsync,
  deleteInvoiceByBillNo,
  clearAllTodayInvoices,
} from '../utils/invoiceStorage';
import { loadAllTableStates, saveAllTableStates } from '../utils/billingStorage';
import { subscribeInvoices, subscribeAllInvoices } from '../services/firestoreService';
import { PrintPreview } from './PrintPreview';
import { KotPreview } from './KotPreview';
import { printThermalInvoice, printThermalKot } from '../utils/printUtils';
import {
  Receipt,
  Search,
  Printer,
  ChefHat,
  Trash2,
  Filter,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  CheckCircle2,
  Clock,
  User,
  Phone,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  PlusCircle,
  FileText,
  AlertTriangle,
  Eye,
  Check,
  Edit3,
  X,
  CreditCard,
  History,
  Calendar,
} from 'lucide-react';

interface TodayInvoicesListViewProps {
  onOpenTableBilling?: () => void;
}

export const TodayInvoicesListView: React.FC<TodayInvoicesListViewProps> = ({
  onOpenTableBilling,
}) => {
  const [invoices, setInvoices] = useState<TableBill[]>([]);
  const [viewScope, setViewScope] = useState<'TODAY' | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'PAID' | 'CASH' | 'UPI' | 'UNPAID'>('ALL');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');
  const [expandedBillNo, setExpandedBillNo] = useState<number | null>(null);

  // Modals for Printing & Detail View
  const [previewInvoice, setPreviewInvoice] = useState<TableBill | null>(null);
  const [previewKot, setPreviewKot] = useState<TableBill | null>(null);
  const [detailModalInvoice, setDetailModalInvoice] = useState<TableBill | null>(null);

  // Edit fields inside modal
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');

  // Load invoices on mount and set up storage listener
  const refreshInvoices = () => {
    const list = getTodayInvoices();
    if (list.length > 0 && viewScope === 'TODAY') {
      setInvoices(list);
    }
  };

  useEffect(() => {
    let unsubscribe: () => void;

    if (viewScope === 'TODAY') {
      const initialList = getTodayInvoices();
      if (initialList.length > 0) {
        setInvoices(initialList);
      }
      unsubscribe = subscribeInvoices((freshInvoices) => {
        setInvoices(freshInvoices);
      });
    } else {
      unsubscribe = subscribeAllInvoices((freshInvoices) => {
        setInvoices(freshInvoices);
      });
    }

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [viewScope]);

  const formatINR = (val: number) => `₹${val.toFixed(2)}`;
  const currentDateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Handle Mark as Paid Toggle
  const handleTogglePaymentStatus = async (inv: TableBill, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const isCurrentlyPaid = inv.payment?.isSettled || inv.status === 'PAID';
    const newSettledState = !isCurrentlyPaid;

    const updatedInv: TableBill = {
      ...inv,
      status: newSettledState ? 'PAID' : 'OCCUPIED',
      payment: {
        method: inv.payment?.method || 'CASH',
        cashAmount: newSettledState ? inv.grandTotal : 0,
        upiAmount: 0,
        tenderedCash: newSettledState ? inv.grandTotal : 0,
        changeGiven: 0,
        transactionRef: newSettledState ? 'MANUAL_SETTLE' : '',
        isSettled: newSettledState,
      },
      updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    };

    try {
      const newList = await saveOrUpdateInvoiceAsync(updatedInv);
      setInvoices(newList);

      if (detailModalInvoice && detailModalInvoice.billNo === inv.billNo) {
        setDetailModalInvoice(updatedInv);
      }
    } catch (err: any) {
      alert(`Could not update invoice in database: ${err?.message || 'Database error'}`);
    }
  };

  // Handle Save Edit Customer Details
  const handleSaveCustomerDetails = async () => {
    if (!detailModalInvoice) return;
    const updatedInv: TableBill = {
      ...detailModalInvoice,
      customerName: editCustomerName,
      customerPhone: editCustomerPhone,
      updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
    };

    try {
      const newList = await saveOrUpdateInvoiceAsync(updatedInv);
      setInvoices(newList);
      setDetailModalInvoice(updatedInv);
      alert('Customer details updated successfully!');
    } catch (err: any) {
      alert(`Could not save customer details: ${err?.message || 'Database error'}`);
    }
  };

  // Handle Delete
  const handleDeleteInvoice = (billNo: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (confirm(`Are you sure you want to delete Invoice #${billNo}?`)) {
      const updated = deleteInvoiceByBillNo(billNo);
      setInvoices(updated);
      if (detailModalInvoice?.billNo === billNo) {
        setDetailModalInvoice(null);
      }
    }
  };

  // Handle Print Invoice with Table READY TO SETTLE sync
  const handlePrintInvoiceWithTableStatus = async (inv: TableBill) => {
    await printThermalInvoice(inv);
    if (inv.tableId && inv.tableId >= 1 && inv.tableId <= 6) {
      try {
        const loaded = loadAllTableStates();
        if (loaded[inv.tableId] && loaded[inv.tableId].items && loaded[inv.tableId].items.length > 0) {
          const updatedTable = { ...loaded[inv.tableId], isReadyToSettle: true, isSaved: true };
          saveAllTableStates({ ...loaded, [inv.tableId]: updatedTable });
        }
      } catch (err) {
        console.error('Failed to set table status to READY TO SETTLE', err);
      }
    }
  };

  // Filter & Search logic
  const filteredInvoices = invoices.filter((inv) => {
    // Search match
    const search = searchTerm.toLowerCase().trim();
    const matchesSearch =
      !search ||
      (inv.billNo && inv.billNo.toString().includes(search)) ||
      (inv.tokenNo && inv.tokenNo.toString().includes(search)) ||
      (inv.tableName && inv.tableName.toLowerCase().includes(search)) ||
      (inv.customerName && inv.customerName.toLowerCase().includes(search)) ||
      (inv.customerPhone && inv.customerPhone.includes(search)) ||
      (inv.invoiceId && inv.invoiceId.toLowerCase().includes(search)) ||
      (inv.items && inv.items.some((item) => item.name && item.name.toLowerCase().includes(search)));

    if (!matchesSearch) return false;

    // Filter match
    if (selectedFilter === 'PAID') return inv.payment?.isSettled || inv.status === 'PAID';
    if (selectedFilter === 'CASH')
      return inv.payment?.isSettled && (inv.payment.method === 'CASH' || (inv.payment.cashAmount || 0) > 0);
    if (selectedFilter === 'UPI')
      return inv.payment?.isSettled && (inv.payment.method === 'UPI' || (inv.payment.upiAmount || 0) > 0);
    if (selectedFilter === 'UNPAID')
      return !inv.payment?.isSettled && inv.status !== 'PAID';

    return true;
  });

  // Apply sorting order (Earliest First ASC vs Latest First DESC)
  const sortedInvoices = [...filteredInvoices].sort((a, b) => {
    if (sortOrder === 'ASC') return (a.billNo || 0) - (b.billNo || 0);
    return (b.billNo || 0) - (a.billNo || 0);
  });

  // Calculate Summary KPIs
  const totalInvoicesCount = invoices.length;
  const totalGrandRevenue = invoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);
  const paidInvoicesCount = invoices.filter((inv) => inv.payment?.isSettled || inv.status === 'PAID').length;
  const totalCashCollected = invoices.reduce((sum, inv) => {
    if (!inv.payment?.isSettled) return sum;
    if (inv.payment.method === 'CASH') return sum + inv.grandTotal;
    if (inv.payment.method === 'PART_PAYMENT') return sum + (inv.payment.cashAmount || 0);
    return sum;
  }, 0);
  const totalUpiCollected = invoices.reduce((sum, inv) => {
    if (!inv.payment?.isSettled) return sum;
    if (inv.payment.method === 'UPI') return sum + inv.grandTotal;
    if (inv.payment.method === 'PART_PAYMENT') return sum + (inv.payment.upiAmount || 0);
    return sum;
  }, 0);

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Top Banner & Header */}
      <div className="bg-white text-slate-900 p-5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <Receipt className="w-6 h-6" />
            </span>
            <h2 className="text-xl font-black tracking-tight text-slate-900 font-sans">
              {viewScope === 'ALL' ? 'All Invoices History' : "Today's Invoices List View"}
            </h2>

            {/* View Scope Switcher: TODAY vs ALL */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 ml-2">
              <button
                type="button"
                onClick={() => setViewScope('TODAY')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                  viewScope === 'TODAY'
                    ? 'bg-rose-600 text-white shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Today's Invoices</span>
              </button>

              <button
                type="button"
                onClick={() => setViewScope('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                  viewScope === 'ALL'
                    ? 'bg-slate-900 text-amber-400 shadow-xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>All Invoices History ({invoices.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'DESC' ? 'ASC' : 'DESC')}
              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-mono text-xs font-extrabold flex items-center gap-1 cursor-pointer transition ml-auto"
              title="Click to toggle sorting order"
            >
              {sortOrder === 'DESC' ? (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 text-rose-600" />
                  <span>Latest First (Descending)</span>
                </>
              ) : (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5 text-rose-600" />
                  <span>Earliest First (Ascending)</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            {viewScope === 'ALL'
              ? `Displaying all ${invoices.length} historical invoices stored in database. Click any invoice for details or printing.`
              : `Complete list of sales invoices generated today (${currentDateStr}). Click any invoice for details or printing.`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={refreshInvoices}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer flex items-center gap-1.5 border border-slate-200"
            title="Refresh Invoices List"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-600" />
            <span>Refresh</span>
          </button>

          {onOpenTableBilling && (
            <button
              onClick={onOpenTableBilling}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Bill / Table Grid</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">Today's Invoices</span>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-slate-900 font-mono">
              {totalInvoicesCount}
            </span>
            <FileText className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-[10px] text-slate-500 font-semibold block">
            {paidInvoicesCount} Settled / Paid
          </span>
        </div>

        <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200 shadow-2xs space-y-1">
          <span className="text-[10px] text-rose-800 font-bold uppercase block">Total Sales Revenue</span>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-rose-950 font-mono">
              {formatINR(totalGrandRevenue)}
            </span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-[10px] text-rose-700 font-semibold block">Today's Cumulative</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">Cash Collections</span>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-emerald-700 font-mono">
              {formatINR(totalCashCollected)}
            </span>
            <span className="text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-md">CASH</span>
          </div>
          <span className="text-[10px] text-slate-500 font-semibold block">Physical Cash Total</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">UPI Collections</span>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-slate-900 font-mono">
              {formatINR(totalUpiCollected)}
            </span>
            <span className="text-[10px] font-black bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded-md">UPI</span>
          </div>
          <span className="text-[10px] text-slate-500 font-semibold block">Digital UPI Total</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-1 col-span-2 sm:col-span-1">
          <span className="text-[10px] text-slate-500 font-bold uppercase block">Avg Order Value</span>
          <div className="flex items-center justify-between">
            <span className="text-xl font-black text-slate-900 font-mono">
              {formatINR(totalInvoicesCount > 0 ? totalGrandRevenue / totalInvoicesCount : 0)}
            </span>
            <Sparkles className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-[10px] text-slate-500 font-semibold block">Per Ticket Average</span>
        </div>
      </div>

      {/* Filter, Sort, and Search Controls */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Search Field */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Bill #, Customer Name, Phone, Table or Item..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-8 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 font-bold"
            >
              ✕
            </button>
          )}
        </div>

        {/* Sorting Order Button */}
        <button
          onClick={() => setSortOrder(sortOrder === 'ASC' ? 'DESC' : 'ASC')}
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 border border-slate-300"
        >
          {sortOrder === 'ASC' ? (
            <>
              <ArrowUpNarrowWide className="w-4 h-4 text-indigo-600" />
              <span>Order: Earliest First (#1 → #{totalInvoicesCount})</span>
            </>
          ) : (
            <>
              <ArrowDownWideNarrow className="w-4 h-4 text-indigo-600" />
              <span>Order: Latest First (#{totalInvoicesCount} → #1)</span>
            </>
          )}
        </button>

        {/* Status Filter Buttons */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setSelectedFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedFilter === 'ALL'
                ? 'bg-white text-indigo-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({invoices.length})
          </button>
          <button
            onClick={() => setSelectedFilter('PAID')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedFilter === 'PAID'
                ? 'bg-emerald-600 text-white shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paid ({paidInvoicesCount})
          </button>
          <button
            onClick={() => setSelectedFilter('CASH')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedFilter === 'CASH'
                ? 'bg-emerald-100 text-emerald-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cash
          </button>
          <button
            onClick={() => setSelectedFilter('UPI')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedFilter === 'UPI'
                ? 'bg-sky-100 text-sky-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            UPI
          </button>
          <button
            onClick={() => setSelectedFilter('UNPAID')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedFilter === 'UNPAID'
                ? 'bg-amber-100 text-amber-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unpaid
          </button>
        </div>
      </div>

      {/* Sorting Notification Banner */}
      <div className="bg-amber-500/10 border border-amber-500/30 text-amber-900 px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-between">
        <div className="flex items-center gap-2">
          {sortOrder === 'ASC' ? (
            <ArrowUpNarrowWide className="w-4 h-4 text-amber-600" />
          ) : (
            <ArrowDownWideNarrow className="w-4 h-4 text-amber-600" />
          )}
          <span>
            Showing <strong>{sortedInvoices.length}</strong> invoices sorted in{' '}
            <strong>{sortOrder === 'ASC' ? 'Earliest to Latest (Chronological)' : 'Latest to Earliest'}</strong> order.
          </span>
        </div>
        <button
          onClick={() => setSortOrder(sortOrder === 'ASC' ? 'DESC' : 'ASC')}
          className="text-[11px] font-mono font-bold text-amber-800 hover:underline"
        >
          Switch to {sortOrder === 'ASC' ? 'Latest First ↓' : 'Earliest First ↑'}
        </button>
      </div>

      {/* Invoices Table List */}
      {sortedInvoices.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-800">No Invoices Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto font-medium">
            {searchTerm || selectedFilter !== 'ALL'
              ? 'No invoices match your current search or status filter criteria.'
              : 'No invoices have been generated or saved for today yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedInvoices.map((inv) => {
            const isExpanded = expandedBillNo === inv.billNo;
            const isSettled = inv.payment?.isSettled || inv.status === 'PAID';
            const payMethod = inv.payment?.method || 'CASH';

            return (
              <div
                key={`inv_${inv.billNo}_${inv.tableId}`}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xs hover:shadow-md transition overflow-hidden"
              >
                {/* Main Card Row */}
                <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white">
                  {/* Left Metadata & Bill Badges */}
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-slate-900 text-amber-400 font-mono font-black text-sm flex flex-col items-center justify-center shadow-xs border border-slate-800 shrink-0">
                      <span className="text-[9px] text-slate-400 font-sans uppercase leading-none">BILL</span>
                      <span className="text-base font-extrabold leading-none">#{inv.billNo}</span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => {
                            setDetailModalInvoice(inv);
                            setEditCustomerName(inv.customerName || '');
                            setEditCustomerPhone(inv.customerPhone || '');
                          }}
                          className="font-extrabold text-sm text-slate-900 hover:text-indigo-600 hover:underline font-sans text-left"
                        >
                          Invoice #{inv.billNo}
                        </button>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-xs font-bold border border-slate-200">
                          {inv.tableName}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-xs font-bold border border-amber-200">
                          Token #{inv.tokenNo}
                        </span>

                        {/* Payment Status Pill with Quick Toggle */}
                        <button
                          onClick={(e) => handleTogglePaymentStatus(inv, e)}
                          title="Click to toggle Payment Status (Paid / Unpaid)"
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider cursor-pointer transition flex items-center gap-1 ${
                            isSettled
                              ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200 border border-emerald-300'
                              : 'bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300'
                          }`}
                        >
                          {isSettled ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>PAID [{payMethod}]</span>
                            </>
                          ) : (
                            <>
                              <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                              <span>UNSETTLED (Mark Paid)</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 font-medium flex-wrap">
                        <span className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{inv.createdAt || inv.updatedAt || '04:00 PM'}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{inv.customerName || 'Walk-In Customer'}</span>
                        </span>
                        {inv.customerPhone && (
                          <>
                            <span>•</span>
                            <span className="flex items-center gap-1 font-mono">
                              <Phone className="w-3.5 h-3.5 text-slate-400" />
                              <span>{inv.customerPhone}</span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Pricing & Quick Actions */}
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Grand Total</span>
                      <span className="text-xl font-black text-slate-900 font-mono">
                        {formatINR(inv.grandTotal)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {/* View Detail Modal Button */}
                      <button
                        onClick={() => {
                          setDetailModalInvoice(inv);
                          setEditCustomerName(inv.customerName || '');
                          setEditCustomerPhone(inv.customerPhone || '');
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-xs"
                        title="View Full Detail View"
                      >
                        <Eye className="w-3.5 h-3.5 text-amber-400" />
                        <span>Detail</span>
                      </button>

                      {/* Print Invoice Button (F2) */}
                      <button
                        onClick={() => handlePrintInvoiceWithTableStatus(inv)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                        title="Print Invoice Receipt (F2)"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print</span>
                      </button>

                      {/* Print KOT Button (F6) */}
                      <button
                        onClick={() => printThermalKot(inv)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                        title="Print Kitchen Ticket (F6)"
                      >
                        <ChefHat className="w-3.5 h-3.5" />
                        <span>KOT</span>
                      </button>

                      {/* Expand / Collapse Details Button */}
                      <button
                        onClick={() => setExpandedBillNo(isExpanded ? null : inv.billNo)}
                        className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition cursor-pointer"
                        title="Toggle Items Breakdown"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>

                      {/* Delete Button */}
                      <button
                        onClick={(e) => handleDeleteInvoice(inv.billNo, e)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Delete Invoice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Items Summary Strip (when collapsed) */}
                {!isExpanded && (
                  <div className="bg-slate-50 border-t border-slate-100 px-4 py-2 flex justify-between items-center text-xs text-slate-600">
                    <span className="truncate max-w-lg font-medium">
                      <strong className="font-bold text-slate-800">Items ({inv.items.length}):</strong>{' '}
                      {inv.items.map((it) => `${it.qty}x ${it.name}`).join(', ')}
                    </span>
                    <button
                      onClick={() => setExpandedBillNo(inv.billNo)}
                      className="text-indigo-600 hover:underline font-bold shrink-0 text-[11px]"
                    >
                      View Items & Breakdown ↓
                    </button>
                  </div>
                )}

                {/* Full Expanded Item Details & Financial Summary */}
                {isExpanded && (
                  <div className="bg-slate-50/90 border-t border-slate-200 p-4 space-y-3 text-xs animate-fadeIn">
                    <div className="font-extrabold text-slate-800 flex items-center justify-between border-b border-slate-200 pb-2">
                      <span>Purchased Menu Items ({inv.items.length})</span>
                      <span className="text-[11px] font-mono text-slate-500">Cashier: {inv.cashierName}</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                            <th className="py-1">Item Name</th>
                            <th className="py-1">Category</th>
                            <th className="text-center py-1">Qty</th>
                            <th className="text-right py-1">Unit Price</th>
                            <th className="text-right py-1">Item Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60 font-medium">
                          {inv.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-1.5 font-bold text-slate-900">
                                {item.name}
                                {item.note && (
                                  <span className="block text-[10px] text-indigo-600 italic">
                                    Note: {item.note}
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 text-slate-500 text-[11px]">{item.category || 'General'}</td>
                              <td className="text-center py-1.5 font-bold font-mono">{item.qty}</td>
                              <td className="text-right py-1.5 font-mono">{formatINR(item.price)}</td>
                              <td className="text-right py-1.5 font-black text-slate-900 font-mono">
                                {formatINR(item.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Financial Totals Row */}
                    <div className="bg-white p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                      <div className="flex items-center gap-4 text-slate-600 font-bold">
                        <span>Sub Total: {formatINR(inv.subTotal)}</span>
                        {inv.discount > 0 && (
                          <span className="text-rose-600">Discount: -{formatINR(inv.discount)}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                        <span>Grand Total:</span>
                        <span className="text-base font-black text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {formatINR(inv.grandTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full Detail Modal View */}
      {detailModalInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-scaleUp">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-amber-400 font-mono font-black flex items-center justify-center">
                  #{detailModalInvoice.billNo}
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 font-sans">
                    Invoice Details #{detailModalInvoice.billNo}
                  </h3>
                  <span className="text-xs text-slate-500 font-medium">
                    {detailModalInvoice.tableName} • Token #{detailModalInvoice.tokenNo}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setDetailModalInvoice(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Details Edit Box */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <span className="font-bold text-slate-800 uppercase tracking-wider block text-[11px]">
                Customer Information (Editable)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block mb-1">Customer Name</label>
                  <input
                    type="text"
                    value={editCustomerName}
                    onChange={(e) => setEditCustomerName(e.target.value)}
                    placeholder="Walk-In Customer"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-bold block mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editCustomerPhone}
                    onChange={(e) => setEditCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <button
                onClick={handleSaveCustomerDetails}
                className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                <span>Save Updated Customer Details</span>
              </button>
            </div>

            {/* Items Purchased List */}
            <div className="space-y-2 text-xs">
              <span className="font-extrabold text-slate-800 block">Items Purchased ({detailModalInvoice.items.length}):</span>
              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 max-h-48 overflow-y-auto divide-y divide-slate-200/60">
                {detailModalInvoice.items.map((item) => (
                  <div key={item.id} className="py-2 flex items-center justify-between font-medium">
                    <div>
                      <span className="font-bold text-slate-900 block">{item.name}</span>
                      <span className="text-[10px] text-slate-500">Qty: {item.qty} × {formatINR(item.price)}</span>
                    </div>
                    <span className="font-mono font-black text-slate-900">{formatINR(item.total)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Status & Action Strip */}
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-amber-800 font-bold uppercase block">Grand Total Payable</span>
                <span className="text-xl font-black text-amber-950 font-mono">
                  {formatINR(detailModalInvoice.grandTotal)}
                </span>
              </div>

              <button
                onClick={() => handleTogglePaymentStatus(detailModalInvoice)}
                className={`px-4 py-2 rounded-xl font-black text-xs transition cursor-pointer shadow-sm flex items-center gap-2 ${
                  detailModalInvoice.payment?.isSettled || detailModalInvoice.status === 'PAID'
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {detailModalInvoice.payment?.isSettled || detailModalInvoice.status === 'PAID'
                    ? 'Status: PAID (Click to Unsettle)'
                    : 'Mark as PAID'}
                </span>
              </button>
            </div>

            {/* Bottom Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                onClick={() => printThermalInvoice(detailModalInvoice)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Print Retail Invoice (F2)</span>
              </button>

              <button
                onClick={() => printThermalKot(detailModalInvoice)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <ChefHat className="w-4 h-4" />
                <span>Print Kitchen Ticket (F6)</span>
              </button>

              <button
                onClick={() => setDetailModalInvoice(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Preview Modal for Invoice */}
      {previewInvoice && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-md w-full relative">
            <button
              onClick={() => setPreviewInvoice(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-slate-800 text-white font-bold text-sm hover:bg-slate-700 flex items-center justify-center shadow-lg border border-slate-600 z-10"
            >
              ✕
            </button>
            <PrintPreview bill={previewInvoice} currentDateStr={currentDateStr} />
          </div>
        </div>
      )}

      {/* Print Preview Modal for KOT */}
      {previewKot && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-md w-full relative">
            <button
              onClick={() => setPreviewKot(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-slate-800 text-white font-bold text-sm hover:bg-slate-700 flex items-center justify-center shadow-lg border border-slate-600 z-10"
            >
              ✕
            </button>
            <KotPreview bill={previewKot} currentDateStr={currentDateStr} />
          </div>
        </div>
      )}
    </div>
  );
};
