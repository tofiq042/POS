import React, { useState, useEffect } from 'react';
import { TableBill } from '../types/billingTypes';
import { ChefHat, Save, Users, Trash2, Printer, Eye, CheckCircle2, Bell, Clock, ShoppingBag } from 'lucide-react';
import { printThermalInvoice } from '../utils/printUtils';
import { subscribeActiveQROrders } from '../services/qrOrderService';
import { QROrder } from '../types/qrOrderTypes';

interface FloorPlanGridProps {
  tables: Record<number, TableBill>;
  onSelectTable: (tableId: number) => void;
  onClearTable?: (tableId: number) => void;
  onUpdateTableBill?: (updatedBill: TableBill) => void;
}

export const FloorPlanGrid: React.FC<FloorPlanGridProps> = ({
  tables,
  onSelectTable,
  onClearTable,
  onUpdateTableBill,
}) => {
  // Fixed visual reading sequence:
  // Row 1: Table 6 | Table 3
  // Row 2: Table 5 | Table 2
  // Row 3: Table 4 | Table 1
  const FLOOR_PLAN_ORDER = [6, 3, 5, 2, 4, 1];

  const [quickPrintNotice, setQuickPrintNotice] = useState<string | null>(null);
  const [tableToClear, setTableToClear] = useState<number | null>(null);
  const [activeQROrders, setActiveQROrders] = useState<QROrder[]>([]);

  // Live ticker for table occupancy timer
  const [nowTick, setNowTick] = useState<number>(Date.now());
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const getOccupancyText = (occupiedAt?: string) => {
    if (!occupiedAt) return '';
    const startTime = new Date(occupiedAt).getTime();
    if (isNaN(startTime) || startTime <= 0) return '';
    const diffMs = Math.max(0, nowTick - startTime);
    const totalSeconds = Math.floor(diffMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    return `${pad(minutes)}:${pad(seconds)}`;
  };

  // Real-time listener for active QR orders
  useEffect(() => {
    const unsub = subscribeActiveQROrders((orders) => {
      setActiveQROrders(orders);
    });
    return () => unsub();
  }, []);

  const formatINR = (val: number) =>
    `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      {/* Legend & Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>Café Table Floor Plan</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Tap any table to start billing, view order, or manage items.
          </p>
        </div>

        {/* Legend Badges & Quick Takeaway */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => onSelectTable(0)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-black shadow-2xs transition cursor-pointer"
            title="Create or View Takeaway / Parcel Order"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Takeaway (Table 0)</span>
          </button>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-dashed border-slate-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 border border-slate-400" />
            <span>Available</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 font-black border border-amber-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 border border-amber-500" />
            <span>KOT Sent (F6)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 text-sky-950 font-black border border-sky-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-400 border border-sky-500" />
            <span>Saved (F1)</span>
          </div>
        </div>
      </div>

      {/* Quick Print Notice Banner */}
      {quickPrintNotice && (
        <div className="bg-slate-900 text-white px-4 py-2.5 rounded-xl font-mono text-xs font-bold flex items-center justify-between border border-slate-700 shadow-md animate-fadeIn">
          <span>{quickPrintNotice}</span>
          <button
            onClick={() => setQuickPrintNotice(null)}
            className="text-slate-400 hover:text-white ml-2 cursor-pointer font-sans"
          >
            ✕
          </button>
        </div>
      )}

      {/* Custom React Confirmation Modal for Clearing Table */}
      {tableToClear !== null && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-base font-black text-slate-900 font-mono">Clear Table {tableToClear}?</h3>
            <p className="text-xs text-slate-600 font-medium">
              This will remove all items and reset Table {tableToClear} to Available.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTableToClear(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClearTable && tableToClear !== null) {
                    onClearTable(tableToClear);
                  }
                  setTableToClear(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition cursor-pointer shadow-xs"
              >
                Yes, Clear Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floor Plan Grid Container with Graph-Paper Texture */}
      <div className="bg-slate-50/80 border border-slate-200/90 rounded-2xl p-4 sm:p-6 shadow-inner relative overflow-hidden bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:28px_28px]">
        <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-[480px] w-full mx-auto justify-center">
          {FLOOR_PLAN_ORDER.map((tNum) => {
            const bill = tables[tNum];
            const hasItems = Boolean(bill?.items && bill.items.length > 0);
            const isReadyToSettle = Boolean(bill?.isReadyToSettle && hasItems);
            const isSaved = Boolean(bill?.isSaved && hasItems);
            const isKotSent = Boolean(bill?.isKotSent && hasItems);
            const itemCount = bill?.items?.reduce((sum, item) => sum + item.qty, 0) || 0;
            const total = bill?.grandTotal || 0;

            const newQROrdersForTable = activeQROrders.filter(
              (q) => q.tableId === tNum && q.status === 'NEW'
            );

            // Visual Card Logic:
            // 1. Available (Default): Light dashed border, neutral fill
            // 2. Ready to Settle: Light mint green background
            // 3. KOT Sent: Light yellow background
            // 4. Saved: Light blue background
            let cardBgClass =
              'bg-[#f2f4f7] border-2 border-dashed border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-200/80';
            let badgeComponent = null;

            if (newQROrdersForTable.length > 0) {
              cardBgClass =
                'bg-amber-50 border-2 border-amber-500 text-amber-950 shadow-md ring-2 ring-amber-400/50 hover:bg-amber-100';
            } else if (isReadyToSettle) {
              cardBgClass =
                'bg-emerald-100/90 border-2 border-emerald-400 text-emerald-950 shadow-xs hover:border-emerald-500 hover:bg-emerald-200/90';
            } else if (isSaved && isKotSent) {
              cardBgClass =
                'bg-sky-100/90 border-2 border-sky-400 text-sky-950 shadow-xs hover:border-sky-500 hover:bg-sky-200/90';
            } else if (isSaved) {
              cardBgClass =
                'bg-sky-100/90 border-2 border-sky-400 text-sky-950 shadow-xs hover:border-sky-500 hover:bg-sky-200/90';
            } else if (isKotSent) {
              cardBgClass =
                'bg-amber-100/90 border-2 border-amber-300 text-amber-950 shadow-xs hover:border-amber-400 hover:bg-amber-200/90';
            }

            if (isReadyToSettle) {
              badgeComponent = (
                <span className="px-1.5 py-0.5 rounded bg-emerald-300 text-emerald-950 font-black text-[9px] flex items-center gap-1 shadow-2xs border border-emerald-400 font-mono tracking-tight">
                  <CheckCircle2 className="w-2.5 h-2.5 text-emerald-950" />
                  <span>READY TO SETTLE</span>
                </span>
              );
            } else if (isSaved && isKotSent) {
              badgeComponent = (
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-amber-950 font-black text-[9px] flex items-center gap-0.5 shadow-2xs border border-amber-500">
                    <ChefHat className="w-2.5 h-2.5 text-amber-950" />
                    <span>KOT</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-200 text-sky-900 font-black text-[9px] flex items-center gap-0.5 shadow-2xs border border-sky-300">
                    <Save className="w-2.5 h-2.5 text-sky-950" />
                    <span>SAVED</span>
                  </span>
                </div>
              );
            } else if (isSaved) {
              badgeComponent = (
                <span className="px-1.5 py-0.5 rounded bg-sky-200 text-sky-900 font-black text-[9px] flex items-center gap-1 shadow-2xs border border-sky-300">
                  <Save className="w-2.5 h-2.5 text-sky-950" />
                  <span>SAVED</span>
                </span>
              );
            } else if (isKotSent) {
              badgeComponent = (
                <span className="px-1.5 py-0.5 rounded bg-amber-300 text-amber-950 font-black text-[9px] flex items-center gap-1 shadow-2xs border border-amber-400">
                  <ChefHat className="w-2.5 h-2.5 text-amber-950" />
                  <span>KOT SENT</span>
                </span>
              );
            }

            const handleQuickPrint = async (e: React.MouseEvent) => {
              e.stopPropagation();
              if (!bill || !hasItems) return;
              setQuickPrintNotice(`⚡ Printing Bill for Table ${tNum}...`);
              const updatedBill: TableBill = {
                ...bill,
                isReadyToSettle: true,
                isSaved: true,
              };
              const res = await printThermalInvoice(updatedBill);
              setQuickPrintNotice(res.message || `Printed Bill for Table ${tNum} - READY TO SETTLE`);
              if (onUpdateTableBill) {
                onUpdateTableBill(updatedBill);
              }
              setTimeout(() => setQuickPrintNotice(null), 4000);
            };

            return (
              <div
                key={`floor-table-${tNum}`}
                onClick={() => onSelectTable(tNum)}
                className={`relative group rounded-2xl p-4 sm:p-5 transition-all duration-200 flex flex-col justify-between items-center text-center cursor-pointer select-none active:scale-98 min-h-[175px] sm:min-h-[190px] shadow-xs hover:shadow-md ${cardBgClass}`}
              >
                {/* Top Badges / Status */}
                <div className="w-full flex items-center justify-between min-h-[20px] gap-1">
                  {newQROrdersForTable.length > 0 ? (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[9px] flex items-center gap-1 shadow-2xs border border-amber-400 font-mono tracking-tight animate-pulse">
                      <Bell className="w-2.5 h-2.5 text-slate-950" />
                      <span>{newQROrdersForTable.length} NEW QR ORDER</span>
                    </span>
                  ) : badgeComponent ? (
                    badgeComponent
                  ) : (
                    <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-tight">
                      AVAILABLE
                    </span>
                  )}
                </div>

                {/* Center Table Title */}
                <div className="my-auto py-1">
                  <h3 className="text-base sm:text-lg font-black tracking-wider font-mono uppercase">
                    TABLE {tNum}
                  </h3>
                  {bill?.customerName && (
                    <p className="text-[10px] font-bold truncate max-w-[110px] opacity-90 mt-0.5">
                      {bill.customerName}
                    </p>
                  )}
                  {hasItems && bill?.occupiedAt && (
                    <div className="mt-1 flex items-center justify-center gap-1 text-[10px] font-mono font-bold text-amber-900 bg-amber-100/90 px-2 py-0.5 rounded-md border border-amber-300/80 w-fit mx-auto">
                      <Clock className="w-2.5 h-2.5 text-amber-700" />
                      <span>{getOccupancyText(bill.occupiedAt)}</span>
                    </div>
                  )}
                </div>

                {/* Bottom Section: Item Count, Running Total & Quick Action Icons */}
                <div className="w-full pt-1.5 border-t border-slate-900/15 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    {hasItems ? (
                      <>
                        <span className="font-bold opacity-90 text-[10px]">
                          {itemCount} {itemCount === 1 ? 'item' : 'items'}
                        </span>
                        <span className="font-black text-xs sm:text-sm">{formatINR(total)}</span>
                      </>
                    ) : (
                      <span className="text-[10px] font-extrabold text-slate-400 w-full text-center">
                        Tap to open
                      </span>
                    )}
                  </div>

                  {/* Quick-Action Icon Toolbar for Occupied Tables */}
                  {hasItems && (
                    <div className="flex items-center justify-center gap-1.5 pt-1 border-t border-slate-900/10">
                      {isReadyToSettle ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTable(tNum);
                          }}
                          className="flex-1 py-1 px-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[10px] transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs uppercase font-mono tracking-tight"
                          title={`Settle Bill for Table ${tNum}`}
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                          <span>SETTLE NOW</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleQuickPrint}
                          className="flex-1 py-1 px-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                          title={`Print Bill for Table ${tNum}`}
                        >
                          <Printer className="w-3 h-3 text-rose-400" />
                          <span>Print</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTable(tNum);
                        }}
                        className="p-1 rounded-md bg-white/90 hover:bg-white text-slate-800 font-bold text-[10px] transition cursor-pointer flex items-center justify-center shadow-2xs border border-slate-300"
                        title={`View Order for Table ${tNum}`}
                      >
                        <Eye className="w-3 h-3 text-slate-700" />
                      </button>

                      {onClearTable && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTableToClear(tNum);
                          }}
                          className="p-1 rounded-md bg-white/90 hover:bg-rose-50 text-slate-600 hover:text-rose-700 transition cursor-pointer flex items-center justify-center shadow-2xs border border-slate-300 hover:border-rose-300"
                          title={`Clear Table ${tNum}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
