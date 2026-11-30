import React, { useState } from 'react';
import { Layers, Banknote, CreditCard, CheckCircle2 } from 'lucide-react';

interface PartPaymentSectionProps {
  grandTotal: number;
  onSettle: (cashAmount: number, upiAmount: number) => void;
}

export const PartPaymentSection: React.FC<PartPaymentSectionProps> = ({ grandTotal, onSettle }) => {
  // Default half-half or cash 0 / upi grandTotal
  const [cashVal, setCashVal] = useState<string>(Math.round(grandTotal / 2).toString());
  const [upiVal, setUpiVal] = useState<string>((grandTotal - Math.round(grandTotal / 2)).toString());

  const numCash = parseFloat(cashVal) || 0;
  const numUpi = parseFloat(upiVal) || 0;
  const currentSum = numCash + numUpi;
  const diff = grandTotal - currentSum;
  const isValid = Math.abs(diff) < 0.01 && numCash >= 0 && numUpi >= 0;

  const handleCashChange = (val: string) => {
    setCashVal(val);
    const c = parseFloat(val) || 0;
    const remaining = Math.max(0, grandTotal - c);
    setUpiVal(remaining.toString());
  };

  const handleUpiChange = (val: string) => {
    setUpiVal(val);
    const u = parseFloat(val) || 0;
    const remaining = Math.max(0, grandTotal - u);
    setCashVal(remaining.toString());
  };

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div className="bg-purple-50/50 rounded-2xl p-4 border border-purple-200/80 space-y-4">
      <div className="flex items-center gap-2 text-purple-950 font-extrabold text-sm border-b border-purple-200/80 pb-2.5">
        <span className="p-1.5 rounded-lg bg-purple-600 text-white shadow-2xs">
          <Layers className="w-4 h-4" />
        </span>
        <div>
          <h3>Split / Part Payment Settlement</h3>
          <p className="text-[11px] font-normal text-purple-800">
            Pay partly in Cash & remaining balance via UPI
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Cash Input */}
        <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-amber-900 font-extrabold">
            <Banknote className="w-4 h-4 text-amber-600" />
            <span>Cash Portion (₹):</span>
          </div>
          <input
            type="number"
            min="0"
            max={grandTotal}
            value={cashVal}
            onChange={(e) => handleCashChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>

        {/* UPI Input */}
        <div className="bg-white p-3 rounded-xl border border-blue-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-blue-900 font-extrabold">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <span>UPI Portion (₹):</span>
          </div>
          <input
            type="number"
            min="0"
            max={grandTotal}
            value={upiVal}
            onChange={(e) => handleUpiChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Live Balance Summary */}
      <div className="bg-white p-3 rounded-xl border border-purple-200 flex items-center justify-between text-xs font-mono">
        <div>
          <span className="text-slate-500 block text-[10px]">Grand Total</span>
          <span className="font-bold text-slate-900">{formatINR(grandTotal)}</span>
        </div>
        <div>
          <span className="text-slate-500 block text-[10px]">Cash + UPI Sum</span>
          <span className={`font-bold ${isValid ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatINR(currentSum)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block text-[10px]">Remaining</span>
          <span className={`font-bold ${diff === 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatINR(Math.abs(diff))}
          </span>
        </div>
      </div>

      {!isValid && (
        <div className="text-[11px] text-rose-600 font-bold bg-rose-50 p-2 rounded-lg border border-rose-200">
          ⚠️ Split totals must add up exactly to {formatINR(grandTotal)}.
        </div>
      )}

      {/* Settle Button */}
      <button
        type="button"
        disabled={!isValid}
        onClick={() => onSettle(numCash, numUpi)}
        className="w-full py-3 px-4 rounded-xl font-black text-sm bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
      >
        <CheckCircle2 className="w-4 h-4" />
        <span>CONFIRM PART PAYMENT (Cash: {formatINR(numCash)} + UPI: {formatINR(numUpi)})</span>
      </button>
    </div>
  );
};
