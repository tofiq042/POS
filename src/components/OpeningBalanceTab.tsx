import React, { useState, useEffect } from 'react';
import { DateRecord } from '../types';
import { getPreviousDateString, getNextDateString, formatDisplayDate, formatINR } from '../utils/dateUtils';
import { getRecordForDate, calculateRecordTotals } from '../utils/storage';
import { Wallet, Save, Lock, Unlock, ArrowRight, ShieldCheck, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

interface OpeningBalanceTabProps {
  record: DateRecord;
  onSaveOpening: (cash: number, upi: number) => void;
  onNavigateToDate: (dateStr: string) => void;
}

export const OpeningBalanceTab: React.FC<OpeningBalanceTabProps> = ({
  record,
  onSaveOpening,
  onNavigateToDate,
}) => {
  const [cashInput, setCashInput] = useState<string>(record.openingCash.toString());
  const [upiInput, setUpiInput] = useState<string>(record.openingUpi.toString());
  const [isUnlockedForEditing, setIsUnlockedForEditing] = useState<boolean>(false);
  const [showSavedFeedback, setShowSavedFeedback] = useState<boolean>(false);

  // Synchronize internal state when active record changes
  useEffect(() => {
    setCashInput(record.openingCash.toString());
    setUpiInput(record.openingUpi.toString());
    setIsUnlockedForEditing(false);
  }, [record.date, record.openingCash, record.openingUpi]);

  // Yesterday's closing balance reference
  const yesterdayDateStr = getPreviousDateString(record.date);
  const yesterdayRecord = getRecordForDate(yesterdayDateStr);
  const yesterdayTotals = calculateRecordTotals(yesterdayRecord);

  // Tomorrow's opening balance preview
  const tomorrowDateStr = getNextDateString(record.date);
  const tomorrowRecord = getRecordForDate(tomorrowDateStr);
  const tomorrowTotals = calculateRecordTotals(tomorrowRecord);

  // Rule: Editable if NOT yet saved, OR if explicitly unlocked by user override
  const isEditable = !record.openingSaved || isUnlockedForEditing;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const c = parseFloat(cashInput) || 0;
    const u = parseFloat(upiInput) || 0;
    onSaveOpening(c, u);
    setIsUnlockedForEditing(false);
    setShowSavedFeedback(true);
    setTimeout(() => setShowSavedFeedback(false), 3000);
  };

  const handleAutoFillFromYesterday = () => {
    setCashInput(yesterdayTotals.closingCash.toString());
    setUpiInput(yesterdayTotals.closingUpi.toString());
  };

  const currentTotal = (parseFloat(cashInput) || 0) + (parseFloat(upiInput) || 0);

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Tab Header Banner */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <Wallet className="w-6 h-6" />
            </span>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Opening Balance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Record morning cash & UPI floating balance for <strong className="text-slate-800 font-mono">{formatDisplayDate(record.date)}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Lock / Editable Status */}
        <div className="flex items-center gap-3">
          {record.openingSaved && !isUnlockedForEditing ? (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold shadow-xs">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>Opening Balance Saved & Read-Only</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold shadow-xs">
              <Unlock className="w-4 h-4 text-rose-600 animate-pulse" />
              <span>Opening Balance Editable</span>
            </div>
          )}
        </div>
      </div>

      {showSavedFeedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-800 text-xs flex items-center gap-2.5 shadow-xs animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Opening balance successfully committed and locked for {formatDisplayDate(record.date)}.</span>
        </div>
      )}

      {/* Main Grid: Input Form + Reference Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Input Form (Spans 2 cols on large) */}
        <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-slate-200 shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>Today's Opening Floating Money</span>
            </h3>
            
            {!record.openingSaved ? (
              <button
                type="button"
                onClick={handleAutoFillFromYesterday}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold border border-rose-200 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-rose-600" />
                <span>Auto-fill from Yesterday's Closing</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsUnlockedForEditing(!isUnlockedForEditing)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition cursor-pointer"
              >
                {isUnlockedForEditing ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Cancel Override</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5 text-rose-600" />
                    <span>Unlock / Edit Opening</span>
                  </>
                )}
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* CASH Opening Input */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Opening CASH (₹)</span>
                  <span className="text-[10px] text-rose-600 font-mono font-bold">Counter Cash</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    disabled={!isEditable}
                    value={cashInput}
                    onChange={(e) => setCashInput(e.target.value)}
                    placeholder="0.00"
                    className={`w-full bg-white border rounded-lg pl-7 pr-3 py-2 text-slate-900 font-bold text-lg font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 ${
                      !isEditable
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : 'border-slate-300'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Physical cash available in cafe counter drawer at opening.
                </p>
              </div>

              {/* UPI Opening Input */}
              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-2">
                <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                  <span>Opening UPI / Bank (₹)</span>
                  <span className="text-[10px] text-slate-600 font-mono font-bold">PhonePe / GPay</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-400 font-bold">₹</span>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    disabled={!isEditable}
                    value={upiInput}
                    onChange={(e) => setUpiInput(e.target.value)}
                    placeholder="0.00"
                    className={`w-full bg-white border rounded-lg pl-7 pr-3 py-2 text-slate-900 font-bold text-lg font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 ${
                      !isEditable
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : 'border-slate-300'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Digital QR code account floating balance at opening.
                </p>
              </div>
            </div>

            {/* Total Opening Calculated display */}
            <div className="bg-slate-900 text-white rounded-xl p-4.5 border border-slate-800 flex items-center justify-between shadow-xs">
              <div>
                <span className="text-xs text-slate-400 font-medium block">Total Opening Floating Balance</span>
                <div className="text-2xl font-black text-rose-400 font-mono">
                  {formatINR(currentTotal)}
                </div>
              </div>

              {/* Save Button */}
              {isEditable ? (
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition shadow-xs flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Opening Balance</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 text-emerald-300 text-xs font-semibold bg-emerald-500/20 px-3.5 py-2 rounded-lg border border-emerald-500/30">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Saved & Locked</span>
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Reference Panel: Yesterday & Tomorrow Opening Cards */}
        <div className="space-y-4">
          
          {/* Yesterday Closing / Auto-fill reference */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Yesterday Closing Reference</span>
              </span>
              <button
                onClick={() => onNavigateToDate(yesterdayDateStr)}
                className="text-[11px] text-rose-600 hover:underline font-semibold flex items-center gap-0.5 cursor-pointer"
              >
                <span>View {yesterdayDateStr}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Closing Cash:</span>
                <span className="font-bold text-slate-900 font-mono">{formatINR(yesterdayTotals.closingCash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Closing UPI:</span>
                <span className="font-bold text-slate-900 font-mono">{formatINR(yesterdayTotals.closingUpi)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 font-extrabold text-sm">
                <span className="text-slate-800">Yesterday Total Closing:</span>
                <span className="text-rose-600 font-mono">{formatINR(yesterdayTotals.totalClosing)}</span>
              </div>
            </div>

            {!record.openingSaved && (
              <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200 leading-relaxed">
                💡 Yesterday's closing balance automatically populates today's morning opening balance.
              </p>
            )}
          </div>

          {/* Tomorrow Opening Preview Card */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-800">Tomorrow Opening Preview</span>
              <button
                onClick={() => onNavigateToDate(tomorrowDateStr)}
                className="text-[11px] text-slate-500 hover:text-slate-900 flex items-center gap-0.5 cursor-pointer"
              >
                <span>Jump to {tomorrowDateStr}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Tomorrow Expected Opening:</span>
                <span className="font-bold text-rose-600 font-mono text-sm">{formatINR(tomorrowTotals.totalOpening)}</span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Once you complete today's Final Save in Tab 3, today's closing balance will automatically carry over as tomorrow's morning opening balance.
            </p>
          </div>

        </div>

      </div>
    </div>
  );
};
