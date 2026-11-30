import React from 'react';
import { DateRecord, CalculatedTotals } from '../types';
import { calculateRecordTotals } from '../utils/storage';
import { formatINR } from '../utils/dateUtils';
import { Wallet, TrendingUp, ShoppingCart, Lock, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface QuickStatsBarProps {
  record: DateRecord;
  onNavigateTab?: (tab: string) => void;
}

export const QuickStatsBar: React.FC<QuickStatsBarProps> = ({ record, onNavigateTab }) => {
  const totals: CalculatedTotals = calculateRecordTotals(record);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 bg-slate-100/70 border-b border-slate-200">
      {/* 1. Opening Balance Card */}
      <div
        className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-rose-600" />
            <span>Opening Balance</span>
          </span>
          {record.openingSaved ? (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
              Saved
            </span>
          ) : (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
              Draft
            </span>
          )}
        </div>
        <div className="text-2xl font-extrabold text-slate-900 tracking-tight font-mono">
          {formatINR(totals.totalOpening)}
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.openingCash)}</strong></span>
          <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.openingUpi)}</strong></span>
        </div>
      </div>

      {/* 2. Today Sales Card */}
      <div
        onClick={() => onNavigateTab && onNavigateTab('live_orders')}
        className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs hover:shadow-md transition relative overflow-hidden cursor-pointer group"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <span>Today Sales (Live Orders)</span>
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
            Income
          </span>
        </div>
        <div className="text-2xl font-extrabold text-emerald-600 tracking-tight flex items-center gap-1 font-mono">
          <span>{formatINR(totals.totalSales)}</span>
          <ArrowUpRight className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.salesCash)}</strong></span>
          <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.salesUpi)}</strong></span>
        </div>
      </div>

      {/* 3. Today Expenses Card */}
      <div
        className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <ShoppingCart className="w-4 h-4 text-rose-600" />
            <span>Today Expenses</span>
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
            {record.expenses?.length || 0} items
          </span>
        </div>
        <div className="text-2xl font-extrabold text-rose-600 tracking-tight flex items-center gap-1 font-mono">
          <span>{formatINR(totals.totalExpenses)}</span>
          <ArrowDownRight className="w-5 h-5 text-rose-600" />
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.expensesCash)}</strong></span>
          <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.expensesUpi)}</strong></span>
        </div>
      </div>

      {/* 4. Expected Closing Balance Card */}
      <div
        onClick={() => onNavigateTab && onNavigateTab('reports')}
        className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs hover:shadow-md transition relative overflow-hidden cursor-pointer group"
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-rose-600" />
            <span>Net Closing Balance</span>
          </span>
          {record.isFinalSaved ? (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
              Final Saved
            </span>
          ) : (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
              Live Calc
            </span>
          )}
        </div>
        <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
          {formatINR(totals.totalClosing)}
        </div>
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          <span>Cash: <strong className="text-slate-800 font-mono">{formatINR(totals.closingCash)}</strong></span>
          <span>UPI: <strong className="text-slate-800 font-mono">{formatINR(totals.closingUpi)}</strong></span>
        </div>
      </div>
    </div>
  );
};
