import React, { useState, useEffect, useRef } from 'react';
import { TableBill } from '../types/billingTypes';
import { ChefHat, Printer } from 'lucide-react';
import { printThermalKot } from '../utils/printUtils';
import { savePrinterConfig } from '../services/thermalPrinterService';

interface KotPreviewProps {
  bill: TableBill;
  currentDateStr: string;
}

export const KotPreview: React.FC<KotPreviewProps> = ({ bill, currentDateStr }) => {
  const [printWidth, setPrintWidth] = useState<'80mm' | '58mm'>('80mm');

  const handlePrintKot = () => {
    printThermalKot(bill, currentDateStr);
  };

  const handleWidthChange = (width: '80mm' | '58mm') => {
    setPrintWidth(width);
    savePrinterConfig({ paperWidth: width });
  };

  // Shortcut key listener for F6 (Print KOT)
  const handlePrintKotRef = useRef(handlePrintKot);
  useEffect(() => {
    handlePrintKotRef.current = handlePrintKot;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F6' || e.key === 'f6') {
        e.preventDefault();
        e.stopPropagation();
        handlePrintKotRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div className="bg-slate-900 text-slate-100 p-4 rounded-2xl border border-slate-800 shadow-md space-y-3">
      {/* Header & KOT Print Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <ChefHat className="w-4 h-4 text-amber-400" />
          <h3 className="font-extrabold text-xs text-amber-300">
            Kitchen Ticket (KOT - {printWidth})
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {/* Paper Width Toggle */}
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => handleWidthChange('80mm')}
              className={`px-2 py-0.5 rounded transition ${
                printWidth === '80mm' ? 'bg-indigo-500 text-white font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              80mm
            </button>
            <button
              type="button"
              onClick={() => handleWidthChange('58mm')}
              className={`px-2 py-0.5 rounded transition ${
                printWidth === '58mm' ? 'bg-indigo-500 text-white font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              58mm
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintKot}
            title="Print Kitchen Order Ticket (F6)"
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print KOT Ticket</span>
            <span className="bg-indigo-950/40 text-indigo-100 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-indigo-400/30">F6</span>
          </button>
        </div>
      </div>

      {/* Realtime KOT Ticket Preview with Zomato Style Layout */}
      <div
        className={`bg-white text-black p-4 rounded-xl shadow-inner font-mono select-none border border-slate-300 mx-auto transition-all ${
          printWidth === '80mm' ? 'max-w-[290px] text-[12px]' : 'max-w-[240px] text-[10px]'
        }`}
      >
        <div id="kot-print-area" className="space-y-2 leading-tight">
          {/* Centered Header */}
          <div className="text-center">
            <div className="text-lg font-black tracking-wider uppercase">KITCHEN TICKET</div>
            <div className="text-xs font-bold uppercase tracking-wide">BATCHELOR'S CAFE</div>
          </div>

          <div className="border-b-2 border-dashed border-black my-1" />

          {/* Ticket Info */}
          <div className="text-[11px] font-bold space-y-0.5">
            <div className="flex justify-between items-center text-sm font-black">
              <span>TABLE {bill.tableId}</span>
              <span>TOKEN #{bill.tokenNo}</span>
            </div>
            <div>Date : {currentDateStr}, {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}</div>
            <div>Server: {bill.cashierName || 'biller'}</div>
            <div>Customer: {bill.customerName || 'Dine-In'}</div>
          </div>

          <div className="border-b-2 border-dashed border-black my-1" />

          {/* 2-Column Items Table */}
          <table className="w-full text-[11px] my-1">
            <thead>
              <tr className="border-b border-black text-left font-black">
                <th className="py-1 text-left">ITEM NAME</th>
                <th className="py-1 text-right w-12">QTY</th>
              </tr>
            </thead>
            <tbody>
              {bill.items.length === 0 ? (
                <tr>
                  <td colSpan={2} className="text-center py-2 text-slate-500 italic">
                    [ No kitchen items added ]
                  </td>
                </tr>
              ) : (
                bill.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-200">
                    <td className="py-1 text-left font-semibold text-slate-900">
                      {item.name}
                      {item.note && (
                        <div className="text-[10px] italic text-slate-600 font-normal">
                          * Note: {item.note}
                        </div>
                      )}
                    </td>
                    <td className="py-1 text-right font-black text-xs text-black">
                      {item.qty}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="border-b-2 border-dashed border-black my-1" />

          <div className="flex justify-between items-center font-black text-xs">
            <span>TOTAL ITEMS QTY</span>
            <span>{totalQty}</span>
          </div>

          <div className="border-b-2 border-dashed border-black my-1" />

          <div className="text-center text-[11px] font-black tracking-wider pt-0.5">
            --- END OF KOT ---
          </div>
        </div>
      </div>
    </div>
  );
};
