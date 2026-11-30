import React, { useState } from 'react';
import { DateRecord } from '../types';
import { calculateRecordTotals } from '../utils/storage';
import { saveDailyRecord } from '../services/firestoreService';
import { formatINR, formatDisplayDate } from '../utils/dateUtils';
import { exportToExcel } from '../utils/excel';
import { ImportHistoricalDataModal } from './ImportHistoricalDataModal';
import { ImportLegacyPosSalesModal } from './ImportLegacyPosSalesModal';
import {
  Table,
  FileSpreadsheet,
  Search,
  Calendar,
  Download,
  Upload,
  ShoppingBag,
  ArrowRight,
  TrendingUp,
  ShoppingCart,
  CheckCircle2,
  Lock,
  RefreshCw
} from 'lucide-react';

interface MonthlyLedgerTabProps {
  recordsMap: Record<string, DateRecord>;
  onSelectDate: (dateStr: string) => void;
  onRefreshRecords: () => void;
}

export const MonthlyLedgerTab: React.FC<MonthlyLedgerTabProps> = ({
  recordsMap,
  onSelectDate,
  onRefreshRecords,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState('ALL');
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isLegacyPosModalOpen, setIsLegacyPosModalOpen] = useState<boolean>(false);

  const allRecords: DateRecord[] = (Object.values(recordsMap) as DateRecord[]).sort((a, b) => b.date.localeCompare(a.date));

  // Extract available months for dropdown filter (e.g. "2026-08")
  const availableMonths = Array.from(
    new Set(allRecords.map((r) => r.date.slice(0, 7)))
  ).sort().reverse();

  // Filter records
  const filteredRecords = allRecords.filter((rec) => {
    const matchesSearch = rec.date.includes(searchTerm) || (rec.notes && rec.notes.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesMonth = selectedMonthFilter === 'ALL' || rec.date.startsWith(selectedMonthFilter);
    return matchesSearch && matchesMonth;
  });

  // Calculate Ledger Grand Totals
  let ledgerSales = 0;
  let ledgerExpenses = 0;
  filteredRecords.forEach((r) => {
    const t = calculateRecordTotals(r);
    ledgerSales += t.totalSales;
    ledgerExpenses += t.totalExpenses;
  });
  const ledgerProfit = ledgerSales - ledgerExpenses;

  // Single-button Excel export handler
  const handleExportExcelAll = () => {
    exportToExcel(allRecords, 'Batchelors_Cafe_Ledger');
  };

  // Export JSON Backup
  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(recordsMap, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Batchelors_Cafe_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import JSON Backup
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (typeof parsed === 'object' && parsed !== null) {
          for (const rec of Object.values(parsed)) {
            if (rec && typeof rec === 'object' && (rec as DateRecord).date) {
              await saveDailyRecord(rec as DateRecord);
            }
          }
          onRefreshRecords();
          alert('Database restored successfully from backup JSON to Firestore!');
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Banner */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <Table className="w-6 h-6" />
          </span>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Daily Ledger & Monthly Reports</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Browse historical daily balances, sales summaries, and export records.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsLegacyPosModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-black text-xs transition shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Import Sales History (Legacy POS Export)</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import Daily Summaries (CSV/Excel)</span>
          </button>

          <button
            onClick={handleExportExcelAll}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel (.XLSX)</span>
          </button>

          <button
            onClick={handleExportJSON}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition text-xs flex items-center gap-1.5 font-semibold border border-slate-200"
            title="Download JSON Database Backup"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">Backup JSON</span>
          </button>

          <label className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer transition text-xs flex items-center gap-1.5 font-semibold border border-slate-200" title="Restore JSON Database">
            <Upload className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">Restore</span>
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>
        </div>
      </div>

      <ImportHistoricalDataModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        recordsMap={recordsMap}
        onRefreshRecords={onRefreshRecords}
      />

      <ImportLegacyPosSalesModal
        isOpen={isLegacyPosModalOpen}
        onClose={() => setIsLegacyPosModalOpen(false)}
        recordsMap={recordsMap}
        onRefreshRecords={onRefreshRecords}
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Total Sales (Filtered)</span>
          <div className="text-2xl font-black text-emerald-600 font-mono">{formatINR(ledgerSales)}</div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Total Expenses (Filtered)</span>
          <div className="text-2xl font-black text-rose-600 font-mono">{formatINR(ledgerExpenses)}</div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-indigo-200 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold block mb-1">Net Operating Profit</span>
          <div className={`text-2xl font-black font-mono ${ledgerProfit >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
            {formatINR(ledgerProfit)}
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search date (YYYY-MM-DD) or notes..."
            className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-semibold">Filter Month:</span>
          <select
            value={selectedMonthFilter}
            onChange={(e) => setSelectedMonthFilter(e.target.value)}
            className="bg-slate-50 border border-slate-300 text-slate-800 font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">All Recorded Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-slate-500 uppercase font-mono font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-3">Opening Floating</th>
                <th className="py-3 px-3">Sales</th>
                <th className="py-3 px-3">Expenses</th>
                <th className="py-3 px-3">Net Closing</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((rec) => {
                const totals = calculateRecordTotals(rec);
                return (
                  <tr key={rec.date} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 text-sm font-mono">
                      {rec.date}
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-800 font-mono">{formatINR(totals.totalOpening)}</div>
                      <div className="text-[10px] text-slate-400 font-mono">Cash: {formatINR(totals.openingCash)}</div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-bold text-emerald-600 font-mono">{formatINR(totals.totalSales)}</div>
                      <div className="text-[10px] text-slate-400 font-mono">Cash: {formatINR(totals.salesCash)}</div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-bold text-rose-600 font-mono">{formatINR(totals.totalExpenses)}</div>
                      <div className="text-[10px] text-slate-400">{rec.expenses?.length || 0} items</div>
                    </td>

                    <td className="py-3 px-3 font-extrabold text-indigo-600 text-sm font-mono">
                      {formatINR(totals.totalClosing)}
                    </td>

                    <td className="py-3 px-3">
                      {rec.isFinalSaved ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                          Closed
                        </span>
                      ) : rec.openingSaved ? (
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium border border-blue-200">
                          Opening Saved
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-medium border border-amber-200">
                          Open
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => onSelectDate(rec.date)}
                        className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition flex items-center gap-1 mx-auto shadow-xs"
                      >
                        <span>Open Date</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
