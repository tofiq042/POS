import React, { useState, useEffect, useRef } from 'react';
import { TableBill } from '../types/billingTypes';
import { Printer, Upload, Trash2, Image as ImageIcon, Sliders, CheckCircle } from 'lucide-react';
import {
  getStoredLogo,
  saveStoredLogo,
  removeStoredLogo,
  validateLogoFile,
} from '../utils/logoStorage';
import { printThermalInvoice } from '../utils/printUtils';
import { getPrinterConfig, savePrinterConfig } from '../services/thermalPrinterService';

interface PrintPreviewProps {
  bill: TableBill;
  currentDateStr: string;
}

export const PrintPreview: React.FC<PrintPreviewProps> = ({ bill, currentDateStr }) => {
  const [logoUrl, setLogoUrl] = useState<string | null>(getStoredLogo());
  const [printWidth, setPrintWidth] = useState<'80mm' | '58mm'>('80mm');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLogoUrl(getStoredLogo());
  }, []);

  const formatINR = (val: number) => `₹${val.toFixed(2)}`;

  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateLogoFile(file);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid logo file');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      saveStoredLogo(result);
      setLogoUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    removeStoredLogo();
    setLogoUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePrintInvoice = () => {
    printThermalInvoice(bill, currentDateStr);
  };

  const handleWidthChange = (width: '80mm' | '58mm') => {
    setPrintWidth(width);
    savePrinterConfig({ paperWidth: width });
  };

  // Shortcut key listener for F2 (Print Invoice)
  const handlePrintInvoiceRef = useRef(handlePrintInvoice);
  useEffect(() => {
    handlePrintInvoiceRef.current = handlePrintInvoice;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2' || e.key === 'f2') {
        e.preventDefault();
        e.stopPropagation();
        handlePrintInvoiceRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="bg-slate-900 text-slate-100 p-4 rounded-2xl border border-slate-800 shadow-md space-y-3">
      {/* Header & Print Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 no-print">
        <div className="flex items-center gap-2">
          <Printer className="w-4 h-4 text-amber-400" />
          <h3 className="font-extrabold text-xs text-amber-300">
            Thermal Retail Invoice ({printWidth})
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {/* Paper Width Toggle */}
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => handleWidthChange('80mm')}
              className={`px-2 py-0.5 rounded transition ${
                printWidth === '80mm' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              80mm
            </button>
            <button
              type="button"
              onClick={() => handleWidthChange('58mm')}
              className={`px-2 py-0.5 rounded transition ${
                printWidth === '58mm' ? 'bg-amber-500 text-slate-950 font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              58mm
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintInvoice}
            title="Print Retail Invoice (F2)"
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Invoice</span>
            <span className="bg-emerald-950/40 text-emerald-100 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-emerald-400/30">F2</span>
          </button>
        </div>
      </div>

      {/* Logo Upload Toolbar */}
      <div className="bg-slate-800/90 p-2.5 rounded-xl border border-slate-700/80 flex items-center justify-between gap-2 text-xs no-print">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-indigo-400" />
          <span className="font-bold text-slate-300 text-[11px]">
            {logoUrl ? 'Custom Cafe Logo Active' : 'Default Cafe Logo'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png, image/jpeg, image/webp, image/svg+xml"
            onChange={handleLogoUpload}
            className="hidden"
            id="logo-file-upload-bill"
          />
          <label
            htmlFor="logo-file-upload-bill"
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
          >
            <Upload className="w-3 h-3" />
            <span>{logoUrl ? 'Change Logo' : 'Upload Logo'}</span>
          </label>

          {logoUrl && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700 transition cursor-pointer"
              title="Remove Logo"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {uploadError && (
        <div className="text-[11px] font-bold text-rose-400 bg-rose-950/50 p-2 rounded-lg border border-rose-800 no-print">
          ⚠️ {uploadError}
        </div>
      )}

      {/* Realtime Thermal Paper Receipt Preview with Bold Typography */}
      <div
        id="receipt-print"
        className={`bg-white text-black p-4 rounded-xl shadow-inner font-mono select-none border border-slate-300 mx-auto transition-all ${
          printWidth === '80mm' ? 'max-w-[290px] text-[12px]' : 'max-w-[240px] text-[10px]'
        }`}
      >
        <div id="receipt-print-area" className="space-y-1.5 font-bold leading-tight">

          {/* Thermal Paper Receipt Preview matching uploaded image */}
          <div className="space-y-1 font-mono text-[11px] leading-snug">
            {/* Header: Logo & Store Info */}
            <div className="text-center space-y-0.5">
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt="Cafe Logo"
                  className="logo-img max-h-16 max-w-[200px] object-contain mx-auto mb-1"
                />
              )}
              <div className="text-sm font-black tracking-tight uppercase font-sans">
                BATCHELOR'S CAFE
              </div>
              <div className="text-[10px] font-bold text-slate-800 leading-tight">
                SHOP NO. 8, MILLENIUM ARCADE, OPP. SVMIT COLLEGE,<br />
                BHOLAV, BHARUCH, GUJARAT, PIN: 392001
              </div>
              <div className="text-xs font-black tracking-wider uppercase pt-1">
                Retail Invoice
              </div>
            </div>

            {/* Date, Customer & Bill Details */}
            <div className="pt-2 text-[11px] space-y-0.5 font-bold">
              <div>Date : {currentDateStr}, {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}</div>
              <div className="font-black text-xs pt-1">{bill.customerName || 'Walk-In Customer'}</div>
              <div>Bill No: #{bill.billNo}</div>
              <div>Payment Mode: {bill.payment.method || 'Cash'}</div>
              <div>DR Ref : Table {bill.tableId}</div>
            </div>

            {/* Dashed Separator */}
            <div className="border-b-2 border-dashed border-black my-1" />

            {/* Item Table Header */}
            <table className="w-full text-[11px] font-bold">
              <thead>
                <tr className="text-left font-black">
                  <th className="py-0.5 text-left">Item</th>
                  <th className="py-0.5 text-center">Qty</th>
                  <th className="py-0.5 text-right">Amt</th>
                </tr>
              </thead>
            </table>

            <div className="border-b border-dashed border-black my-0.5" />

            {/* Items Rows */}
            <table className="w-full text-[11px] font-bold">
              <tbody>
                {bill.items.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="text-center py-2 text-slate-500 italic">
                      [ No items added ]
                    </td>
                  </tr>
                ) : (
                  bill.items.map((item) => (
                    <tr key={item.id} className="font-bold">
                      <td className="py-0.5 text-left truncate max-w-[130px] font-black">{item.name}</td>
                      <td className="py-0.5 text-center font-black">{item.qty}</td>
                      <td className="py-0.5 text-right font-black">{item.total.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>

            {/* Dashed Separator */}
            <div className="border-b border-dashed border-black my-1" />

            {/* Sub Total & Discount */}
            <div className="space-y-0.5 text-[11px] font-bold">
              <div className="flex justify-between">
                <span>Sub Total</span>
                <span className="w-12 text-center">{totalQty}</span>
                <span className="font-mono">{bill.subTotal.toFixed(2)}</span>
              </div>

              {bill.discount > 0 && (
                <div className="flex justify-between text-rose-900 font-bold">
                  <span className="pl-6">(-) Discount</span>
                  <span>{bill.discount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Dashed Separator */}
            <div className="border-b-2 border-dashed border-black my-1" />

            {/* Grand Total */}
            <div className="flex justify-between text-xs font-black py-0.5">
              <span>TOTAL</span>
              <span>Rs {bill.grandTotal.toFixed(2)}</span>
            </div>

            {/* Dashed Separator */}
            <div className="border-b-2 border-dashed border-black my-1" />

            {/* Payment & Cash Details */}
            <div className="space-y-0.5 text-[11px] font-bold pt-0.5">
              <div className="flex justify-between">
                <span>{bill.payment.method === 'UPI' ? 'UPI :' : bill.payment.method === 'PART_PAYMENT' ? 'Part Payment :' : 'Cash :'}</span>
                <span>Rs {bill.grandTotal.toFixed(2)}</span>
              </div>

              {bill.payment.method === 'CASH' && bill.payment.tenderedCash > 0 && (
                <div className="flex justify-between">
                  <span>Cash tendered:</span>
                  <span>Rs {bill.payment.tenderedCash.toFixed(2)}</span>
                </div>
              )}

              {bill.payment.method === 'PART_PAYMENT' && (
                <>
                  <div className="flex justify-between">
                    <span>Cash Portion:</span>
                    <span>Rs {(bill.payment.cashAmount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>UPI Portion:</span>
                    <span>Rs {(bill.payment.upiAmount || 0).toFixed(2)}</span>
                  </div>
                </>
              )}
            </div>

            {/* Footer Right Aligned Note */}
            <div className="text-right text-[10px] font-black pt-3">
              E & O.E
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
