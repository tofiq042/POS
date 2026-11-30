import React from 'react';
import { CartItem as CartItemType } from '../types/billingTypes';
import { Trash2, Plus, Minus, MessageSquare } from 'lucide-react';

interface CartItemRowProps {
  item: CartItemType;
  index: number;
  onUpdateQty: (id: string, qty: number) => void;
  onUpdatePrice: (id: string, price: number) => void;
  onUpdateNote: (id: string, note: string) => void;
  onRemoveItem: (id: string) => void;
}

export const CartItemRow: React.FC<CartItemRowProps> = ({
  item,
  index,
  onUpdateQty,
  onUpdatePrice,
  onUpdateNote,
  onRemoveItem,
}) => {
  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        {/* Item Index & Name */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
            {index + 1}
          </span>
          <span className="font-extrabold text-slate-900 text-xs truncate">
            {item.name}
          </span>
        </div>

        {/* Delete Button */}
        <button
          type="button"
          onClick={() => onRemoveItem(item.id)}
          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
          title="Remove item"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-12 gap-2 items-center text-xs">
        {/* Quantity Controls */}
        <div className="col-span-5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, Math.max(1, item.qty - 1))}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer border border-slate-200"
          >
            <Minus className="w-3 h-3" />
          </button>
          <input
            type="number"
            min="1"
            value={item.qty}
            onChange={(e) => onUpdateQty(item.id, Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="w-10 bg-slate-50 border border-slate-300 rounded px-1 py-0.5 text-center font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={() => onUpdateQty(item.id, item.qty + 1)}
            className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center justify-center transition cursor-pointer border border-slate-200"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        {/* Editable Price Input */}
        <div className="col-span-4 flex items-center gap-1">
          <span className="text-[10px] text-slate-400 font-semibold">Price:</span>
          <div className="relative flex-1">
            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-mono">₹</span>
            <input
              type="number"
              min="0"
              value={item.price}
              onChange={(e) => onUpdatePrice(item.id, Math.max(0, parseFloat(e.target.value) || 0))}
              className="w-full bg-slate-50 border border-slate-300 rounded pl-4 pr-1 py-0.5 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Line Total */}
        <div className="col-span-3 text-right">
          <span className="font-mono font-black text-slate-900 text-xs">
            {formatINR(item.total)}
          </span>
        </div>
      </div>

      {/* Special Instruction Note for KOT */}
      <div className="flex items-center gap-1.5 text-[11px] pt-1 border-t border-slate-100">
        <MessageSquare className="w-3 h-3 text-slate-400 shrink-0" />
        <input
          type="text"
          placeholder="Special note for kitchen (e.g. Extra cheese, less spicy)..."
          value={item.note || ''}
          onChange={(e) => onUpdateNote(item.id, e.target.value)}
          className="w-full bg-slate-50/70 border-none rounded px-1.5 py-0.5 text-[11px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-1 focus:ring-indigo-300"
        />
      </div>
    </div>
  );
};
