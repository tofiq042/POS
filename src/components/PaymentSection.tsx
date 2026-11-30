import React, { useState } from 'react';
import { PaymentMethodType } from '../types/billingTypes';
import { CashWindow } from './CashWindow';
import { UpiWindow } from './UpiWindow';
import { PartPaymentSection } from './PartPaymentSection';
import { Banknote, CreditCard, Layers } from 'lucide-react';

interface PaymentSectionProps {
  grandTotal: number;
  onSettleCash: (cashAmount: number, tendered: number, change: number) => void;
  onSettleUpi: (upiAmount: number, refNo: string) => void;
  onSettlePartPayment: (cashAmount: number, upiAmount: number) => void;
}

export const PaymentSection: React.FC<PaymentSectionProps> = ({
  grandTotal,
  onSettleCash,
  onSettleUpi,
  onSettlePartPayment,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>('CASH');

  return (
    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <h3 className="font-black text-slate-900 text-sm">Select Payment Method</h3>
        <span className="text-xs font-mono font-bold text-slate-500">
          Bill Total: ₹{grandTotal.toFixed(2)}
        </span>
      </div>

      {/* Payment Method Tabs */}
      <div className="grid grid-cols-3 gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => setSelectedMethod('CASH')}
          className={`py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-1.5 cursor-pointer ${
            selectedMethod === 'CASH'
              ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
          }`}
        >
          <Banknote className="w-4 h-4" />
          <span>Full Cash</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedMethod('UPI')}
          className={`py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-1.5 cursor-pointer ${
            selectedMethod === 'UPI'
              ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Full UPI</span>
        </button>

        <button
          type="button"
          onClick={() => setSelectedMethod('PART_PAYMENT')}
          className={`py-2.5 px-3 rounded-xl border transition flex items-center justify-center gap-1.5 cursor-pointer ${
            selectedMethod === 'PART_PAYMENT'
              ? 'bg-purple-600 text-white border-purple-700 shadow-2xs'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Part Payment</span>
        </button>
      </div>

      {/* Active Method Window */}
      {selectedMethod === 'CASH' && (
        <CashWindow grandTotal={grandTotal} onSettle={onSettleCash} />
      )}

      {selectedMethod === 'UPI' && (
        <UpiWindow grandTotal={grandTotal} onSettle={onSettleUpi} />
      )}

      {selectedMethod === 'PART_PAYMENT' && (
        <PartPaymentSection grandTotal={grandTotal} onSettle={onSettlePartPayment} />
      )}
    </div>
  );
};
