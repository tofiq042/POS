import React, { useEffect, useState, useRef } from 'react';
import { QROrder } from '../../types/qrOrderTypes';
import { subscribeActiveQROrders, acceptQROrder } from '../../services/qrOrderService';
import { QROrderModal } from './QROrderModal';
import { Bell, ShoppingBag, CheckCircle2, Eye, Clock, Sparkles, Loader2 } from 'lucide-react';

interface QROrderPanelProps {
  onOrderAccepted?: () => void;
}

export const QROrderPanel: React.FC<QROrderPanelProps> = ({ onOrderAccepted }) => {
  const [activeOrders, setActiveOrders] = useState<QROrder[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<QROrder | null>(null);
  const [acceptingOrderId, setAcceptingOrderId] = useState<string | null>(null);

  // Sound notification tracker
  const acknowledgedOrderIdsRef = useRef<Set<string>>(new Set());

  // Subscribe to real-time QR orders
  useEffect(() => {
    const unsub = subscribeActiveQROrders((orders) => {
      setActiveOrders(orders);

      // Check for unacknowledged NEW orders to play audio chime
      const newOrders = orders.filter((o) => o.status === 'NEW');
      let isNewUnacknowledged = false;

      for (const ord of newOrders) {
        if (!acknowledgedOrderIdsRef.current.has(ord.orderId)) {
          isNewUnacknowledged = true;
          acknowledgedOrderIdsRef.current.add(ord.orderId);
        }
      }

      if (isNewUnacknowledged) {
        playNotificationSound();
      }
    });

    return () => unsub();
  }, []);

  // Helper to trigger gentle web audio chime notification
  const playNotificationSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15); // A5

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {
      // Audio autoplay may be muted by browser policy until user interacts
    }
  };

  const newOrdersList = activeOrders.filter((o) => o.status === 'NEW');

  // Direct Accept Handler from Panel Card
  const handleDirectAccept = async (order: QROrder, e: React.MouseEvent) => {
    e.stopPropagation();
    if (acceptingOrderId) return;

    setAcceptingOrderId(order.orderId);
    try {
      await acceptQROrder(order.orderId);
      setAcceptingOrderId(null);
      if (onOrderAccepted) onOrderAccepted();
    } catch (err: any) {
      console.error('Error in direct accept:', err);
      setAcceptingOrderId(null);
      alert(err.message || 'Unable to accept order.');
    }
  };

  // Helper to format time ago
  const formatTimeAgo = (timeStr: string) => {
    if (!timeStr) return 'Just now';
    try {
      const createdTime = new Date(timeStr).getTime();
      if (isNaN(createdTime)) return 'Just now';
      const diffSecs = Math.floor((Date.now() - createdTime) / 1000);
      if (diffSecs < 60) return `${diffSecs}s ago`;
      const diffMins = Math.floor(diffSecs / 60);
      return `${diffMins}m ago`;
    } catch {
      return 'Just now';
    }
  };

  if (newOrdersList.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 text-slate-400 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-slate-500" />
          <span className="font-semibold text-slate-300">QR Customer Orders</span>
        </div>
        <span className="text-[11px] font-mono text-slate-500 bg-slate-800 px-2.5 py-1 rounded-lg">
          0 Pending Orders
        </span>
      </div>
    );
  }

  return (
    <>
      <div className="bg-amber-950/40 border-2 border-amber-500/50 rounded-2xl p-3 text-amber-100 space-y-2.5 shadow-lg animate-pulse-subtle">
        {/* Panel Header */}
        <div className="flex items-center justify-between border-b border-amber-500/30 pb-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
            </span>
            <h3 className="font-black text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5 font-mono">
              <Bell className="w-4 h-4 text-amber-400 animate-bounce" />
              <span>NEW QR ORDERS</span>
            </h3>
          </div>

          <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black font-mono text-xs">
            {newOrdersList.length} NEW
          </span>
        </div>

        {/* List of New QR Orders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {newOrdersList.map((order) => {
            const isAccepting = acceptingOrderId === order.orderId;

            return (
              <div
                key={order.orderId}
                onClick={() => setSelectedOrder(order)}
                className="bg-slate-900 border border-amber-500/40 rounded-xl p-2.5 space-y-2 cursor-pointer hover:border-amber-400 transition shadow-sm group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-amber-300 font-mono bg-amber-500/20 border border-amber-500/30 px-2 py-0.5 rounded-md">
                    TABLE {order.tableId}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-400" />
                    {formatTimeAgo(order.createdAt)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} Items
                  </span>
                  <span className="font-black font-mono text-white text-sm">
                    ₹{order.subtotal}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedOrder(order);
                    }}
                    className="flex-1 py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition flex items-center justify-center gap-1 border border-slate-700"
                  >
                    <Eye className="w-3 h-3 text-slate-400" />
                    <span>VIEW</span>
                  </button>

                  <button
                    onClick={(e) => handleDirectAccept(order, e)}
                    disabled={isAccepting}
                    className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black transition flex items-center justify-center gap-1 border border-emerald-500 uppercase shadow-xs"
                  >
                    {isAccepting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-200" />
                        <span>ACCEPT</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Detail Review Modal */}
      {selectedOrder && (
        <QROrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onSuccess={() => {
            if (onOrderAccepted) onOrderAccepted();
          }}
        />
      )}
    </>
  );
};
