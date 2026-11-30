import React, { useState, useEffect } from 'react';
import { DateRecord, CalculatedTotals, ActiveTab } from '../types';
import { TableBill } from '../types/billingTypes';
import { calculateRecordTotals } from '../utils/storage';
import { subscribeInvoices } from '../services/firestoreService';
import { exportToExcel } from '../utils/excel';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Home,
  Wallet,
  TrendingUp,
  ShoppingCart,
  Calculator,
  Receipt,
  PieChart as PieIcon,
  Search,
  Calendar,
  Layers,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  Clock,
  User,
  CreditCard,
  Building2,
  ChevronRight,
  Printer,
  FileText,
  PlusCircle,
} from 'lucide-react';

interface HomeDashboardTabProps {
  recordsMap: Record<string, DateRecord>;
  currentDate: string;
  onSelectDate: (dateStr: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export const HomeDashboardTab: React.FC<HomeDashboardTabProps> = ({
  recordsMap,
  currentDate,
  onSelectDate,
  onNavigateTab,
}) => {
  const [dateRangeFilter, setDateRangeFilter] = useState<'TODAY' | 'WEEK' | 'MONTH' | 'ALL'>('WEEK');
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState('');

  // Current record & calculations
  const currentRecord = recordsMap[currentDate] || {
    date: currentDate,
    openingCash: 0,
    openingUpi: 0,
    openingSaved: false,
    salesCash: 0,
    salesUpi: 0,
    expenses: [],
    isFinalSaved: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const totals: CalculatedTotals = calculateRecordTotals(currentRecord);
  const [todayInvoices, setTodayInvoices] = useState<TableBill[]>([]);

  useEffect(() => {
    const unsub = subscribeInvoices((freshInvoices) => {
      setTodayInvoices(freshInvoices);
    });
    return () => unsub();
  }, []);

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  // Prepare Area Chart Data for Revenue Trajectories over selected date range
  const allDateKeys = Object.keys(recordsMap).sort();
  const filteredKeys = allDateKeys.filter((dKey) => {
    if (dateRangeFilter === 'TODAY') return dKey === currentDate;
    if (dateRangeFilter === 'WEEK') {
      const diffDays = (new Date(currentDate).getTime() - new Date(dKey).getTime()) / (1000 * 3600 * 24);
      return diffDays >= 0 && diffDays <= 7;
    }
    if (dateRangeFilter === 'MONTH') {
      const diffDays = (new Date(currentDate).getTime() - new Date(dKey).getTime()) / (1000 * 3600 * 24);
      return diffDays >= 0 && diffDays <= 30;
    }
    return true;
  });

  const salesTrendChartData = filteredKeys.map((key) => {
    const rec = recordsMap[key];
    const recTotals = calculateRecordTotals(rec);
    return {
      date: key,
      label: new Date(key).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      salesCash: recTotals.salesCash,
      salesUpi: recTotals.salesUpi,
      totalSales: recTotals.totalSales,
      expenses: recTotals.totalExpenses,
      netSales: recTotals.netDayChange,
    };
  });

  // Prepare Payment Method Donut Chart Data (Cash vs UPI)
  const paymentBreakdownData = [
    { name: 'Cash Sales', value: totals.salesCash, color: '#10b981', label: 'CASH' },
    { name: 'UPI Digital Sales', value: totals.salesUpi, color: '#0284c7', label: 'UPI' },
  ].filter((item) => item.value > 0);

  const displayPaymentData =
    paymentBreakdownData.length > 0
      ? paymentBreakdownData
      : [
          { name: 'Cash Sales', value: totals.salesCash || 1, color: '#10b981', label: 'CASH' },
          { name: 'UPI Digital Sales', value: totals.salesUpi || 1, color: '#0284c7', label: 'UPI' },
        ];

  // Search filtered invoices for the detailed sales table
  const filteredInvoices = todayInvoices.filter((inv) => {
    if (!invoiceSearchTerm) return true;
    const term = invoiceSearchTerm.toLowerCase();
    return (
      inv.billNo.toString().includes(term) ||
      inv.tableName.toLowerCase().includes(term) ||
      (inv.customerName && inv.customerName.toLowerCase().includes(term)) ||
      (inv.customerPhone && inv.customerPhone.includes(term)) ||
      inv.items.some((it) => it.name.toLowerCase().includes(term))
    );
  });

  const cashPercent = totals.totalSales > 0 ? ((totals.salesCash / totals.totalSales) * 100).toFixed(1) : '0';
  const upiPercent = totals.totalSales > 0 ? ((totals.salesUpi / totals.totalSales) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Main Content Sections: Today's Sales Data & Payment Method Data */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: Today's Sales Data (Interactive Area Chart + Sales Invoices Table) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Sales Data: Interactive Recharts Area Chart */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-base text-slate-900 font-sans flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  <span>Today's Sales Data: Revenue Trajectories</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Interactive sales revenue trajectories across selected date ranges
                </p>
              </div>

              {/* Date Range Selector Buttons */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  onClick={() => setDateRangeFilter('TODAY')}
                  className={`px-3 py-1 rounded-lg transition ${
                    dateRangeFilter === 'TODAY'
                      ? 'bg-rose-600 text-white font-black shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Today
                </button>
                <button
                  onClick={() => setDateRangeFilter('WEEK')}
                  className={`px-3 py-1 rounded-lg transition ${
                    dateRangeFilter === 'WEEK'
                      ? 'bg-rose-600 text-white font-black shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  7 Days
                </button>
                <button
                  onClick={() => setDateRangeFilter('MONTH')}
                  className={`px-3 py-1 rounded-lg transition ${
                    dateRangeFilter === 'MONTH'
                      ? 'bg-rose-600 text-white font-black shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  30 Days
                </button>
                <button
                  onClick={() => setDateRangeFilter('ALL')}
                  className={`px-3 py-1 rounded-lg transition ${
                    dateRangeFilter === 'ALL'
                      ? 'bg-rose-600 text-white font-black shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All
                </button>
              </div>
            </div>

            {/* Area Chart Component */}
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={salesTrendChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <defs>
                    <linearGradient id="homeSalesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip
                    formatter={(val: any) => [formatINR(Number(val) || 0), 'Sales Revenue']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalSales"
                    stroke="#10b981"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#homeSalesGrad)"
                    name="Total Revenue"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Today's Detailed Sales Invoices Data Table */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-base text-slate-900 font-sans flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-indigo-600" />
                  <span>Today's Sales Invoices Table ({filteredInvoices.length})</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Detailed breakdown of today's customer bills, table assignments, and items
                </p>
              </div>

              {/* Table Search Filter */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter table or bill #..."
                  value={invoiceSearchTerm}
                  onChange={(e) => setInvoiceSearchTerm(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {filteredInvoices.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center italic">
                No invoices found matching your current filter.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Bill #</th>
                      <th className="py-2.5 px-3">Table</th>
                      <th className="py-2.5 px-3">Time</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3 text-center">Payment</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {filteredInvoices.map((inv) => (
                      <tr key={`home_inv_${inv.billNo}`} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                          #{inv.billNo}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {inv.tableName}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 font-mono">
                          {inv.createdAt || '04:00 PM'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {inv.customerName || 'Walk-In Customer'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              inv.payment?.method === 'UPI'
                                ? 'bg-sky-100 text-sky-900 border border-sky-200'
                                : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                            }`}
                          >
                            {inv.payment?.method || 'CASH'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                          {formatINR(inv.grandTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Showing {filteredInvoices.length} of {todayInvoices.length} today's invoices</span>
              <button
                onClick={() => onNavigateTab('invoices')}
                className="text-indigo-600 hover:underline font-bold flex items-center gap-1"
              >
                <span>View All Invoices List View</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT 1 COL: Payment Method Data (Recharts Donut Chart & Distribution Breakdown) */}
        <div className="space-y-6">
          {/* Payment Method Data Donut Chart */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="space-y-0.5 border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-base text-slate-900 font-sans flex items-center gap-2">
                <PieIcon className="w-5 h-5 text-sky-600" />
                <span>Payment Method Data</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Distribution breakdown showing Cash vs UPI digital payments
              </p>
            </div>

            {/* Recharts Donut Chart */}
            <div className="h-56 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={displayPaymentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={6}
                    dataKey="value"
                  >
                    {displayPaymentData.map((entry, index) => (
                      <Cell key={`home-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => formatINR(Number(val) || 0)} />
                </PieChart>
              </ResponsiveContainer>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10px] text-slate-400 font-extrabold uppercase">Total Sales</span>
                <span className="text-base font-black text-slate-900 font-mono">
                  {formatINR(totals.totalSales)}
                </span>
              </div>
            </div>

            {/* Payment Distribution Breakdown Cards */}
            <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
              {/* Cash Sales Box */}
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-emerald-950">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-xs" />
                    <span>Cash Payments</span>
                  </span>
                  <span className="font-mono text-sm font-black">{formatINR(totals.salesCash)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-emerald-800 font-medium">
                  <span>Share of Total Sales</span>
                  <span className="font-mono font-bold bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded">
                    {cashPercent}%
                  </span>
                </div>
              </div>

              {/* UPI Digital Sales Box */}
              <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-200 space-y-1.5">
                <div className="flex items-center justify-between font-bold text-sky-950">
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-sky-500 shadow-xs" />
                    <span>UPI Digital Payments</span>
                  </span>
                  <span className="font-mono text-sm font-black">{formatINR(totals.salesUpi)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-sky-800 font-medium">
                  <span>Share of Total Sales</span>
                  <span className="font-mono font-bold bg-sky-200/80 text-sky-900 px-2 py-0.5 rounded">
                    {upiPercent}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Stats Widget */}
          <div className="bg-slate-900 text-slate-100 p-5 rounded-2xl border border-slate-800 shadow-md space-y-3">
            <h4 className="font-extrabold text-xs text-amber-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>Today's Ledger Status</span>
            </h4>

            <div className="space-y-2 text-xs font-medium">
              <div className="flex items-center justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Opening Balance Saved:</span>
                <span className={`font-bold font-mono ${currentRecord.openingSaved ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {currentRecord.openingSaved ? 'YES (Committed)' : 'NO (Pending)'}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Operational Expenses:</span>
                <span className="font-bold text-rose-400 font-mono">
                  {formatINR(totals.totalExpenses)}
                </span>
              </div>

              <div className="flex items-center justify-between py-1">
                <span className="text-slate-400">Net Day Change:</span>
                <span className={`font-bold font-mono ${totals.netDayChange >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {totals.netDayChange >= 0 ? '+' : ''}{formatINR(totals.netDayChange)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
