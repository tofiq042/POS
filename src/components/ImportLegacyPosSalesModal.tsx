import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { DateRecord } from '../types';
import { saveDailyRecord } from '../services/firestoreService';
import { formatINR } from '../utils/dateUtils';
import {
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
  Info,
  Calendar,
  Layers,
  HelpCircle,
  Clock,
  ShieldCheck,
  ShoppingBag,
  ArrowRight
} from 'lucide-react';

interface ImportLegacyPosSalesModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordsMap: Record<string, DateRecord>;
  onRefreshRecords: () => void;
}

export interface DaySalesAggregation {
  dateStr: string;
  orderCount: number;
  cashTotal: number;
  upiTotal: number;
  zomatoTotal: number;
  partPaymentTotal: number;
  onlineTotal: number;
  grandTotal: number;
  partPaymentInvoices: Array<{ invoiceNo: string; amount: number }>;
  onlineInvoices: Array<{ invoiceNo: string; amount: number }>;
  existsInFirestore: boolean;
}

export const ImportLegacyPosSalesModal: React.FC<ImportLegacyPosSalesModalProps> = ({
  isOpen,
  onClose,
  recordsMap = {},
  onRefreshRecords,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [aggregatedDays, setAggregatedDays] = useState<DaySalesAggregation[]>([]);
  const [excludedOrdersCount, setExcludedOrdersCount] = useState<number>(0);
  const [totalSuccessOrdersCount, setTotalSuccessOrdersCount] = useState<number>(0);
  
  // Strategy for Part Payment & Online non-Zomato
  const [flaggedStrategy, setFlaggedStrategy] = useState<'REVIEW_LOG' | 'ADD_TO_UPI' | 'PART_CASH_ONLINE_UPI'>('REVIEW_LOG');

  const [importing, setImporting] = useState<boolean>(false);
  const [importCompleted, setImportCompleted] = useState<boolean>(false);
  const [importSummary, setImportSummary] = useState<{
    datesUpdated: number;
    totalAmountImported: number;
    partPaymentTotalOverall: number;
    onlineTotalOverall: number;
    reviewList: Array<{
      dateStr: string;
      partPaymentAmount: number;
      onlineAmount: number;
      invoiceCount: number;
    }>;
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Helper to extract cell values case-insensitively & BOM-safe
  const getCol = (row: Record<string, any>, colName: string): any => {
    if (!row || typeof row !== 'object') return undefined;
    if (row[colName] !== undefined) return row[colName];
    const target = colName.replace(/^\ufeff/, '').trim().toLowerCase();
    const keys = Object.keys(row);
    const matched = keys.find((k) => k.replace(/^\ufeff/, '').trim().toLowerCase() === target);
    return matched ? row[matched] : undefined;
  };

  // Safe number parser
  const parseNum = (val: any): number => {
    if (val === undefined || val === null || val === '') return 0;
    if (typeof val === 'number') return val;
    const num = Number(String(val).replace(/[^0-9.-]+/g, ''));
    return isNaN(num) ? 0 : num;
  };

  // Parse YYYY-MM-DD from timestamp string or Excel date
  const parseDateStr = (rawDate: any): string | null => {
    if (!rawDate) return null;
    const str = String(rawDate).replace(/^\ufeff/, '').trim();
    if (!str) return null;

    // Excel Serial Number
    if (typeof rawDate === 'number') {
      const parsedDate = XLSX.SSF.parse_date_code(rawDate);
      if (parsedDate && parsedDate.y && parsedDate.m && parsedDate.d) {
        const y = parsedDate.y;
        const m = String(parsedDate.m).padStart(2, '0');
        const d = String(parsedDate.d).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }

    // YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (ymdMatch) {
      const y = ymdMatch[1];
      const m = String(ymdMatch[2]).padStart(2, '0');
      const d = String(ymdMatch[3]).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // DD/MM/YYYY or DD-MM-YYYY
    const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      const d = String(dmyMatch[1]).padStart(2, '0');
      const m = String(dmyMatch[2]).padStart(2, '0');
      const y = dmyMatch[3];
      return `${y}-${m}-${d}`;
    }

    // Generic Date fallback
    const parsedGeneric = new Date(str);
    if (!isNaN(parsedGeneric.getTime())) {
      const y = parsedGeneric.getFullYear();
      const m = String(parsedGeneric.getMonth() + 1).padStart(2, '0');
      const d = String(parsedGeneric.getDate()).padStart(2, '0');
      if (y > 2000 && y < 2100) {
        return `${y}-${m}-${d}`;
      }
    }

    return null;
  };

  // Parse CSV/Excel using RFC 4180-compliant PapaParse for CSV
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setErrorMsg(null);
    setImportCompleted(false);
    setImportSummary(null);

    try {
      let rawRows: any[] = [];
      const fileNameLower = selectedFile.name.toLowerCase();

      const isCsv =
        fileNameLower.endsWith('.csv') ||
        selectedFile.type.includes('csv') ||
        selectedFile.type.includes('text');

      if (isCsv) {
        const text = await selectedFile.text();
        const parseResult = Papa.parse(text, {
          header: true,
          skipEmptyLines: 'greedy',
          dynamicTyping: false,
          transformHeader: (h) => h.replace(/^\ufeff/, '').trim(),
        });

        if (parseResult.errors && parseResult.errors.length > 0) {
          console.warn('PapaParse warnings/errors during CSV parse:', parseResult.errors);
        }

        rawRows = (parseResult.data || []) as any[];
      } else {
        const data = await selectedFile.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
      }

      if (!rawRows || rawRows.length === 0) {
        setErrorMsg('Uploaded file appears to be empty.');
        setAggregatedDays([]);
        return;
      }

      const dayMap: Record<string, DaySalesAggregation> = {};
      let excludedCount = 0;
      let successCount = 0;
      let rowErrorsCount = 0;

      for (let i = 0; i < rawRows.length; i++) {
        const row = rawRows[i];
        try {
          if (!row || typeof row !== 'object') {
            excludedCount++;
            continue;
          }

          const status = String(getCol(row, 'status') || '').trim();

          // 1. Filter: Include ONLY status = "Success"
          if (status.toLowerCase() !== 'success') {
            excludedCount++;
            continue;
          }

          const rawDate = getCol(row, 'date');
          const dateStr = parseDateStr(rawDate);
          if (!dateStr) {
            excludedCount++;
            continue;
          }

          successCount++;

          const paymentType = String(getCol(row, 'payment_type') || '').trim();
          const subOrderType = String(getCol(row, 'sub_order_type') || '').trim();
          const invoiceNo = String(getCol(row, 'invoice_no') || '').trim();
          const total = parseNum(getCol(row, 'total'));

          if (!dayMap[dateStr]) {
            dayMap[dateStr] = {
              dateStr,
              orderCount: 0,
              cashTotal: 0,
              upiTotal: 0,
              zomatoTotal: 0,
              partPaymentTotal: 0,
              onlineTotal: 0,
              grandTotal: 0,
              partPaymentInvoices: [],
              onlineInvoices: [],
              existsInFirestore: Boolean(recordsMap?.[dateStr]),
            };
          }

          const day = dayMap[dateStr];
          day.orderCount++;
          day.grandTotal += total;

          const isZomato = subOrderType.toLowerCase() === 'zomato';
          const payLower = paymentType.toLowerCase();

          // 2. Bucketing Rules
          if (isZomato) {
            // Rule: When sub_order_type equals "Zomato", treat as Zomato regardless of payment_type
            day.zomatoTotal += total;
          } else if (payLower === 'cash') {
            day.cashTotal += total;
          } else if (payLower.includes('other [upi]') || payLower === 'upi' || payLower === 'other upi') {
            day.upiTotal += total;
          } else if (payLower.includes('part payment') || payLower === 'part_payment' || payLower === 'partpay') {
            day.partPaymentTotal += total;
            day.partPaymentInvoices.push({ invoiceNo, amount: total });
          } else if (payLower === 'online') {
            day.onlineTotal += total;
            day.onlineInvoices.push({ invoiceNo, amount: total });
          } else {
            // Default fallback for other non-cash
            day.upiTotal += total;
          }
        } catch (rowErr) {
          console.warn(`Row ${i + 1} parse exception:`, rowErr, row);
          rowErrorsCount++;
          excludedCount++;
        }
      }

      const sortedDays = Object.values(dayMap).sort((a, b) => b.dateStr.localeCompare(a.dateStr));

      setAggregatedDays(sortedDays);
      setExcludedOrdersCount(excludedCount);
      setTotalSuccessOrdersCount(successCount);

      if (sortedDays.length === 0) {
        setErrorMsg(`No valid "Success" order records found in the uploaded file (Processed ${rawRows.length} rows, skipped ${excludedCount}${rowErrorsCount > 0 ? `, ${rowErrorsCount} errors` : ''}). Please check column headers ('status', 'date', 'total', etc.).`);
      }
    } catch (err: any) {
      console.error('Legacy POS export parsing error:', err);
      const errDetails = `Parse Error: ${err?.message || String(err)}${err?.stack ? '\nStack: ' + err.stack : ''}`;
      setErrorMsg(errDetails);
      setAggregatedDays([]);
    }
  };

  // Execute Firestore Write
  const handleExecuteImport = async () => {
    if (aggregatedDays.length === 0) return;

    setImporting(true);
    setErrorMsg(null);

    let datesUpdated = 0;
    let totalAmountImported = 0;
    let partPaymentTotalOverall = 0;
    let onlineTotalOverall = 0;

    const reviewList: Array<{
      dateStr: string;
      partPaymentAmount: number;
      onlineAmount: number;
      invoiceCount: number;
    }> = [];

    try {
      for (const day of aggregatedDays) {
        const existingRecord = recordsMap?.[day.dateStr];

        let finalSalesCash = day.cashTotal;
        let finalSalesUpi = day.upiTotal + day.zomatoTotal; // Zomato + direct UPI

        // Handle flagged Part Payment / Online amounts according to selected strategy
        if (flaggedStrategy === 'ADD_TO_UPI') {
          finalSalesUpi += day.partPaymentTotal + day.onlineTotal;
        } else if (flaggedStrategy === 'PART_CASH_ONLINE_UPI') {
          finalSalesCash += day.partPaymentTotal;
          finalSalesUpi += day.onlineTotal;
        }

        // Record for manual review summary if needed
        if (day.partPaymentTotal > 0 || day.onlineTotal > 0) {
          partPaymentTotalOverall += day.partPaymentTotal;
          onlineTotalOverall += day.onlineTotal;
          reviewList.push({
            dateStr: day.dateStr,
            partPaymentAmount: day.partPaymentTotal,
            onlineAmount: day.onlineTotal,
            invoiceCount: day.partPaymentInvoices.length + day.onlineInvoices.length,
          });
        }

        let recordToSave: DateRecord;

        if (existingRecord) {
          // Rule: Do NOT create or modify Opening Balance or Expenses fields.
          // Only write/update Sales Cash and Sales UPI (and salesZomato)
          recordToSave = {
            ...existingRecord,
            salesCash: finalSalesCash,
            salesUpi: finalSalesUpi,
            salesZomato: day.zomatoTotal,
            updatedAt: new Date().toISOString(),
            notes: existingRecord.notes
              ? `${existingRecord.notes} | Legacy POS Sales: Cash ₹${day.cashTotal}, UPI ₹${day.upiTotal}, Zomato ₹${day.zomatoTotal}`
              : `Legacy POS Sales: Cash ₹${day.cashTotal}, UPI ₹${day.upiTotal}, Zomato ₹${day.zomatoTotal}`,
          };
        } else {
          // Create new record leaving opening balance = 0 and expenses = []
          recordToSave = {
            date: day.dateStr,
            openingCash: 0,
            openingUpi: 0,
            openingSaved: false,
            salesCash: finalSalesCash,
            salesUpi: finalSalesUpi,
            salesZomato: day.zomatoTotal,
            expenses: [],
            isFinalSaved: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            notes: `Legacy POS Sales: Cash ₹${day.cashTotal}, UPI ₹${day.upiTotal}, Zomato ₹${day.zomatoTotal}`,
          };
        }

        await saveDailyRecord(recordToSave);
        datesUpdated++;
        totalAmountImported += day.grandTotal;
      }

      setImportSummary({
        datesUpdated,
        totalAmountImported,
        partPaymentTotalOverall,
        onlineTotalOverall,
        reviewList,
      });

      setImportCompleted(true);
      onRefreshRecords();
    } catch (err: any) {
      console.error('Legacy POS Firestore import error:', err);
      setErrorMsg('Error saving sales history to Firestore: ' + (err.message || String(err)));
    } finally {
      setImporting(false);
    }
  };

  const totalSalesOverall = aggregatedDays.reduce((acc, d) => acc + d.grandTotal, 0);
  const totalPartPaymentOverall = aggregatedDays.reduce((acc, d) => acc + d.partPaymentTotal, 0);
  const totalOnlineOverall = aggregatedDays.reduce((acc, d) => acc + d.onlineTotal, 0);
  const totalFlaggedOverall = totalPartPaymentOverall + totalOnlineOverall;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                Import Sales History (Legacy POS Export)
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Upload raw order-level CSV exports from previous POS (1 row per order) & aggregate daily sales
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          
          {/* Post-Import Success Summary & Review List */}
          {importCompleted && importSummary && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-5 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400 font-black text-base">
                    <CheckCircle2 className="w-6 h-6 shrink-0" />
                    <span>Sales History Successfully Imported to Firestore!</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-xs font-bold border border-emerald-500/30">
                    {importSummary.datesUpdated} Days Updated
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="bg-slate-900/80 p-3 rounded-xl border border-emerald-500/30">
                    <span className="text-slate-400 block text-[11px]">Total Days Updated</span>
                    <strong className="text-lg font-mono font-bold text-white">{importSummary.datesUpdated} Days</strong>
                  </div>

                  <div className="bg-slate-900/80 p-3 rounded-xl border border-emerald-500/30">
                    <span className="text-slate-400 block text-[11px]">Total Revenue Imported</span>
                    <strong className="text-lg font-mono font-bold text-emerald-400">{formatINR(importSummary.totalAmountImported)}</strong>
                  </div>

                  <div className="bg-slate-900/80 p-3 rounded-xl border border-emerald-500/30">
                    <span className="text-slate-400 block text-[11px]">Flagged Amounts Pending Review</span>
                    <strong className={`text-lg font-mono font-bold ${importSummary.partPaymentTotalOverall + importSummary.onlineTotalOverall > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                      {formatINR(importSummary.partPaymentTotalOverall + importSummary.onlineTotalOverall)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Requirement 6: Manual Review Needed List */}
              {importSummary.reviewList.length > 0 && (
                <div className="p-5 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-amber-200 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 font-extrabold text-sm">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>Manual Review List ({importSummary.reviewList.length} Dates contain Part Payment or Online non-Zomato amounts)</span>
                  </div>
                  <p className="text-xs text-amber-200/80 leading-relaxed">
                    The following dates contained "Part Payment" or ambiguous "Online" orders in the raw POS export. Please review these amounts to manually assign them to Cash or UPI if desired:
                  </p>

                  <div className="border border-amber-500/30 rounded-xl overflow-hidden bg-slate-950">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-amber-900/40 text-amber-300 font-bold uppercase text-[10px] border-b border-amber-500/30">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3 text-right">Part Payment Amount</th>
                          <th className="py-2.5 px-3 text-right">Online (Non-Zomato) Amount</th>
                          <th className="py-2.5 px-3 text-right">Total Flagged Amount</th>
                          <th className="py-2.5 px-3 text-center">Action Needed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-slate-200">
                        {importSummary.reviewList.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-900/60 transition">
                            <td className="py-2 px-3 font-mono font-bold text-white">{item.dateStr}</td>
                            <td className="py-2 px-3 text-right font-mono text-amber-400 font-bold">
                              {item.partPaymentAmount > 0 ? formatINR(item.partPaymentAmount) : '-'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-sky-400 font-bold">
                              {item.onlineAmount > 0 ? formatINR(item.onlineAmount) : '-'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-black text-amber-300">
                              {formatINR(item.partPaymentAmount + item.onlineAmount)}
                            </td>
                            <td className="py-2 px-3 text-center text-[11px] text-slate-400">
                              Adjust via Daily Cash/UPI Ledger
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* File Selector */}
          {!importCompleted && (
            <div className="bg-slate-800/60 p-5 rounded-2xl border border-slate-700/70 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-400 uppercase tracking-wider">
                  <Upload className="w-4 h-4" />
                  <span>Select Raw Order-Level POS Export File (.CSV / .XLSX)</span>
                </div>
                {file && <span className="text-xs text-emerald-400 font-mono font-bold">{file.name}</span>}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".csv, .xlsx, .xls"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-4 px-4 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-extrabold text-xs border border-dashed border-sky-500/40 transition cursor-pointer flex flex-col items-center justify-center gap-1.5"
              >
                <Upload className="w-6 h-6 text-sky-400" />
                <span>{file ? `Change File (${file.name})` : 'Click to Upload Legacy Order Export CSV'}</span>
                <span className="text-[11px] text-slate-400 font-normal">
                  Required columns: <span className="font-mono text-sky-300">date, payment_type, status, sub_order_type, total...</span>
                </span>
              </button>

              {/* Filtering Notice */}
              <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <Info className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  Only orders with <strong className="text-white">status = "Success"</strong> will be imported. Cancelled or failed orders are automatically excluded.
                </span>
              </div>
            </div>
          )}

          {/* Aggregated Days Preview Table */}
          {aggregatedDays.length > 0 && !importCompleted && (
            <div className="space-y-4">
              
              {/* KPI Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Days Found</span>
                  <strong className="text-lg font-mono font-black text-white">{aggregatedDays.length} Days</strong>
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Success Orders</span>
                  <strong className="text-lg font-mono font-black text-emerald-400">{totalSuccessOrdersCount} Orders</strong>
                  {excludedOrdersCount > 0 && (
                    <span className="text-[10px] text-slate-500 block">({excludedOrdersCount} non-success skipped)</span>
                  )}
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Sales</span>
                  <strong className="text-lg font-mono font-black text-amber-300">{formatINR(totalSalesOverall)}</strong>
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Flagged for Review</span>
                  <strong className={`text-lg font-mono font-black ${totalFlaggedOverall > 0 ? 'text-amber-400' : 'text-slate-400'}`}>
                    {formatINR(totalFlaggedOverall)}
                  </strong>
                </div>
              </div>

              {/* Strategy Selector for Flagged Amounts */}
              {totalFlaggedOverall > 0 && (
                <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-2">
                  <label className="text-xs font-bold text-amber-300 uppercase tracking-wider block flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    <span>Handling Part Payment & Online (Non-Zomato) Amounts</span>
                  </label>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${flaggedStrategy === 'REVIEW_LOG' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                      <input
                        type="radio"
                        name="strategyChoice"
                        checked={flaggedStrategy === 'REVIEW_LOG'}
                        onChange={() => setFlaggedStrategy('REVIEW_LOG')}
                        className="mr-2"
                      />
                      <span className="font-bold text-white block">Keep Flagged for Review</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Keep in review summary log</span>
                    </label>

                    <label className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${flaggedStrategy === 'ADD_TO_UPI' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                      <input
                        type="radio"
                        name="strategyChoice"
                        checked={flaggedStrategy === 'ADD_TO_UPI'}
                        onChange={() => setFlaggedStrategy('ADD_TO_UPI')}
                        className="mr-2"
                      />
                      <span className="font-bold text-white block">Add All Flagged to UPI</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Combine into Sales UPI</span>
                    </label>

                    <label className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${flaggedStrategy === 'PART_CASH_ONLINE_UPI' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-400'}`}>
                      <input
                        type="radio"
                        name="strategyChoice"
                        checked={flaggedStrategy === 'PART_CASH_ONLINE_UPI'}
                        onChange={() => setFlaggedStrategy('PART_CASH_ONLINE_UPI')}
                        className="mr-2"
                      />
                      <span className="font-bold text-white block">Part-Cash / Online-UPI</span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">Part Pay to Cash, Online to UPI</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Per-Date Breakdown Table */}
              <div className="border border-slate-700/80 rounded-xl overflow-hidden bg-slate-950 max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800 text-slate-300 font-bold uppercase text-[10px] sticky top-0 z-10 border-b border-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-center">Orders</th>
                      <th className="py-2.5 px-3 text-right">Cash</th>
                      <th className="py-2.5 px-3 text-right">UPI</th>
                      <th className="py-2.5 px-3 text-right">Zomato</th>
                      <th className="py-2.5 px-3 text-right">Part Pay (⚠️)</th>
                      <th className="py-2.5 px-3 text-right">Online (⚠️)</th>
                      <th className="py-2.5 px-3 text-right">Daily Total</th>
                      <th className="py-2.5 px-3 text-center">Target Record</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {aggregatedDays.map((day, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/80 transition">
                        <td className="py-2 px-3 font-mono font-bold text-white">
                          {day.dateStr}
                        </td>
                        <td className="py-2 px-3 text-center font-mono text-slate-300">
                          {day.orderCount}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-400">
                          {formatINR(day.cashTotal)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-sky-400">
                          {formatINR(day.upiTotal)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-rose-400">
                          {formatINR(day.zomatoTotal)}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono font-bold ${day.partPaymentTotal > 0 ? 'text-amber-400' : 'text-slate-600'}`}>
                          {day.partPaymentTotal > 0 ? formatINR(day.partPaymentTotal) : '-'}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono font-bold ${day.onlineTotal > 0 ? 'text-indigo-300' : 'text-slate-600'}`}>
                          {day.onlineTotal > 0 ? formatINR(day.onlineTotal) : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-amber-300">
                          {formatINR(day.grandTotal)}
                        </td>
                        <td className="py-2 px-3 text-center">
                          {day.existsInFirestore ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                              Updates Sales Only
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                              Creates Sales
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
          >
            {importCompleted ? 'Close Window' : 'Cancel'}
          </button>

          {aggregatedDays.length > 0 && !importCompleted && (
            <button
              type="button"
              onClick={handleExecuteImport}
              disabled={importing}
              className="py-2.5 px-6 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-2 shadow-md disabled:opacity-50"
            >
              {importing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Updating Daily Sales Records in Firestore...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm & Write Sales to Firestore ({aggregatedDays.length} Days)</span>
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
