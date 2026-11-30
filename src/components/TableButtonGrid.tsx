import React from 'react';
import { TableBill } from '../types/billingTypes';
import { Users, Receipt, CheckCircle2, Clock, PlusCircle, ArrowRight, Ban, RefreshCw } from 'lucide-react';

interface TableButtonGridProps {
  tables: Record<number, TableBill>;
  activeTableId: number | null;
  onSelectTable: (tableId: number) => void;
  onClearTable: (tableId: number) => void;
}

export const TableButtonGrid: React.FC<TableButtonGridProps> = ({
  tables,
  activeTableId,
  onSelectTable,
  onClearTable,
}) => {
  const tableNumbers = [1, 2, 3, 4, 5, 6];

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      {/* Table Grid Title & Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>Café Table Floor Plan (6 Tables)</span>
          </h2>
          <p className="text-xs text-slate-500">
            Click any table button (1–6) to open or manage billing, update cart, settle payment, or print 80mm thermal receipts.
          </p>
        </div>

        {/* Legend Badges */}
        <div className="flex items-center gap-3 text-xs font-semibold">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Available (Green)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <span>Occupied / Billed (Amber)</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span>Paid / Settled (Blue)</span>
          </div>
        </div>
      </div>

      {/* 6 Large Interactive Table Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {tableNumbers.map((num) => {
          const bill = tables[num];
          const isOccupied = bill?.status === 'OCCUPIED' || (bill?.items && bill.items.length > 0 && bill?.status !== 'PAID');
          const isPaid = bill?.status === 'PAID';
          const isActive = activeTableId === num;

          const itemCount = bill?.items?.reduce((sum, item) => sum + item.qty, 0) || 0;

          return (
            <div
              key={num}
              className={`relative group rounded-2xl p-5 border-2 transition-all duration-200 flex flex-col justify-between h-52 shadow-sm hover:shadow-md cursor-pointer ${
                isActive
                  ? 'ring-4 ring-indigo-500/30 border-indigo-600 bg-indigo-50/20'
                  : isPaid
                  ? 'bg-gradient-to-br from-blue-50/80 to-indigo-50/50 border-blue-400 hover:border-blue-600'
                  : isOccupied
                  ? 'bg-gradient-to-br from-amber-50 to-orange-50/60 border-amber-400 hover:border-amber-600'
                  : 'bg-white border-slate-200 hover:border-indigo-400 hover:bg-slate-50/80'
              }`}
              onClick={() => onSelectTable(num)}
            >
              {/* Header: Table Number & Status Pill */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-xl shadow-xs transition ${
                      isPaid
                        ? 'bg-blue-600 text-white'
                        : isOccupied
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 text-slate-800 border border-slate-300'
                    }`}
                  >
                    T{num}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base leading-tight">
                      Table {num}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 block">
                      Bill #{bill?.billNo || '---'} • Token #{bill?.tokenNo || '---'}
                    </span>
                  </div>
                </div>

                {/* Status Badge */}
                {isPaid ? (
                  <span className="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-800 text-xs font-black border border-blue-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>PAID</span>
                  </span>
                ) : isOccupied ? (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-black border border-amber-300 flex items-center gap-1 animate-pulse">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    <span>BILLED</span>
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 flex items-center gap-1">
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>AVAILABLE</span>
                  </span>
                )}
              </div>

              {/* Body: Order Info or Empty State */}
              <div className="my-2">
                {isOccupied || isPaid ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Customer:</span>
                      <span className="font-bold text-slate-900 truncate max-w-[140px]">
                        {bill?.customerName || 'Walk-In Customer'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Items in Bill:</span>
                      <span className="font-bold text-slate-800 font-mono">
                        {itemCount} {itemCount === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    {bill?.payment?.isSettled && (
                      <div className="flex items-center justify-between text-[11px] text-blue-700 font-mono">
                        <span>Paid via:</span>
                        <span className="font-bold uppercase">{bill.payment.method}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 py-1 text-center font-medium border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                    Ready for new customer order
                  </div>
                )}
              </div>

              {/* Footer: Running Total & Action */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">
                    Current Total
                  </span>
                  <span
                    className={`text-lg font-black font-mono ${
                      isPaid
                        ? 'text-blue-700'
                        : isOccupied
                        ? 'text-amber-800'
                        : 'text-slate-400'
                    }`}
                  >
                    {formatINR(bill?.grandTotal || 0)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {(isOccupied || isPaid) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Reset and clear Table ${num} bill?`)) {
                          onClearTable(num);
                        }
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition cursor-pointer"
                      title="Clear Table"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-2xs ${
                      isPaid
                        ? 'bg-blue-600 hover:bg-blue-700 text-white'
                        : isOccupied
                        ? 'bg-amber-600 hover:bg-amber-700 text-white'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    <span>{isPaid ? 'View Bill' : isOccupied ? 'Open / Edit' : 'New Bill'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
