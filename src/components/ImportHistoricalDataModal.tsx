import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { DateRecord, ExpenseItem } from '../types';
import { saveDailyRecord } from '../services/firestoreService';
import { formatINR } from '../utils/dateUtils';
import {
  Upload,
  Download,
  X,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  RefreshCw,
  Info,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';

interface ImportHistoricalDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordsMap: Record<string, DateRecord>;
  onRefreshRecords: () => void;
}

export interface ParsedImportRow {
  dateStr: string;
  openingCash: number;
  openingUpi: number;
  salesCash: number;
  salesUpi: number;
  expensesCash: number;
  expensesUpi: number;
  notes: string;
  status: 'NEW' | 'EXISTS' | 'INVALID';
  errorMessage?: string;
}

export const ImportHistoricalDataModal: React.FC<ImportHistoricalDataModalProps> = ({
  isOpen,
  onClose,
  recordsMap = {},
  onRefreshRecords,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [importSummary, setImportSummary] = useState<{
    added: number;
    overwritten: number;
    skipped: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // 1. Download Template CSV
  const handleDownloadTemplate = () => {
    const csvContent =
      'Date,Opening Cash,Opening UPI,Sales Cash,Sales UPI,Expenses Cash,Expenses UPI,Notes\n' +
      '2026-07-15,1000,2000,5000,8000,300,450,"July historical sales example"\n' +
      '2026-07-16,800,1200,4500,7500,200,350,"Regular trading day"\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'batchelors_historical_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Helper to parse dates cleanly
  const parseNormalizedDate = (raw: any): string | null => {
    if (!raw) return null;

    // Handle Excel Serial Number
    if (typeof raw === 'number') {
      const parsedDate = XLSX.SSF.parse_date_code(raw);
      if (parsedDate && parsedDate.y && parsedDate.m && parsedDate.d) {
        const y = parsedDate.y;
        const m = String(parsedDate.m).padStart(2, '0');
        const d = String(parsedDate.d).padStart(2, '0');
        return `${y}-${m}-${d}`;
      }
    }

    const str = String(raw).trim();
    if (!str) return null;

    // YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }

    // DD/MM/YYYY or DD-MM-YYYY
    const ddmmyyyy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (ddmmyyyy) {
      const day = String(ddmmyyyy[1]).padStart(2, '0');
      const month = String(ddmmyyyy[2]).padStart(2, '0');
      const year = ddmmyyyy[3];
      return `${year}-${month}-${day}`;
    }

    // MM/DD/YYYY
    const mmddyyyy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (mmddyyyy) {
      const month = String(mmddyyyy[1]).padStart(2, '0');
      const day = String(mmddyyyy[2]).padStart(2, '0');
      const year = mmddyyyy[3];
      return `${year}-${month}-${day}`;
    }

    return null;
  };

  // Safe number parser
  const parseNum = (val: any): number => {
    if (val === undefined || val === null || val === '') return 0;
    const num = Number(String(val).replace(/[^0-9.-]+/g, ''));
    return isNaN(num) || num < 0 ? 0 : num;
  };

  // 2. Parse Uploaded File
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setErrorMsg(null);
    setImportSummary(null);

    try {
      let rawRows: any[] = [];
      const fileNameLower = selectedFile.name.toLowerCase();

      if (
        fileNameLower.endsWith('.csv') ||
        selectedFile.type === 'text/csv' ||
        selectedFile.type === 'text/comma-separated-values'
      ) {
        const text = await selectedFile.text();
        const parseResult = Papa.parse(text, {
          header: true,
          skipEmptyLines: 'greedy',
          dynamicTyping: false,
          transformHeader: (h) => h.trim(),
        });

        if (parseResult.errors && parseResult.errors.length > 0) {
          console.warn('PapaParse warnings/errors in historical import:', parseResult.errors);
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
        setParsedRows([]);
        return;
      }

      const rows: ParsedImportRow[] = [];

      for (let i = 0; i < rawRows.length; i++) {
        const row = rawRows[i];
        try {
          if (!row || typeof row !== 'object') continue;

          // Find key names dynamically (case-insensitive)
          const keys = Object.keys(row);
          const getKey = (pattern: RegExp) => keys.find((k) => pattern.test(k.trim()));

          const dateVal = row[getKey(/^date/i) || 'Date'] || row['date'] || row['DATE'];
          const opCashVal = row[getKey(/opening.*cash/i) || 'Opening Cash'] || row['openingCash'];
          const opUpiVal = row[getKey(/opening.*upi/i) || 'Opening UPI'] || row['openingUpi'];
          const salesCashVal = row[getKey(/sales.*cash/i) || 'Sales Cash'] || row['salesCash'];
          const salesUpiVal = row[getKey(/sales.*upi/i) || 'Sales UPI'] || row['salesUpi'];
          const expCashVal = row[getKey(/expense.*cash/i) || 'Expenses Cash'] || row['expensesCash'];
          const expUpiVal = row[getKey(/expense.*upi/i) || 'Expenses UPI'] || row['expensesUpi'];
          const notesVal = row[getKey(/note/i) || 'Notes'] || row['notes'] || '';

          const dateStr = parseNormalizedDate(dateVal);

          if (!dateStr) {
            rows.push({
              dateStr: String(dateVal || 'Unrecognized Date'),
              openingCash: 0,
              openingUpi: 0,
              salesCash: 0,
              salesUpi: 0,
              expensesCash: 0,
              expensesUpi: 0,
              notes: String(notesVal),
              status: 'INVALID',
              errorMessage: 'Invalid or missing date format. Use YYYY-MM-DD or DD/MM/YYYY.',
            });
            continue;
          }

          const openingCash = parseNum(opCashVal);
          const openingUpi = parseNum(opUpiVal);
          const salesCash = parseNum(salesCashVal);
          const salesUpi = parseNum(salesUpiVal);
          const expensesCash = parseNum(expCashVal);
          const expensesUpi = parseNum(expUpiVal);

          const existsInFirestore = Boolean(recordsMap?.[dateStr]);

          rows.push({
            dateStr,
            openingCash,
            openingUpi,
            salesCash,
            salesUpi,
            expensesCash,
            expensesUpi,
            notes: String(notesVal || '').trim(),
            status: existsInFirestore ? 'EXISTS' : 'NEW',
          });
        } catch (rowErr) {
          console.warn(`Error parsing historical CSV row ${i + 1}:`, rowErr, row);
          rows.push({
            dateStr: `Row ${i + 1}`,
            openingCash: 0,
            openingUpi: 0,
            salesCash: 0,
            salesUpi: 0,
            expensesCash: 0,
            expensesUpi: 0,
            notes: '',
            status: 'INVALID',
            errorMessage: 'Malformed row structure or parse exception.',
          });
        }
      }

      setParsedRows(rows);
    } catch (err: any) {
      console.error('Error parsing file:', err);
      const errDetails = `Parse Error: ${err?.message || String(err)}${err?.stack ? '\nStack: ' + err.stack : ''}`;
      setErrorMsg(errDetails);
      setParsedRows([]);
    }
  };

  // 3. Confirm and Save to Firestore
  const handleExecuteImport = async () => {
    if (parsedRows.length === 0) return;

    setImporting(true);
    setErrorMsg(null);

    let added = 0;
    let overwritten = 0;
    let skipped = 0;

    try {
      for (const row of parsedRows) {
        if (row.status === 'INVALID') {
          skipped++;
          continue;
        }

        const isExisting = Boolean(recordsMap?.[row.dateStr]);

        if (isExisting && !overwriteExisting) {
          skipped++;
          continue;
        }

        // Prepare expense items
        const expensesList: ExpenseItem[] = [];
        if (row.expensesCash > 0) {
          expensesList.push({
            id: `exp_${row.dateStr}_cash_${Date.now()}`,
            name: 'Imported Cash Expenses',
            category: 'Raw Materials & Milk',
            amount: row.expensesCash,
            paymentMethod: 'CASH',
            time: '08:00 PM',
            notes: row.notes || 'Historical bulk import',
          });
        }
        if (row.expensesUpi > 0) {
          expensesList.push({
            id: `exp_${row.dateStr}_upi_${Date.now()}`,
            name: 'Imported UPI Expenses',
            category: 'Raw Materials & Milk',
            amount: row.expensesUpi,
            paymentMethod: 'UPI',
            time: '08:00 PM',
            notes: row.notes || 'Historical bulk import',
          });
        }

        const record: DateRecord = {
          date: row.dateStr,
          openingCash: row.openingCash,
          openingUpi: row.openingUpi,
          openingSaved: true,
          salesCash: row.salesCash,
          salesUpi: row.salesUpi,
          expenses: expensesList,
          isFinalSaved: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          notes: row.notes ? `Imported: ${row.notes}` : 'Bulk imported historical record',
        };

        await saveDailyRecord(record);

        if (isExisting) {
          overwritten++;
        } else {
          added++;
        }
      }

      setImportSummary({ added, overwritten, skipped });
      onRefreshRecords();
    } catch (err: any) {
      console.error('Import execution error:', err);
      setErrorMsg('Error saving records to Firestore: ' + (err.message || String(err)));
    } finally {
      setImporting(false);
    }
  };

  const validRowsCount = parsedRows.filter((r) => r.status !== 'INVALID').length;
  const newRowsCount = parsedRows.filter((r) => r.status === 'NEW').length;
  const existingRowsCount = parsedRows.filter((r) => r.status === 'EXISTS').length;
  const invalidRowsCount = parsedRows.filter((r) => r.status === 'INVALID').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                Import Historical Daily Records
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Upload past daily balances, sales & expenses from CSV or Excel directly into Firestore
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

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          
          {/* Summary Banner Post-Import */}
          {importSummary && (
            <div className="p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/50 text-emerald-200 space-y-2">
              <div className="flex items-center gap-2 text-emerald-400 font-extrabold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Historical Import Completed Successfully!</span>
              </div>
              <div className="text-xs space-y-1 text-emerald-300 font-medium">
                <p>• Added <strong className="text-white">{importSummary.added}</strong> new daily records to Firestore.</p>
                {importSummary.overwritten > 0 && (
                  <p>• Overwrote <strong className="text-white">{importSummary.overwritten}</strong> existing records.</p>
                )}
                {importSummary.skipped > 0 && (
                  <p>• Skipped <strong className="text-white">{importSummary.skipped}</strong> records (existing or invalid).</p>
                )}
              </div>
            </div>
          )}

          {/* Error Message Banner */}
          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Download Template & Choose File */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Box A: Download Template */}
            <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/70 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
                <Download className="w-4 h-4" />
                <span>Step 1: Download Standard Template</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Download our formatted CSV template with required columns: <span className="font-mono text-amber-300 text-[11px]">Date, Opening Cash, Opening UPI, Sales Cash, Sales UPI, Expenses Cash, Expenses UPI, Notes</span>.
              </p>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs border border-amber-500/30 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download CSV Template File</span>
              </button>
            </div>

            {/* Box B: Select / Drag File */}
            <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/70 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-amber-400 uppercase tracking-wider">
                <div className="flex items-center gap-2">
                  <Upload className="w-4 h-4" />
                  <span>Step 2: Upload CSV / Excel File</span>
                </div>
                {file && <span className="text-[10px] text-emerald-400 font-mono truncate max-w-[120px]">{file.name}</span>}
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
                className="w-full py-3 px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 font-extrabold text-xs border border-dashed border-amber-500/40 transition cursor-pointer flex flex-col items-center justify-center gap-1"
              >
                <Upload className="w-5 h-5 text-amber-400" />
                <span>{file ? `Change File (${file.name})` : 'Select or Drop CSV / Excel File'}</span>
                <span className="text-[10px] text-slate-400 font-normal">Supports .csv, .xlsx, .xls</span>
              </button>
            </div>

          </div>

          {/* Overwrite Setting Choice */}
          {parsedRows.length > 0 && (
            <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700 space-y-3">
              <div className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <span>Handling Existing Record Strategy</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                
                <label
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-3 ${
                    !overwriteExisting
                      ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="overwriteChoice"
                    checked={!overwriteExisting}
                    onChange={() => setOverwriteExisting(false)}
                    className="mt-0.5 text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">Skip Existing Dates (Safe)</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      If a date already exists in Firestore, keep the current Firestore record untouched.
                    </span>
                  </div>
                </label>

                <label
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-3 ${
                    overwriteExisting
                      ? 'bg-amber-500/15 border-amber-500 text-amber-200'
                      : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="overwriteChoice"
                    checked={overwriteExisting}
                    onChange={() => setOverwriteExisting(true)}
                    className="mt-0.5 text-amber-500 focus:ring-amber-500"
                  />
                  <div>
                    <span className="text-xs font-bold text-white block">Overwrite Existing Dates</span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Replace existing Firestore records for matching dates with uploaded data.
                    </span>
                  </div>
                </label>

              </div>
            </div>
          )}

          {/* Step 3: Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-3">
              
              {/* Preview Stats Bar */}
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-300 bg-slate-950 p-3 rounded-xl border border-slate-800">
                <span className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                  <span>Preview ({parsedRows.length} Total Rows Parsed)</span>
                </span>

                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-emerald-400 font-bold">{newRowsCount} New</span>
                  {existingRowsCount > 0 && (
                    <span className={overwriteExisting ? 'text-amber-400 font-bold' : 'text-slate-400 font-bold'}>
                      {existingRowsCount} Existing ({overwriteExisting ? 'Will Overwrite' : 'Will Skip'})
                    </span>
                  )}
                  {invalidRowsCount > 0 && (
                    <span className="text-rose-400 font-bold">{invalidRowsCount} Invalid</span>
                  )}
                </div>
              </div>

              {/* Table */}
              <div className="border border-slate-700/80 rounded-xl overflow-hidden bg-slate-950 max-h-60 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-800 text-slate-300 font-bold uppercase text-[10px] sticky top-0 z-10 border-b border-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3 text-right">Opening</th>
                      <th className="py-2.5 px-3 text-right">Sales</th>
                      <th className="py-2.5 px-3 text-right">Expenses</th>
                      <th className="py-2.5 px-3 text-right">Net Closing</th>
                      <th className="py-2.5 px-3">Notes</th>
                      <th className="py-2.5 px-3 text-center">Import Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {parsedRows.map((row, idx) => {
                      const totalOp = row.openingCash + row.openingUpi;
                      const totalSales = row.salesCash + row.salesUpi;
                      const totalExp = row.expensesCash + row.expensesUpi;
                      const netClosing = totalOp + totalSales - totalExp;

                      let actionBadge = null;
                      if (row.status === 'INVALID') {
                        actionBadge = (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-950 text-rose-300 border border-rose-800">
                            Invalid Date
                          </span>
                        );
                      } else if (row.status === 'EXISTS') {
                        actionBadge = overwriteExisting ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-950 text-amber-300 border border-amber-800">
                            Will Overwrite
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-400 border border-slate-700">
                            Will Skip
                          </span>
                        );
                      } else {
                        actionBadge = (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                            New Record
                          </span>
                        );
                      }

                      return (
                        <tr key={idx} className="hover:bg-slate-900/80 transition">
                          <td className="py-2 px-3 font-mono font-bold text-slate-100">
                            {row.dateStr}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-slate-300">
                            {formatINR(totalOp)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-400">
                            {formatINR(totalSales)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-rose-400">
                            {formatINR(totalExp)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-black text-amber-300">
                            {formatINR(netClosing)}
                          </td>
                          <td className="py-2 px-3 text-slate-400 text-[11px] truncate max-w-[120px]">
                            {row.notes || '-'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {actionBadge}
                          </td>
                        </tr>
                      );
                    })}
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
            Cancel
          </button>

          {parsedRows.length > 0 && (
            <button
              type="button"
              onClick={handleExecuteImport}
              disabled={importing || validRowsCount === 0}
              className="py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-2 shadow-md disabled:opacity-50"
            >
              {importing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Importing Records to Firestore...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm & Import Records to Firestore</span>
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
