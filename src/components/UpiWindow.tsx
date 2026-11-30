import React, { useState } from 'react';
import { CreditCard, QrCode, CheckCircle2 } from 'lucide-react';

interface UpiWindowProps {
  grandTotal: number;
  onSettle: (upiAmount: number, refNo: string) => void;
}

export const UpiWindow: React.FC<UpiWindowProps> = ({ grandTotal, onSettle }) => {
  const [txnRef, setTxnRef] = useState<string>('');

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div className="bg-blue-50/50 rounded-2xl p-4 border border-blue-200/80 space-y-4">
      <div className="flex items-center gap-2 text-blue-950 font-extrabold text-sm border-b border-blue-200/80 pb-2.5">
        <span className="p-1.5 rounded-lg bg-blue-600 text-white shadow-2xs">
          <CreditCard className="w-4 h-4" />
        </span>
        <div>
          <h3>UPI / QR Settlement Window</h3>
          <p className="text-[11px] font-normal text-blue-800">
            GPay, PhonePe, Paytm or BHIM QR Scanner Payment
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3.5 rounded-xl border border-blue-200">
        {/* Visual QR Code Display */}
        <div className="w-32 h-32 bg-slate-900 rounded-xl p-2 flex flex-col items-center justify-center text-white shrink-0 shadow-sm border-2 border-blue-600 relative overflow-hidden group">
          <QrCode className="w-20 h-20 text-blue-400 group-hover:scale-105 transition" />
          <span className="text-[9px] font-mono font-bold text-amber-300 mt-1">SCAN & PAY</span>
        </div>

        <div className="space-y-2 text-xs flex-1">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Total UPI Payable</span>
            <span className="text-2xl font-black text-blue-700 font-mono">{formatINR(grandTotal)}</span>
          </div>
          <div className="bg-blue-50 p-2 rounded-lg border border-blue-100 text-[11px] font-mono text-blue-900 space-y-0.5">
            <div className="font-bold">VPA: batchelorscafe@upi</div>
            <div className="text-[10px] text-slate-500">Batchelor's Cafe Bharuch</div>
          </div>
        </div>
      </div>

      {/* Transaction Ref / UTR Input */}
      <div className="space-y-1.5 text-xs">
        <label className="font-bold text-slate-800 block">UPI Reference / UTR No. (Optional):</label>
        <input
          type="text"
          placeholder="e.g. 423910827361 or Txn ID"
          value={txnRef}
          onChange={(e) => setTxnRef(e.target.value)}
          className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
        />
      </div>

      {/* Settle Button */}
      <button
        type="button"
        onClick={() => onSettle(grandTotal, txnRef || `UPI-${Date.now().toString().slice(-6)}`)}
        className="w-full py-3 px-4 rounded-xl font-black text-sm bg-blue-600 hover:bg-blue-700 text-white transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
      >
        <CheckCircle2 className="w-4 h-4" />
        <span>CONFIRM UPI PAYMENT ({formatINR(grandTotal)})</span>
      </button>
    </div>
  );
};
