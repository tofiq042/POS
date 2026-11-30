import React, { useState, useEffect } from 'react';
import { DateRecord } from '../types';
import { calculateRecordTotals } from '../utils/storage';
import { formatINR, formatDisplayDate } from '../utils/dateUtils';
import { printDayEndSummary, DayEndSummaryData } from '../utils/printUtils';
import {
  Lock,
  Calculator,
  TrendingUp,
  Save,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Banknote,
  CreditCard,
  Sparkles,
  Coins,
  Copy,
  Check,
  Share2,
  AlertTriangle,
  PieChart,
  ChevronDown,
  ChevronUp,
  Printer,
} from 'lucide-react';

interface ClosingBalanceTabProps {
  record: DateRecord;
  onSaveSalesAndFinalize: (salesCash: number, salesUpi: number, notes?: string) => void;
  onNavigateToDate: (dateStr: string) => void;
}

export const ClosingBalanceTab: React.FC<ClosingBalanceTabProps> = ({
  record,
  onSaveSalesAndFinalize,
  onNavigateToDate,
}) => {
  const [salesCashInput, setSalesCashInput] = useState<string>(record.salesCash.toString());
  const [salesUpiInput, setSalesUpiInput] = useState<string>(record.salesUpi.toString());
  const [notesInput, setNotesInput] = useState<string>(record.notes || '');
  const [showSavedToast, setShowSavedToast] = useState<boolean>(false);
  const [copiedWhatsapp, setCopiedWhatsapp] = useState<boolean>(false);

  // Extra Feature: Physical Cash Denomination Counter state
  const [showDenominationCounter, setShowDenominationCounter] = useState<boolean>(false);
  const [denom500, setDenom500] = useState<string>('0');
  const [denom200, setDenom200] = useState<string>('0');
  const [denom100, setDenom100] = useState<string>('0');
  const [denom50, setDenom50] = useState<string>('0');
  const [denom20, setDenom20] = useState<string>('0');
  const [denom10, setDenom10] = useState<string>('0');
  const [denomCoins, setDenomCoins] = useState<string>('0');

  useEffect(() => {
    setSalesCashInput(record.salesCash.toString());
    setSalesUpiInput(record.salesUpi.toString());
    setNotesInput(record.notes || '');
  }, [record.date, record.salesCash, record.salesUpi, record.notes]);

  // Live Calculations based on input values
  const currentSalesCash = parseFloat(salesCashInput) || 0;
  const currentSalesUpi = parseFloat(salesUpiInput) || 0;
  const currentTotalSales = currentSalesCash + currentSalesUpi;

  const totals = calculateRecordTotals(record);

  // Closing Formula: Closing = Opening + Sales - Expenses
  const liveClosingCash = totals.openingCash + currentSalesCash - totals.expensesCash;
  const liveClosingUpi = totals.openingUpi + currentSalesUpi - totals.expensesUpi;
  const liveTotalClosing = liveClosingCash + liveClosingUpi;

  // Physical Denomination Calculation
  const count500 = parseInt(denom500) || 0;
  const count200 = parseInt(denom200) || 0;
  const count100 = parseInt(denom100) || 0;
  const count50 = parseInt(denom50) || 0;
  const count20 = parseInt(denom20) || 0;
  const count10 = parseInt(denom10) || 0;
  const countCoins = parseFloat(denomCoins) || 0;

  const totalPhysicalCash =
    count500 * 500 +
    count200 * 200 +
    count100 * 100 +
    count50 * 50 +
    count20 * 20 +
    count10 * 10 +
    countCoins;

  const cashVariance = totalPhysicalCash - liveClosingCash;

  const handleFinalSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSalesAndFinalize(currentSalesCash, currentSalesUpi, notesInput);
    setShowSavedToast(true);
    setTimeout(() => setShowSavedToast(false), 4000);
  };

  const handleCopyWhatsAppSummary = () => {
    const netProfit = currentTotalSales - totals.totalExpenses;
    const text = `*BATCHELORS CAFE - DAILY SETTLEMENT REPORT*
📅 *Date:* ${formatDisplayDate(record.date)}

💵 *OPENING BALANCE:* ${formatINR(totals.totalOpening)}
   └ Cash: ${formatINR(totals.openingCash)} | UPI: ${formatINR(totals.openingUpi)}

📈 *GROSS SALES TODAY:* ${formatINR(currentTotalSales)}
   └ Cash Sales: ${formatINR(currentSalesCash)}
   └ UPI/QR Sales: ${formatINR(currentSalesUpi)}

💸 *TOTAL EXPENSES:* ${formatINR(totals.totalExpenses)}
   └ Cash Exp: ${formatINR(totals.expensesCash)} | UPI Exp: ${formatINR(totals.expensesUpi)}

-----------------------------------------
🪙 *CASH IN DRAWER (CLOSING CASH):* ${formatINR(liveClosingCash)}
📱 *CLOSING UPI ACCOUNT:* ${formatINR(liveClosingUpi)}
💰 *NET TOTAL CLOSING BALANCE:* ${formatINR(liveTotalClosing)}
📊 *NET OPERATING PROFIT:* ${formatINR(netProfit)}
-----------------------------------------
${notesInput ? `📝 *Notes:* ${notesInput}\n` : ''}✅ *Batchelors Cafe Ledger System*`;

    navigator.clipboard.writeText(text);
    setCopiedWhatsapp(true);
    setTimeout(() => setCopiedWhatsapp(false), 3000);
  };

  const handleAppendDenominationToNotes = () => {
    const denomBreakdown = `[Drawer Audit] 500x${count500}, 200x${count200}, 100x${count100}, 50x${count50}, 20x${count20}, 10x${count10}, Coins: ₹${countCoins} | Physical Total: ₹${totalPhysicalCash} (${cashVariance === 0 ? 'Exact Match' : cashVariance < 0 ? `Shortage: ₹${Math.abs(cashVariance)}` : `Excess: ₹${cashVariance}`})`;
    setNotesInput((prev) => (prev ? `${prev}\n${denomBreakdown}` : denomBreakdown));
  };

  const [printingSummary, setPrintingSummary] = useState(false);
  const [summaryNotice, setSummaryNotice] = useState<string | null>(null);

  const handlePrintDayEndSummary = async () => {
    setPrintingSummary(true);
    const summaryData: DayEndSummaryData = {
      dateStr: formatDisplayDate(record.date),
      openingCash: totals.openingCash,
      openingUpi: totals.openingUpi,
      totalOpening: totals.totalOpening,
      salesCash: currentSalesCash,
      salesUpi: currentSalesUpi,
      totalSales: currentTotalSales,
      expensesCash: totals.expensesCash,
      expensesUpi: totals.expensesUpi,
      totalExpenses: totals.totalExpenses,
      closingCash: liveClosingCash,
      closingUpi: liveClosingUpi,
      totalClosing: liveTotalClosing,
      netProfit: currentTotalSales - totals.totalExpenses,
      notes: notesInput,
    };

    const res = await printDayEndSummary(summaryData);
    setPrintingSummary(false);
    if (res.method === 'escpos' && res.success) {
      setSummaryNotice(`⚡ ${res.message}`);
      setTimeout(() => setSummaryNotice(null), 4000);
    } else if (res.message) {
      setSummaryNotice(`ℹ️ ${res.message}`);
      setTimeout(() => setSummaryNotice(null), 4000);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
            <Calculator className="w-6 h-6" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Closing Balance & Final Settlement</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Calculate day closing, enter total sales revenue, and finalize ledger for <strong className="text-slate-800 font-mono">{formatDisplayDate(record.date)}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handlePrintDayEndSummary}
            disabled={printingSummary}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
            title="Print Thermal Day-End Financial Summary"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>{printingSummary ? 'Printing...' : 'Print Day-End Summary'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyWhatsAppSummary}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Copy WhatsApp Formatted Settlement Report"
          >
            {copiedWhatsapp ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4 text-emerald-600" />}
            <span>{copiedWhatsapp ? 'Copied Report!' : 'WhatsApp Report'}</span>
          </button>

          {record.isFinalSaved ? (
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Day Closed & Final Saved</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold shadow-xs">
              <Sparkles className="w-4 h-4 text-rose-600 animate-pulse" />
              <span>Day In Progress / Open</span>
            </div>
          )}
        </div>
      </div>

      {summaryNotice && (
        <div className="bg-slate-900 text-amber-300 border border-slate-700 rounded-xl p-3 text-xs font-bold flex items-center justify-between gap-2 shadow-xs animate-fadeIn">
          <span>{summaryNotice}</span>
        </div>
      )}

      {showSavedToast && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-800 text-xs flex items-center justify-between gap-2 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              <strong>Final Save Completed!</strong> Data for {formatDisplayDate(record.date)} has been committed. Closing balance of {formatINR(liveTotalClosing)} carried forward to tomorrow.
            </span>
          </div>
        </div>
      )}

      {/* Formula Explanation Banner */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 text-xs text-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 font-mono flex-wrap">
          <span className="text-rose-600 font-bold">Standard Formula:</span>
          <span className="bg-slate-100 text-slate-900 px-2 py-1 rounded-md font-bold border border-slate-200">Cash in Drawer (Closing)</span>
          <span>=</span>
          <span className="bg-slate-50 text-slate-700 px-2 py-1 rounded-md font-bold border border-slate-200">Opening Cash</span>
          <span>+</span>
          <span className="bg-emerald-50 text-emerald-700 px-2 py-1 rounded-md font-bold border border-emerald-200">Sales Amount</span>
          <span>-</span>
          <span className="bg-rose-50 text-rose-700 px-2 py-1 rounded-md font-bold border border-rose-200">Expenses</span>
        </div>
      </div>

      <form onSubmit={handleFinalSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left 2 Columns: Manual Sales Input & Formula Components */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Sales Revenue Input Box */}
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Enter Daily Sales Revenue</span>
                </h3>
                <span className="text-xs text-slate-500">Counter / POS Revenue</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Cash Sales Input */}
                <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-rose-600" />
                    <span>CASH Sales Amount (₹)</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={salesCashInput}
                      onChange={(e) => setSalesCashInput(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-white border border-slate-300 rounded-lg pl-7 pr-3 py-2 text-slate-900 font-bold text-lg font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* UPI Sales Input */}
                <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                    <span>UPI / QR Sales Amount (₹)</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={salesUpiInput}
                      onChange={(e) => setSalesUpiInput(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-white border border-slate-300 rounded-lg pl-7 pr-3 py-2 text-slate-900 font-bold text-lg font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>

              {/* Total Gross Sales Banner */}
              <div className="bg-white rounded-xl p-4 border border-slate-200 flex items-center justify-between shadow-2xs">
                <span className="text-xs text-slate-600 font-bold">Total Gross Sales Today</span>
                <span className="text-2xl font-black text-rose-600 font-mono">{formatINR(currentTotalSales)}</span>
              </div>

              {/* AUTO-CALCULATED CLOSING BALANCES LIVE HIGHLIGHT (CASH, UPI, & GRAND TOTAL) */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                      <Calculator className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                        AUTOMATICALLY CALCULATED CLOSING BALANCES
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Realtime formula: Closing = Opening + Sales - Expenses
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg font-bold">
                    Auto-Calculated Live
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* 1. Calculated Cash in Drawer */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-800 font-bold flex items-center gap-1">
                        <Banknote className="w-3.5 h-3.5 text-rose-600" />
                        <span>Calculated Cash in Drawer</span>
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 font-mono">
                      {formatINR(liveClosingCash)}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono pt-1 border-t border-slate-200/80 flex flex-wrap justify-between">
                      <span>Formula: ₹{totals.openingCash} + ₹{currentSalesCash} - ₹{totals.expensesCash}</span>
                    </div>
                  </div>

                  {/* 2. Calculated UPI Account */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-800 font-bold flex items-center gap-1">
                        <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                        <span>Calculated Closing UPI</span>
                      </span>
                    </div>
                    <div className="text-2xl font-black text-slate-900 font-mono">
                      {formatINR(liveClosingUpi)}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono pt-1 border-t border-slate-200/80 flex flex-wrap justify-between">
                      <span>Formula: ₹{totals.openingUpi} + ₹{currentSalesUpi} - ₹{totals.expensesUpi}</span>
                    </div>
                  </div>

                  {/* 3. Grand Total Closing Balance */}
                  <div className="bg-rose-50/80 p-3.5 rounded-xl border border-rose-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-rose-900 font-extrabold flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-rose-600" />
                        <span>GRAND TOTAL CLOSING</span>
                      </span>
                    </div>
                    <div className="text-2xl font-black text-rose-600 font-mono">
                      {formatINR(liveTotalClosing)}
                    </div>
                    <div className="text-[10px] text-rose-700/80 font-mono pt-1 border-t border-rose-200/80 flex flex-wrap justify-between">
                      <span>Closing Cash ({formatINR(liveClosingCash)}) + Closing UPI ({formatINR(liveClosingUpi)})</span>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Formula Component Breakdown Table */}
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>Summary Component Breakdown</span>
                <span className="text-xs font-normal text-slate-500">Realtime Math Engine</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {/* 1. Opening */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block text-[11px] mb-1 font-semibold">Opening Floating</span>
                  <div className="text-lg font-extrabold text-blue-600 font-mono">{formatINR(totals.totalOpening)}</div>
                  <div className="text-[10px] text-slate-500 mt-1.5 flex justify-between font-mono pt-1.5 border-t border-slate-200/60">
                    <span>Cash: {formatINR(totals.openingCash)}</span>
                    <span>UPI: {formatINR(totals.openingUpi)}</span>
                  </div>
                </div>

                {/* 2. Sales (+) */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block text-[11px] mb-1 font-semibold">Total Sales Revenue (+)</span>
                  <div className="text-lg font-extrabold text-emerald-600 font-mono">{formatINR(currentTotalSales)}</div>
                  <div className="text-[10px] text-slate-500 mt-1.5 flex justify-between font-mono pt-1.5 border-t border-slate-200/60">
                    <span>Cash: {formatINR(currentSalesCash)}</span>
                    <span>UPI: {formatINR(currentSalesUpi)}</span>
                  </div>
                </div>

                {/* 3. Expenses (-) */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <span className="text-slate-500 block text-[11px] mb-1 font-semibold">Total Expenses (-)</span>
                  <div className="text-lg font-extrabold text-rose-600 font-mono">{formatINR(totals.totalExpenses)}</div>
                  <div className="text-[10px] text-slate-500 mt-1.5 flex justify-between font-mono pt-1.5 border-t border-slate-200/60">
                    <span>Cash: {formatINR(totals.expensesCash)}</span>
                    <span>UPI: {formatINR(totals.expensesUpi)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* MANDATORY FEATURE: Physical Cash Denomination Counter & Drawer Audit */}
            <div className="bg-white rounded-2xl p-5 border-2 border-indigo-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-600 text-white shadow-xs">
                    <Coins className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      Mandatory Feature: Physical Cash Denomination Counter & Drawer Audit
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Physical shift-end cash count required to match calculated Cash in Drawer ({formatINR(liveClosingCash)})
                    </p>
                  </div>
                </div>
                <span className="text-xs bg-rose-50 text-rose-700 px-2.5 py-1 rounded-lg font-bold font-mono border border-rose-200">
                  Mandatory Daily Audit
                </span>
              </div>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {/* 500 */}
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                    <label className="text-[11px] font-bold text-slate-700 block">₹500 Notes</label>
                    <input
                      type="number"
                      min="0"
                      value={denom500}
                      onChange={(e) => setDenom500(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count500 * 500}</span>
                  </div>

                    {/* 200 */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">₹200 Notes</label>
                      <input
                        type="number"
                        min="0"
                        value={denom200}
                        onChange={(e) => setDenom200(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count200 * 200}</span>
                    </div>

                    {/* 100 */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">₹100 Notes</label>
                      <input
                        type="number"
                        min="0"
                        value={denom100}
                        onChange={(e) => setDenom100(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count100 * 100}</span>
                    </div>

                    {/* 50 */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">₹50 Notes</label>
                      <input
                        type="number"
                        min="0"
                        value={denom50}
                        onChange={(e) => setDenom50(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count50 * 50}</span>
                    </div>

                    {/* 20 */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">₹20 Notes</label>
                      <input
                        type="number"
                        min="0"
                        value={denom20}
                        onChange={(e) => setDenom20(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count20 * 20}</span>
                    </div>

                    {/* 10 */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1">
                      <label className="text-[11px] font-bold text-slate-700 block">₹10 Notes</label>
                      <input
                        type="number"
                        min="0"
                        value={denom10}
                        onChange={(e) => setDenom10(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{count10 * 10}</span>
                    </div>

                    {/* Coins */}
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1 sm:col-span-2">
                      <label className="text-[11px] font-bold text-slate-700 block">Coins / Small Cash (₹ Total)</label>
                      <input
                        type="number"
                        min="0"
                        value={denomCoins}
                        onChange={(e) => setDenomCoins(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-slate-900 font-bold font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                      <span className="text-[10px] text-slate-500 block font-mono text-right">= ₹{countCoins}</span>
                    </div>
                  </div>

                  {/* Audit Comparison Bar */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-500 block font-medium">Physical Cash Counted</span>
                      <span className="text-xl font-black text-slate-900 font-mono">{formatINR(totalPhysicalCash)}</span>
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-500 block font-medium">Expected Drawer Cash</span>
                      <span className="text-xl font-bold text-slate-700 font-mono">{formatINR(liveClosingCash)}</span>
                    </div>

                    <div>
                      <span className="text-[11px] text-slate-500 block font-medium">Drawer Variance</span>
                      {cashVariance === 0 ? (
                        <span className="text-xs font-bold px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Exact Match</span>
                        </span>
                      ) : cashVariance < 0 ? (
                        <span className="text-xs font-bold px-2.5 py-1 rounded bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Shortage: {formatINR(Math.abs(cashVariance))}</span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold px-2.5 py-1 rounded bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                          <span>Excess: {formatINR(cashVariance)}</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleAppendDenominationToNotes}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      Attach to Notes
                    </button>
                  </div>
                </div>
            </div>

            {/* Notes Input */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Day Notes / Remarks <span className="text-slate-400">(Optional)</span>
              </label>
              <textarea
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Write any daily remarks, vendor delivery notes, or cash reconciliation notes..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white h-20 resize-none font-mono"
              />
            </div>

          </div>

          {/* Right Column: Final Closing Results Card & Save Button */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-5 text-slate-900">
              <div className="border-b border-slate-100 pb-3">
                <span className="text-xs uppercase font-mono tracking-wider text-rose-600 font-bold block">
                  Final Settlement Calculation
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1">Calculated Closing Balance</h3>
              </div>

              {/* Cash Closing Breakdown */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-700 font-medium flex items-center gap-1">
                    <Banknote className="w-3.5 h-3.5 text-rose-600" />
                    <span>Closing CASH in Drawer</span>
                  </span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {formatINR(liveClosingCash)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  ₹{totals.openingCash} + ₹{currentSalesCash} - ₹{totals.expensesCash}
                </div>
              </div>

              {/* UPI Closing Breakdown */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-700 font-medium flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                    <span>Closing UPI Account</span>
                  </span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {formatINR(liveClosingUpi)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  ₹{totals.openingUpi} + ₹{currentSalesUpi} - ₹{totals.expensesUpi}
                </div>
              </div>

              {/* Total Closing Single Dark Hero Panel */}
              <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 text-center space-y-1 shadow-md">
                <span className="text-xs text-rose-300 font-bold uppercase tracking-wider block">
                  Total Net Closing Balance
                </span>
                <div className="text-3xl font-black text-rose-400 font-mono">
                  {formatINR(liveTotalClosing)}
                </div>
              </div>

              {/* Net Profit Summary */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <span className="text-slate-700">Net Day Operating Profit:</span>
                <span className={`font-black font-mono text-sm ${currentTotalSales - totals.totalExpenses >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {formatINR(currentTotalSales - totals.totalExpenses)}
                </span>
              </div>

              {/* Final Save Action Button */}
              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm tracking-wide shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-5 h-5" />
                <span>FINAL SAVE FOR THIS DATE</span>
              </button>

              <p className="text-[11px] text-slate-400 text-center leading-relaxed">
                Clicking <strong>Final Save</strong> commits all numbers for {record.date} and automatically passes {formatINR(liveTotalClosing)} as tomorrow's opening balance.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
