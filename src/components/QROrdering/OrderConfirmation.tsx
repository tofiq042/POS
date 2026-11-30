import React, { useEffect, useState } from 'react';
import { QROrder, QROrderStatus } from '../../types/qrOrderTypes';
import { subscribeQROrderById } from '../../services/qrOrderService';
import { CheckCircle2, Clock, ChefHat, CheckCheck, XCircle, Coffee, PlusCircle } from 'lucide-react';

interface OrderConfirmationProps {
  initialOrder: QROrder;
  onOrderMore: () => void;
}

export const OrderConfirmation: React.FC<OrderConfirmationProps> = ({
  initialOrder,
  onOrderMore,
}) => {
  const [currentOrder, setCurrentOrder] = useState<QROrder>(initialOrder);

  // Subscribe to real-time status updates for this order
  useEffect(() => {
    const unsub = subscribeQROrderById(initialOrder.orderId, (updated) => {
      if (updated) {
        setCurrentOrder(updated);
      }
    });
    return () => unsub();
  }, [initialOrder.orderId]);

  // Helper for Status Badge & Stepper
  const renderStatusStepper = (status: QROrderStatus) => {
    const steps: { key: QROrderStatus; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
      { key: 'NEW', label: 'Order Sent', icon: Clock },
      { key: 'ACCEPTED', label: 'Accepted by Kitchen', icon: ChefHat },
      { key: 'SETTLED', label: 'Completed', icon: CheckCheck },
    ];

    if (status === 'CANCELLED') {
      return (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-1">
          <XCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <h4 className="font-extrabold text-sm text-rose-900">Order Cancelled</h4>
          <p className="text-xs text-rose-700">
            {currentOrder.specialInstructions || 'Please ask cafe staff for assistance.'}
          </p>
        </div>
      );
    }

    const currentStepIndex =
      status === 'NEW' ? 0 : status === 'ACCEPTED' || status === 'READY' ? 1 : 2;

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 relative">
          {steps.map((step, idx) => {
            const isCompleted = idx <= currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            const Icon = step.icon;

            return (
              <div key={step.key} className="flex-1 flex flex-col items-center text-center relative z-10">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                    isCurrent
                      ? 'bg-rose-600 text-white ring-4 ring-rose-100 font-bold scale-110'
                      : isCompleted
                      ? 'bg-emerald-500 text-white font-bold'
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span
                  className={`text-[10px] font-bold mt-1.5 leading-tight ${
                    isCurrent ? 'text-rose-600 font-extrabold' : isCompleted ? 'text-emerald-700' : 'text-slate-400'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white font-sans p-4 flex flex-col justify-between max-w-lg mx-auto">
      <div className="space-y-6 my-auto py-6">
        {/* Brand & Success Header */}
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-3xl flex items-center justify-center mx-auto shadow-lg">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">ORDER RECEIVED</h1>
          <p className="text-xs text-slate-300 font-medium">
            Your order has been sent directly to the Batchelor's Cafe counter!
          </p>
        </div>

        {/* Order Details Card */}
        <div className="bg-slate-800 border border-slate-700/80 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-700 pb-3">
            <div>
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                ORDER NUMBER
              </span>
              <span className="text-base font-black font-mono text-rose-400">
                #{currentOrder.orderId.substring(0, 12)}
              </span>
            </div>

            <div className="text-right">
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                LOCATION
              </span>
              <span className="text-sm font-black text-white font-mono bg-slate-700 px-2.5 py-1 rounded-xl">
                TABLE {currentOrder.tableId}
              </span>
            </div>
          </div>

          {/* Real-time Order Status Tracker */}
          <div className="py-2">
            {renderStatusStepper(currentOrder.status)}
          </div>

          {/* Itemized Order List */}
          <div className="space-y-2 pt-2 border-t border-slate-700">
            <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
              ORDERED ITEMS ({currentOrder.items.length})
            </span>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {currentOrder.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs py-1">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-700 font-mono font-bold text-rose-300 flex items-center justify-center text-[10px]">
                      {item.quantity}x
                    </span>
                    <span className="font-semibold text-slate-200">{item.name}</span>
                  </div>
                  <span className="font-mono font-bold text-slate-300">₹{item.total}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-700 text-sm font-bold">
              <span className="text-slate-400 font-mono text-xs">TOTAL AMOUNT</span>
              <span className="font-mono font-black text-white text-base">₹{currentOrder.subtotal}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Action Button */}
      <div className="pt-4 pb-2">
        <button
          onClick={onOrderMore}
          className="w-full py-3.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white font-black text-sm transition cursor-pointer shadow-lg flex items-center justify-center gap-2 border border-rose-500 uppercase tracking-wider"
        >
          <PlusCircle className="w-5 h-5 text-rose-200" />
          <span>ORDER MORE ITEMS</span>
        </button>
      </div>
    </div>
  );
};
