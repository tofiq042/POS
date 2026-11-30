import React, { useState } from 'react';
import { Banknote, CheckCircle2, ArrowRight } from 'lucide-react';

interface CashWindowProps {
  grandTotal: number;
  onSettle: (cashAmount: number, tenderedCash: number, changeGiven: number) => void;
}

export const CashWindow: React.FC<CashWindowProps> = ({ grandTotal, onSettle }) => {
  const [tendered, setTendered] = useState<string>(grandTotal.toString());

  const numTendered = parseFloat(tendered) || 0;
  const changeGiven = Math.max(0, numTendered - grandTotal);
  const isValid = numTendered >= grandTotal;

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  const quickAmounts = [
    Math.ceil(grandTotal),
    Math.ceil(grandTotal / 50) * 50,
    Math.ceil(grandTotal / 100) * 100,
    200,
    500,
  ].filter((amt, idx, self) => amt >= grandTotal && self.indexOf(amt) === idx);

  return (
    <div className="bg-amber-50/50 rounded-2xl p-4 border border-amber-200/80 space-y-4">
      <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm border-b border-amber-200/80 pb-2.5">
        <span className="p-1.5 rounded-lg bg-amber-500 text-white shadow-2xs">
          <Banknote className="w-4 h-4" />
        </span>
        <div>
          <h3>Cash Settlement Window</h3>
          <p className="text-[11px] font-normal text-amber-800">
            Collect physical cash from customer & return exact change
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        {/* Payable Amount */}
        <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-1">
          <span className="text-[11px] font-bold text-amber-900 block">Total Cash Due</span>
          <span className="text-xl font-black text-amber-900 font-mono">{formatINR(grandTotal)}</span>
        </div>

        {/* Change Return */}
        <div className={`p-3 rounded-xl border space-y-1 ${changeGiven > 0 ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-amber-200'}`}>
          <span className="text-[11px] font-bold text-slate-700 block">Change to Return</span>
          <span className={`text-xl font-black font-mono ${changeGiven > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
            {formatINR(changeGiven)}
          </span>
        </div>
      </div>

      {/* Cash Tendered Input */}
      <div className="space-y-1.5 text-xs">
        <label className="font-bold text-slate-800 block">Cash Received from Customer (₹):</label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono font-bold text-slate-500">₹</span>
          <input
            type="number"
            min={grandTotal}
            value={tendered}
            onChange={(e) => setTendered(e.target.value)}
            className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-base font-black font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
            placeholder="Enter cash received..."
          />
        </div>

        {/* Quick Cash Presets */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[10px] text-slate-400 font-bold uppercase">Quick Presets:</span>
          {quickAmounts.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setTendered(amt.toString())}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer border ${
                numTendered === amt
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
              }`}
            >
              ₹{amt}
            </button>
          ))}
        </div>
      </div>

      {/* Warning if insufficient */}
      {!isValid && (
        <div className="text-[11px] font-bold text-rose-600 bg-rose-50 p-2 rounded-lg border border-rose-200">
          ⚠️ Cash received is less than the total due ({formatINR(grandTotal)}).
        </div>
      )}

      {/* Settle Now Button */}
      <button
        type="button"
        disabled={!isValid}
        onClick={() => onSettle(grandTotal, numTendered, changeGiven)}
        className="w-full py-3 px-4 rounded-xl font-black text-sm bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
      >
        <CheckCircle2 className="w-4 h-4" />
        <span>SETTLE CASH NOW ({formatINR(grandTotal)})</span>
      </button>
    </div>
  );
};
