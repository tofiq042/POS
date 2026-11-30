import React, { useState, useEffect } from 'react';
import { DateRecord, CalculatedTotals } from '../types';
import { TableBill } from '../types/billingTypes';
import { calculateRecordTotals } from '../utils/storage';
import { subscribeInvoices } from '../services/firestoreService';
import { exportToExcel } from '../utils/excel';
import { ImportHistoricalDataModal } from './ImportHistoricalDataModal';
import { ImportLegacyPosSalesModal } from './ImportLegacyPosSalesModal';
import { MonthlyLedgerTab } from './MonthlyLedgerTab';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  Wallet,
  Receipt,
  ShoppingCart,
  Calculator,
  TrendingUp,
  BarChart3,
  PieChart as PieIcon,
  Download,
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
  Upload,
  ShoppingBag,
} from 'lucide-react';

interface ReportsDashboardTabProps {
  recordsMap: Record<string, DateRecord>;
  currentDate: string;
  onSelectDate: (dateStr: string) => void;
}

export const ReportsDashboardTab: React.FC<ReportsDashboardTabProps> = ({
  recordsMap,
  currentDate,
  onSelectDate,
}) => {
  const [dateRangeFilter, setDateRangeFilter] = useState<'TODAY' | 'WEEK' | 'MONTH' | 'ALL'>('WEEK');
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isLegacyPosModalOpen, setIsLegacyPosModalOpen] = useState<boolean>(false);

  // Get current record and totals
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

  // Load today's invoices real-time from Firestore
  const [todayInvoices, setTodayInvoices] = useState<TableBill[]>([]);

  useEffect(() => {
    const unsub = subscribeInvoices((freshInvoices) => {
      setTodayInvoices(freshInvoices);
    });
    return () => unsub();
  }, []);

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  // Prepare Chart Data for Date Range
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

  // Prepare Payment Method Pie Data
  const paymentBreakdownData = [
    { name: 'Cash Sales', value: totals.salesCash, color: '#10b981' }, // Emerald
    { name: 'UPI Digital Sales', value: totals.salesUpi, color: '#0284c7' }, // Sky
  ].filter((item) => item.value > 0);

  // Fallback if zero sales
  const displayPaymentData =
    paymentBreakdownData.length > 0
      ? paymentBreakdownData
      : [
          { name: 'Cash (Estimate)', value: 100, color: '#10b981' },
          { name: 'UPI (Estimate)', value: 100, color: '#0284c7' },
        ];

  // Prepare Hourly Sales Trend for Today Invoices
  const hourlyBucketMap: Record<string, number> = {
    '10 AM': 0,
    '12 PM': 0,
    '02 PM': 0,
    '04 PM': 0,
    '06 PM': 0,
    '08 PM': 0,
    '10 PM': 0,
  };

  todayInvoices.forEach((inv) => {
    const timeStr = inv.createdAt || inv.updatedAt || '';
    if (timeStr.includes('10:') || timeStr.includes('11:')) hourlyBucketMap['10 AM'] += inv.grandTotal;
    else if (timeStr.includes('12:') || timeStr.includes('01:')) hourlyBucketMap['12 PM'] += inv.grandTotal;
    else if (timeStr.includes('02:') || timeStr.includes('03:')) hourlyBucketMap['02 PM'] += inv.grandTotal;
    else if (timeStr.includes('04:') || timeStr.includes('05:')) hourlyBucketMap['04 PM'] += inv.grandTotal;
    else if (timeStr.includes('06:') || timeStr.includes('07:')) hourlyBucketMap['06 PM'] += inv.grandTotal;
    else if (timeStr.includes('08:') || timeStr.includes('09:')) hourlyBucketMap['08 PM'] += inv.grandTotal;
    else hourlyBucketMap['10 PM'] += inv.grandTotal;
  });

  const todayHourlyChartData = Object.keys(hourlyBucketMap).map((time) => ({
    time,
    sales: hourlyBucketMap[time],
  }));

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Title & Date Range Controls */}
      <div className="bg-white text-slate-900 p-5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <BarChart3 className="w-6 h-6" />
            </span>
            <h2 className="text-xl font-black text-slate-900 font-sans tracking-tight">
              POS Invoicing & Financial Reports Dashboard
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-mono font-bold">
              Real-time Analytics
            </span>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Complete daily sales breakdown, payment method analytics, and opening/closing ledger reconciliation.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setDateRangeFilter('TODAY')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dateRangeFilter === 'TODAY'
                  ? 'bg-rose-600 text-white font-black shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setDateRangeFilter('WEEK')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dateRangeFilter === 'WEEK'
                  ? 'bg-rose-600 text-white font-black shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setDateRangeFilter('MONTH')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dateRangeFilter === 'MONTH'
                  ? 'bg-rose-600 text-white font-black shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              30 Days
            </button>
            <button
              onClick={() => setDateRangeFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                dateRangeFilter === 'ALL'
                  ? 'bg-rose-600 text-white font-black shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Time
            </button>
          </div>

          <button
            onClick={() => setIsLegacyPosModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Import Sales History (Legacy POS Export)</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Upload className="w-4 h-4" />
            <span>Import Past Month's Data (CSV/Excel)</span>
          </button>

          <button
            onClick={() => exportToExcel(Object.values(recordsMap), `Batchelors_Report_${currentDate}`)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* 4 Core Financial Section Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Opening Balance */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-amber-600" />
              <span>Opening Balance</span>
            </span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tracking-tight font-mono">
            {formatINR(totals.totalOpening)}
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.openingCash)}</strong></span>
            <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.openingUpi)}</strong></span>
          </div>
        </div>

        {/* Card 2: Today's Sales */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Today Sales</span>
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
              Income
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 tracking-tight flex items-center gap-1 font-mono">
            <span>{formatINR(totals.totalSales)}</span>
            <ArrowUpRight className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.salesCash)}</strong></span>
            <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.salesUpi)}</strong></span>
          </div>
        </div>

        {/* Card 3: Today's Expenses */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <ShoppingCart className="w-4 h-4 text-rose-600" />
              <span>Today Expenses</span>
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold border border-rose-200">
              {currentRecord.expenses?.length || 0} items
            </span>
          </div>
          <div className="text-2xl font-extrabold text-rose-600 tracking-tight flex items-center gap-1 font-mono">
            <span>{formatINR(totals.totalExpenses)}</span>
            <ArrowDownRight className="w-5 h-5 text-rose-600" />
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.expensesCash)}</strong></span>
            <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.expensesUpi)}</strong></span>
          </div>
        </div>

        {/* Card 4: Closing Balance */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2 hover:shadow-md transition">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-amber-600" />
              <span>Closing Balance</span>
            </span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tracking-tight font-mono">
            {formatINR(totals.totalClosing)}
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium">
            <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.closingCash)}</strong></span>
            <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.closingUpi)}</strong></span>
          </div>
        </div>
      </div>

      {/* Visual Charts Grid: Today's Sales Trend & Payment Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Chart 1: Sales Performance Trend */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="space-y-0.5">
              <h3 className="font-extrabold text-sm text-slate-900 font-sans flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <span>Sales Revenue Trend Chart</span>
              </h3>
              <p className="text-xs text-slate-500">
                Daily sales trajectory across {filteredKeys.length} selected days
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
              Total Sales: {formatINR(salesTrendChartData.reduce((s, c) => s + c.totalSales, 0))}
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesTrendChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                <Tooltip
                  formatter={(val: any) => [formatINR(Number(val) || 0), 'Amount']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff' }}
                />
                <Area type="monotone" dataKey="totalSales" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#salesGrad)" name="Total Sales" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive Chart 2: Payment Data Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
          <div className="space-y-0.5 border-b border-slate-100 pb-3">
            <h3 className="font-extrabold text-sm text-slate-900 font-sans flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-sky-600" />
              <span>Payment Method Data Breakdown</span>
            </h3>
            <p className="text-xs text-slate-500">
              Distribution between Cash vs UPI Digital Payments
            </p>
          </div>

          <div className="h-48 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={displayPaymentData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {displayPaymentData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: any) => formatINR(Number(val) || 0)} />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Total Sales</span>
              <span className="text-sm font-black text-slate-900 font-mono">
                {formatINR(totals.totalSales)}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 font-semibold">
              <span className="flex items-center gap-1.5 text-emerald-900">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Cash Payments</span>
              </span>
              <span className="font-mono font-black text-emerald-950">{formatINR(totals.salesCash)}</span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl bg-sky-50 border border-sky-200 font-semibold">
              <span className="flex items-center gap-1.5 text-sky-900">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <span>UPI Digital Payments</span>
              </span>
              <span className="font-mono font-black text-sky-950">{formatINR(totals.salesUpi)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tables Section: Today's Sales Data Table & Expenses Summary Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Sales Data Table */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 font-sans">
              <Receipt className="w-4 h-4 text-indigo-600" />
              <span>Today's Sales Invoices Table ({todayInvoices.length})</span>
            </h3>
            <span className="text-xs text-indigo-700 font-bold font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
              Total: {formatINR(totals.totalSales)}
            </span>
          </div>

          {todayInvoices.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center italic">
              No table bills or invoices generated yet for today.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Bill #</th>
                    <th className="py-2 px-3">Table</th>
                    <th className="py-2 px-3">Time</th>
                    <th className="py-2 px-3 text-center">Payment</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {todayInvoices.map((inv) => (
                    <tr key={inv.billNo} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-slate-900">#{inv.billNo}</td>
                      <td className="py-2 px-3">{inv.tableName}</td>
                      <td className="py-2 px-3 text-slate-500">{inv.createdAt || '04:00 PM'}</td>
                      <td className="py-2 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-800 border border-slate-200">
                          {inv.payment?.method || 'CASH'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-slate-900">
                        {formatINR(inv.grandTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Today's Expenses Summary Table */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 font-sans">
              <ShoppingCart className="w-4 h-4 text-rose-600" />
              <span>Today's Operational Expenses ({currentRecord.expenses?.length || 0})</span>
            </h3>
            <span className="text-xs text-rose-700 font-bold font-mono bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              Total: {formatINR(totals.totalExpenses)}
            </span>
          </div>

          {(!currentRecord.expenses || currentRecord.expenses.length === 0) ? (
            <p className="text-xs text-slate-500 py-6 text-center italic">
              No operational expenses logged for today yet.
            </p>
          ) : (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Expense Name</th>
                    <th className="py-2 px-3">Category</th>
                    <th className="py-2 px-3 text-center">Mode</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {currentRecord.expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{exp.name}</td>
                      <td className="py-2 px-3 text-slate-500">{exp.category}</td>
                      <td className="py-2 px-3 text-center font-mono text-[10px] font-bold text-slate-700">
                        {exp.paymentMethod}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-rose-700">
                        {formatINR(exp.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Embedded Monthly Ledger Section */}
      <div className="pt-4 border-t border-slate-200">
        <MonthlyLedgerTab
          recordsMap={recordsMap}
          onSelectDate={onSelectDate}
          onRefreshRecords={() => window.location.reload()}
        />
      </div>

      {/* Import Modals */}
      <ImportHistoricalDataModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        recordsMap={recordsMap}
        onRefreshRecords={() => window.location.reload()}
      />

      <ImportLegacyPosSalesModal
        isOpen={isLegacyPosModalOpen}
        onClose={() => setIsLegacyPosModalOpen(false)}
        recordsMap={recordsMap}
        onRefreshRecords={() => window.location.reload()}
      />
    </div>
  );
};
