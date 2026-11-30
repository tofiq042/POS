import React, { useState } from 'react';
import { QROrder } from '../../types/qrOrderTypes';
import { acceptQROrder, cancelQROrder } from '../../services/qrOrderService';
import { X, CheckCircle2, XCircle, Loader2, Coffee, AlertCircle, ShoppingBag } from 'lucide-react';

interface QROrderModalProps {
  order: QROrder | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const QROrderModal: React.FC<QROrderModalProps> = ({
  order,
  onClose,
  onSuccess,
}) => {
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!order) return null;

  // Handle Accept QR Order into active Table Order
  const handleAccept = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setActionError(null);

    try {
      await acceptQROrder(order.orderId);
      setIsProcessing(false);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error('Error accepting QR order:', err);
      setIsProcessing(false);
      setActionError(err.message || 'Failed to accept order into table bill.');
    }
  };

  // Handle Cancel QR Order
  const handleCancel = async () => {
    if (isProcessing) return;
    if (!confirm(`Cancel QR Order #${order.orderId.substring(0, 8)} for Table ${order.tableId}?`)) return;

    setIsProcessing(true);
    setActionError(null);

    try {
      await cancelQROrder(order.orderId, 'Cancelled by staff from POS');
      setIsProcessing(false);
      onClose();
    } catch (err: any) {
      console.error('Error cancelling QR order:', err);
      setIsProcessing(false);
      setActionError(err.message || 'Failed to cancel QR order.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4 animate-fade-in">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl text-white flex flex-col">
        {/* Modal Header */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-white leading-tight">
                Customer QR Order Review
              </h3>
              <p className="text-[10px] text-rose-400 font-mono font-bold uppercase tracking-wider">
                Table {order.tableId} • #{order.orderId.substring(0, 10)}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Error Notice */}
        {actionError && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs font-medium flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Order Details Body */}
        <div className="p-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Customer info if provided */}
          {(order.customerName || order.customerPhone || order.specialInstructions) && (
            <div className="p-3 bg-slate-800/80 border border-slate-700/80 rounded-2xl space-y-1 text-xs">
              {order.customerName && (
                <p className="text-slate-300 font-medium">
                  Customer Name: <strong className="text-white">{order.customerName}</strong>
                </p>
              )}
              {order.customerPhone && (
                <p className="text-slate-300 font-medium">
                  Phone: <strong className="text-white font-mono">{order.customerPhone}</strong>
                </p>
              )}
              {order.specialInstructions && (
                <p className="text-amber-300 font-semibold italic bg-amber-500/10 p-2 rounded-xl border border-amber-500/20 mt-1">
                  Instructions: "{order.specialInstructions}"
                </p>
              )}
            </div>
          )}

          {/* Itemized Table */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>ITEMS ORDERED</span>
              <span>PRICE</span>
            </div>

            <div className="space-y-2">
              {order.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-lg bg-rose-600/30 text-rose-300 border border-rose-500/40 font-mono font-black text-xs shrink-0">
                      {item.quantity}x
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-100 truncate">{item.name}</p>
                      {item.specialInstructions && (
                        <p className="text-[10px] text-amber-300 italic">{item.specialInstructions}</p>
                      )}
                    </div>
                  </div>

                  <span className="font-mono font-black text-slate-200 shrink-0">
                    ₹{item.total}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Subtotal */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-sm">
            <span className="font-bold text-slate-400 font-mono text-xs">ORDER SUBTOTAL</span>
            <span className="font-black font-mono text-lg text-white">₹{order.subtotal}</span>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 bg-slate-950 border-t border-slate-800 flex items-center gap-2.5">
          <button
            onClick={handleCancel}
            disabled={isProcessing}
            className="flex-1 py-3 px-3 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 hover:text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 border border-slate-700"
          >
            <XCircle className="w-4 h-4 text-rose-400" />
            <span>REJECT</span>
          </button>

          <button
            onClick={handleAccept}
            disabled={isProcessing}
            className="flex-2 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-xs transition cursor-pointer shadow-md flex items-center justify-center gap-2 border border-emerald-500 uppercase tracking-wider"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>MERGING INTO TABLE...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                <span>ACCEPT & MERGE TO TABLE {order.tableId}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
