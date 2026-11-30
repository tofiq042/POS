import React, { useEffect, useState } from 'react';
import { QROrder } from '../../types/qrOrderTypes';
import { subscribeActiveQROrders, acceptQROrder } from '../../services/qrOrderService';
import {
  startQRAlert,
  stopQRAlert,
  syncQRAlert,
  playOrderAlertChime,
  isAudioUnlocked,
  unlockAudioContext,
  subscribeAudioStatus,
} from '../../utils/audioAlert';
import { QROrderModal } from './QROrderModal';
import { Bell, CheckCircle2, Eye, Volume2, VolumeX, Loader2 } from 'lucide-react';

interface GlobalQROrderListenerProps {
  onNavigateToBilling?: () => void;
}

export const GlobalQROrderListener: React.FC<GlobalQROrderListenerProps> = ({
  onNavigateToBilling,
}) => {
  const [activeNewOrders, setActiveNewOrders] = useState<QROrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<QROrder | null>(null);
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(isAudioUnlocked());

  // Subscribe to Audio unlock status
  useEffect(() => {
    const unsubAudio = subscribeAudioStatus((unlocked) => {
      setAudioUnlocked(unlocked);
    });
    return () => unsubAudio();
  }, []);

  // Subscribe to real-time QR orders and manage continuous alert looping
  useEffect(() => {
    const unsub = subscribeActiveQROrders((orders) => {
      const newOrders = orders.filter((o) => o.status === 'NEW');
      setActiveNewOrders(newOrders);
      // Authoritatively start alert when new orders detected, stop ONLY when all are accepted
      if (newOrders.length > 0) {
        startQRAlert();
      } else {
        stopQRAlert();
      }
      syncQRAlert(newOrders.length);
    });

    return () => {
      unsub();
      stopQRAlert();
    };
  }, []);

  const handleEnableAudio = async () => {
    await unlockAudioContext();
    playOrderAlertChime();
  };

  const handleDirectAccept = async (order: QROrder, e: React.MouseEvent) => {
    e.stopPropagation();
    if (acceptingOrderId) return;

    setAcceptingOrderId(order.orderId);
    try {
      await acceptQROrder(order.orderId);
      setAcceptingOrderId(null);
    } catch (err: any) {
      console.error('Failed to accept order:', err);
      setAcceptingOrderId(null);
      alert(err.message || 'Unable to accept order.');
    }
  };

  if (activeNewOrders.length === 0) {
    return selectedOrder ? (
      <QROrderModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onSuccess={() => setSelectedOrder(null)}
      />
    ) : null;
  }

  const latestOrder = activeNewOrders[0];
  const totalItemCount = latestOrder.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      {/* High-Visibility Floating Alert Banner on POS */}
      <div className="fixed top-3 right-3 z-50 max-w-md w-full shadow-2xl animate-pulse">
        <div className="bg-slate-950 border-2 border-amber-400 rounded-3xl p-4 text-white shadow-2xl space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
              </span>
              <div className="flex items-center gap-1.5 font-black text-xs font-mono text-amber-300 uppercase tracking-wider">
                <Bell className="w-4 h-4 text-amber-400 animate-bounce" />
                <span>
                  {activeNewOrders.length === 1
                    ? 'NEW QR ORDER RECEIVED!'
                    : `${activeNewOrders.length} NEW QR ORDERS PENDING!`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  playOrderAlertChime();
                }}
                title="Test Chime Sound"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
              </button>
            </div>
          </div>

          {/* Autoplay Audio Unlock Warning if browser policy locked audio */}
          {!audioUnlocked && (
            <div className="bg-amber-500/20 border border-amber-500/50 rounded-2xl p-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-300 font-semibold text-[11px]">
                <VolumeX className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Sound alert paused by browser policy</span>
              </div>
              <button
                type="button"
                onClick={handleEnableAudio}
                className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[10px] uppercase font-mono tracking-wider transition cursor-pointer shrink-0 shadow-xs"
              >
                ENABLE ORDER ALERTS
              </button>
            </div>
          )}

          {/* Order Snapshot Card */}
          <div
            onClick={() => setSelectedOrder(latestOrder)}
            className="bg-slate-900/90 rounded-2xl p-3.5 border border-slate-800 cursor-pointer hover:border-amber-400/50 transition space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-sm text-amber-400 font-mono bg-amber-950/80 px-2.5 py-0.5 rounded-lg border border-amber-700/50">
                TABLE {latestOrder.tableId}
              </span>
              <span className="font-black text-base font-mono text-white">
                ₹{latestOrder.subtotal}
              </span>
            </div>

            <div className="text-xs text-slate-300 font-medium flex items-center justify-between">
              <span>
                Customer: <strong className="text-white">{latestOrder.customerName || 'Customer'}</strong>
              </span>
              <span className="text-slate-400 font-mono text-[11px]">
                {totalItemCount} {totalItemCount === 1 ? 'Item' : 'Items'}
              </span>
            </div>

            {latestOrder.customerPhone && (
              <div className="text-[11px] text-slate-400 font-mono">
                Phone: <span className="text-slate-200">{latestOrder.customerPhone}</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSelectedOrder(latestOrder)}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700"
            >
              <Eye className="w-3.5 h-3.5 text-slate-300" />
              <span>REVIEW ({activeNewOrders.length})</span>
            </button>

            <button
              type="button"
              onClick={(e) => handleDirectAccept(latestOrder, e)}
              disabled={acceptingOrderId === latestOrder.orderId}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-500 uppercase tracking-wider shadow-md"
            >
              {acceptingOrderId === latestOrder.orderId ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                  <span>ACCEPT</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Review Modal */}
      {selectedOrder && (
        <QROrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onSuccess={() => {
            setSelectedOrder(null);
            if (onNavigateToBilling) onNavigateToBilling();
          }}
        />
      )}
    </>
  );
};
