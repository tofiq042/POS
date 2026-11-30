import React, { useState } from 'react';
import { DateRecord, ExpenseItem, ExpenseCategory, PaymentMethod } from '../types';
import { formatINR, getCurrentTimeString, formatDisplayDate, getTodayString } from '../utils/dateUtils';
import { calculateRecordTotals } from '../utils/storage';
import { exportExpenseHistoryToExcel } from '../utils/excel';
import {
  ShoppingCart,
  Plus,
  Trash2,
  Edit2,
  Tag,
  CreditCard,
  Banknote,
  Search,
  Filter,
  Receipt,
  History,
  Calendar,
  FileSpreadsheet,
  X,
  Layers
} from 'lucide-react';

interface ExpensesTabProps {
  record: DateRecord;
  recordsMap?: Record<string, DateRecord>;
  onAddExpense: (expense: Omit<ExpenseItem, 'id' | 'time'>) => void;
  onDeleteExpense: (expenseId: string) => void;
  onUpdateExpense: (expense: ExpenseItem) => void;
  onDeleteExpenseForDate?: (dateStr: string, expenseId: string) => void;
  onUpdateExpenseForDate?: (dateStr: string, expense: ExpenseItem) => void;
}

const CATEGORIES: ExpenseCategory[] = [
  'Raw Materials & Milk',
  'Bakery & Snacks',
  'Utilities & Gas',
  'Staff & Wages',
  'Maintenance & Cleaning',
  'Packaging Supplies',
  'Miscellaneous',
];

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  record,
  recordsMap,
  onAddExpense,
  onDeleteExpense,
  onUpdateExpense,
  onDeleteExpenseForDate,
  onUpdateExpenseForDate,
}) => {
  // Navigation Sub-tab
  const [activeSubTab, setActiveSubTab] = useState<'DAILY' | 'HISTORY'>('DAILY');

  // Daily Form State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExpenseCategory | string>('Raw Materials & Milk');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');

  // Editing state for daily view
  const [editingItem, setEditingItem] = useState<ExpenseItem | null>(null);

  // Editing state for history view
  const [editingHistoryDate, setEditingHistoryDate] = useState<string | null>(null);
  const [editingHistoryItem, setEditingHistoryItem] = useState<ExpenseItem | null>(null);

  // Search & Filter state for Daily View
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');

  // Search & Filter state for History View
  const [historyPreset, setHistoryPreset] = useState<'ALL' | 'WEEK' | 'MONTH' | 'CUSTOM'>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [historyCategoryFilter, setHistoryCategoryFilter] = useState<string>('ALL');
  const [historyMethodFilter, setHistoryMethodFilter] = useState<string>('ALL');
  const [historySearchTerm, setHistorySearchTerm] = useState<string>('');

  const totals = calculateRecordTotals(record);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!name.trim() || isNaN(numAmount) || numAmount <= 0) {
      alert('Please enter a valid expense name and positive amount.');
      return;
    }

    if (editingItem) {
      onUpdateExpense({
        ...editingItem,
        name: name.trim(),
        category,
        amount: numAmount,
        paymentMethod,
        notes: notes.trim(),
      });
      setEditingItem(null);
    } else {
      onAddExpense({
        name: name.trim(),
        category,
        amount: numAmount,
        paymentMethod,
        notes: notes.trim(),
      });
    }

    // Reset Form
    setName('');
    setAmount('');
    setNotes('');
    setPaymentMethod('CASH');
  };

  const startEdit = (item: ExpenseItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setAmount(item.amount.toString());
    setPaymentMethod(item.paymentMethod);
    setNotes(item.notes || '');
  };

  const cancelEdit = () => {
    setEditingItem(null);
    setName('');
    setAmount('');
    setNotes('');
  };

  // Filtered expense list for Daily View
  const filteredDailyExpenses = (record.expenses || []).filter((exp) => {
    const matchesSearch =
      exp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exp.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (exp.notes && exp.notes.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = categoryFilter === 'ALL' || exp.category === categoryFilter;
    const matchesMethod = methodFilter === 'ALL' || exp.paymentMethod === methodFilter;

    return matchesSearch && matchesCategory && matchesMethod;
  });

  // History Data Processing
  const allExpensesWithDate: { date: string; exp: ExpenseItem }[] = [];
  if (recordsMap && Object.keys(recordsMap).length > 0) {
    (Object.entries(recordsMap) as [string, DateRecord][]).forEach(([dateStr, dateRec]) => {
      if (dateRec && dateRec.expenses && dateRec.expenses.length > 0) {
        dateRec.expenses.forEach((exp) => {
          allExpensesWithDate.push({ date: dateStr, exp });
        });
      }
    });
  } else if (record.expenses) {
    record.expenses.forEach((exp) => {
      allExpensesWithDate.push({ date: record.date, exp });
    });
  }

  // Filter History Items
  const filteredHistory = allExpensesWithDate.filter(({ date, exp }) => {
    if (historySearchTerm) {
      const term = historySearchTerm.toLowerCase();
      const matchName = exp.name.toLowerCase().includes(term);
      const matchCat = exp.category.toLowerCase().includes(term);
      const matchNotes = exp.notes ? exp.notes.toLowerCase().includes(term) : false;
      if (!matchName && !matchCat && !matchNotes) return false;
    }

    if (historyCategoryFilter !== 'ALL' && exp.category !== historyCategoryFilter) {
      return false;
    }

    if (historyMethodFilter !== 'ALL' && exp.paymentMethod !== historyMethodFilter) {
      return false;
    }

    const today = getTodayString();
    if (historyPreset === 'WEEK') {
      const diff = (new Date(today).getTime() - new Date(date).getTime()) / (1000 * 3600 * 24);
      if (diff < 0 || diff > 7) return false;
    } else if (historyPreset === 'MONTH') {
      const diff = (new Date(today).getTime() - new Date(date).getTime()) / (1000 * 3600 * 24);
      if (diff < 0 || diff > 30) return false;
    } else if (historyPreset === 'CUSTOM') {
      if (fromDate && date < fromDate) return false;
      if (toDate && date > toDate) return false;
    }

    return true;
  });

  // Totals for Filtered History
  const historyTotalCash = filteredHistory
    .filter((h) => h.exp.paymentMethod === 'CASH')
    .reduce((sum, h) => sum + h.exp.amount, 0);

  const historyTotalUpi = filteredHistory
    .filter((h) => h.exp.paymentMethod === 'UPI')
    .reduce((sum, h) => sum + h.exp.amount, 0);

  const historyGrandTotal = historyTotalCash + historyTotalUpi;

  // Group filtered history by date
  const groupedHistoryMap: Record<string, ExpenseItem[]> = {};
  filteredHistory.forEach(({ date, exp }) => {
    if (!groupedHistoryMap[date]) groupedHistoryMap[date] = [];
    groupedHistoryMap[date].push(exp);
  });

  const sortedHistoryDates = Object.keys(groupedHistoryMap).sort((a, b) => b.localeCompare(a));

  const handleExportXLSX = () => {
    const exportRows = filteredHistory.map(({ date, exp }) => ({
      date,
      id: exp.id,
      name: exp.name,
      category: exp.category,
      paymentMethod: exp.paymentMethod,
      amount: exp.amount,
      time: exp.time,
      notes: exp.notes,
    }));
    exportExpenseHistoryToExcel(exportRows, 'Batchelors_Expense_History');
  };

  const handleHistoryItemDelete = (dateStr: string, expenseId: string) => {
    if (confirm('Are you sure you want to delete this expense record?')) {
      if (onDeleteExpenseForDate) {
        onDeleteExpenseForDate(dateStr, expenseId);
      } else if (dateStr === record.date) {
        onDeleteExpense(expenseId);
      }
    }
  };

  const handleStartHistoryEdit = (dateStr: string, exp: ExpenseItem) => {
    setEditingHistoryDate(dateStr);
    setEditingHistoryItem({ ...exp });
  };

  const handleSaveHistoryEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHistoryItem || !editingHistoryDate) return;

    if (!editingHistoryItem.name.trim() || editingHistoryItem.amount <= 0) {
      alert('Please enter a valid expense name and positive amount.');
      return;
    }

    if (onUpdateExpenseForDate) {
      onUpdateExpenseForDate(editingHistoryDate, editingHistoryItem);
    } else if (editingHistoryDate === record.date) {
      onUpdateExpense(editingHistoryItem);
    }

    setEditingHistoryDate(null);
    setEditingHistoryItem(null);
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Navigation Sub-Tabs Header */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveSubTab('DAILY')}
            className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              activeSubTab === 'DAILY'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Daily Expenses ({formatDisplayDate(record.date)})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('HISTORY')}
            className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition cursor-pointer ${
              activeSubTab === 'HISTORY'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Expense History ({filteredHistory.length} entries)</span>
          </button>
        </div>

        {activeSubTab === 'DAILY' ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
            <span>Date: <strong className="text-slate-800">{record.date}</strong></span>
          </div>
        ) : (
          <button
            onClick={handleExportXLSX}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export XLSX</span>
          </button>
        )}
      </div>

      {/* SUB-TAB 1: DAILY EXPENSES VIEW */}
      {activeSubTab === 'DAILY' && (
        <div className="space-y-6">
          {/* Daily Header Banner */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <ShoppingCart className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Daily Expenses Log</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record payouts, vendor purchases, and operational costs for <strong className="text-slate-800 font-mono">{formatDisplayDate(record.date)}</strong>
                </p>
              </div>
            </div>

            {/* Expenses Totals Summary Badges */}
            <div className="flex items-center gap-3">
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
                <span className="text-[10px] text-slate-500 block font-medium">Cash Expenses</span>
                <span className="text-sm font-extrabold text-slate-900 font-mono">{formatINR(totals.expensesCash)}</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-right">
                <span className="text-[10px] text-slate-500 block font-medium">UPI Expenses</span>
                <span className="text-sm font-extrabold text-slate-900 font-mono">{formatINR(totals.expensesUpi)}</span>
              </div>
              <div className="px-3.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-right">
                <span className="text-[10px] text-rose-700 block font-medium">Total Expenses</span>
                <span className="text-base font-black text-rose-600 font-mono">{formatINR(totals.totalExpenses)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Add/Edit Expense Form */}
            <div className="lg:col-span-1 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4 h-fit">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-rose-600" />
                  <span>{editingItem ? 'Edit Expense Item' : 'Add New Expense'}</span>
                </h3>
                {editingItem && (
                  <button
                    onClick={cancelEdit}
                    className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Expense Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Item Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dairy Milk 10L / Bakery Snacks"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Amount */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-400 font-bold text-sm">₹</span>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-3 py-2 text-slate-900 font-bold text-base font-mono focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Payment Method</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CASH')}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        paymentMethod === 'CASH'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs font-black'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <span>CASH</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('UPI')}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        paymentMethod === 'UPI'
                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs font-black'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>UPI / Bank</span>
                    </button>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vendor / Notes <span className="text-slate-400">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Paid via PhonePe / Amul Supplier"
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition shadow-xs flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>{editingItem ? 'Update Expense' : 'Save Expense Item'}</span>
                </button>
              </form>
            </div>

            {/* Right Column: Expense List & Filters */}
            <div className="lg:col-span-2 space-y-4">
              {/* Filters Bar */}
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* Search Box */}
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search expense item or vendor..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-9 pr-3 py-1.5 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                  />
                </div>

                {/* Category Filter */}
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-slate-700 font-medium rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                {/* Payment Method Filter */}
                <select
                  value={methodFilter}
                  onChange={(e) => setMethodFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-slate-700 font-medium rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Payment Types</option>
                  <option value="CASH">CASH Only</option>
                  <option value="UPI">UPI Only</option>
                </select>
              </div>

              {/* Expense Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-indigo-600" />
                    <span>Today's Expenses ({filteredDailyExpenses.length})</span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    Date: <strong className="text-slate-800 font-mono">{record.date}</strong>
                  </span>
                </div>

                {filteredDailyExpenses.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 space-y-2">
                    <ShoppingCart className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-sm font-semibold text-slate-700">No expenses logged for this date matching your filters.</p>
                    <p className="text-xs text-slate-400">Use the form on the left to add a new expense entry.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-100/80 text-slate-600 uppercase font-mono font-semibold border-b border-slate-200 text-[11px]">
                        <tr>
                          <th className="py-3 px-4">Item & Category</th>
                          <th className="py-3 px-3">Method</th>
                          <th className="py-3 px-3">Time</th>
                          <th className="py-3 px-4 text-right">Amount (₹)</th>
                          <th className="py-3 px-4 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredDailyExpenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 text-sm">{exp.name}</div>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                  {exp.category}
                                </span>
                                {exp.notes && (
                                  <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                                    {exp.notes}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              {exp.paymentMethod === 'CASH' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold text-[11px] border border-amber-200">
                                  <Banknote className="w-3 h-3 text-amber-600" />
                                  CASH
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 font-semibold text-[11px] border border-blue-200">
                                  <CreditCard className="w-3 h-3 text-blue-600" />
                                  UPI
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                              {exp.time || 'N/A'}
                            </td>

                            <td className="py-3 px-4 text-right font-black text-rose-600 text-sm font-mono">
                              {formatINR(exp.amount)}
                            </td>

                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={() => startEdit(exp)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                                  title="Edit Expense"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => onDeleteExpense(exp.id)}
                                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer border border-rose-200"
                                  title="Delete Expense"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: EXPENSE HISTORY VIEW */}
      {activeSubTab === 'HISTORY' && (
        <div className="space-y-6">
          {/* Running Totals Summary Banner */}
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl p-5 border border-slate-700 shadow-md flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="p-3 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
                <History className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-white">Expense History Overview</h2>
                <p className="text-xs text-slate-300">
                  Showing <strong className="text-white font-mono">{filteredHistory.length}</strong> expenses across <strong className="text-white font-mono">{sortedHistoryDates.length}</strong> dates
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-3.5 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-right">
                <span className="text-[10px] text-slate-400 block font-medium">Filtered Cash</span>
                <span className="text-sm font-extrabold text-amber-400 font-mono">{formatINR(historyTotalCash)}</span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-right">
                <span className="text-[10px] text-slate-400 block font-medium">Filtered UPI</span>
                <span className="text-sm font-extrabold text-sky-400 font-mono">{formatINR(historyTotalUpi)}</span>
              </div>
              <div className="px-4 py-2 rounded-xl bg-rose-600 text-white text-right shadow-sm">
                <span className="text-[10px] text-rose-200 block font-medium">Grand Total Expenses</span>
                <span className="text-base font-black text-white font-mono">{formatINR(historyGrandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Filters Control Panel */}
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-rose-600" />
                <span>History Filters</span>
              </h3>
              {(historyPreset !== 'ALL' || historyCategoryFilter !== 'ALL' || historyMethodFilter !== 'ALL' || historySearchTerm) && (
                <button
                  onClick={() => {
                    setHistoryPreset('ALL');
                    setFromDate('');
                    setToDate('');
                    setHistoryCategoryFilter('ALL');
                    setHistoryMethodFilter('ALL');
                    setHistorySearchTerm('');
                  }}
                  className="text-[11px] text-rose-600 hover:underline font-medium cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              {/* Search input */}
              <div className="md:col-span-1 relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={historySearchTerm}
                  onChange={(e) => setHistorySearchTerm(e.target.value)}
                  placeholder="Search item, category, vendor..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-rose-500 focus:bg-white"
                />
              </div>

              {/* Date Preset Selector */}
              <div className="md:col-span-1 flex items-center gap-1 bg-slate-50 p-1 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => setHistoryPreset('ALL')}
                  className={`flex-1 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                    historyPreset === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  All Time
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPreset('WEEK')}
                  className={`flex-1 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                    historyPreset === 'WEEK' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPreset('MONTH')}
                  className={`flex-1 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                    historyPreset === 'MONTH' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  30 Days
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryPreset('CUSTOM')}
                  className={`flex-1 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                    historyPreset === 'CUSTOM' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Custom
                </button>
              </div>

              {/* Category Filter */}
              <div>
                <select
                  value={historyCategoryFilter}
                  onChange={(e) => setHistoryCategoryFilter(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Method Filter */}
              <div>
                <select
                  value={historyMethodFilter}
                  onChange={(e) => setHistoryMethodFilter(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-800 font-medium rounded-lg px-2.5 py-1.5 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">All Payment Types</option>
                  <option value="CASH">CASH Only</option>
                  <option value="UPI">UPI Only</option>
                </select>
              </div>
            </div>

            {/* Custom Date Range Controls */}
            {historyPreset === 'CUSTOM' && (
              <div className="flex items-center gap-3 pt-1 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-medium">From:</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 font-mono"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 font-medium">To:</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          {/* History Grouped by Date */}
          {sortedHistoryDates.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 border border-slate-200 text-center text-slate-500 space-y-3">
              <History className="w-12 h-12 mx-auto text-slate-300" />
              <p className="text-base font-bold text-slate-800">No Expense History Found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No expense entries match your selected date range or category filters. Try resetting the filters above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedHistoryDates.map((dateStr) => {
                const dayItems = groupedHistoryMap[dateStr];
                const dayCash = dayItems
                  .filter((i) => i.paymentMethod === 'CASH')
                  .reduce((sum, i) => sum + i.amount, 0);
                const dayUpi = dayItems
                  .filter((i) => i.paymentMethod === 'UPI')
                  .reduce((sum, i) => sum + i.amount, 0);
                const dayTotal = dayCash + dayUpi;

                return (
                  <div
                    key={dateStr}
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
                  >
                    {/* Date Header Card with Subtotals */}
                    <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-rose-600" />
                        <span className="text-sm font-bold text-slate-900 font-mono">
                          {formatDisplayDate(dateStr)}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold font-mono">
                          {dayItems.length} {dayItems.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>

                      {/* Day Subtotals */}
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-mono font-medium">
                          Cash: <strong>{formatINR(dayCash)}</strong>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 font-mono font-medium">
                          UPI: <strong>{formatINR(dayUpi)}</strong>
                        </span>
                        <span className="px-3 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 font-mono font-bold">
                          Day Total: <strong>{formatINR(dayTotal)}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Expense Entries Table for this Date */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-700">
                        <thead className="bg-slate-100/50 text-slate-500 font-mono uppercase text-[10px] border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-4">Item & Category</th>
                            <th className="py-2.5 px-3">Method</th>
                            <th className="py-2.5 px-3">Time</th>
                            <th className="py-2.5 px-4 text-right">Amount (₹)</th>
                            <th className="py-2.5 px-4 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {dayItems.map((exp) => (
                            <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900 text-sm">{exp.name}</div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                    {exp.category}
                                  </span>
                                  {exp.notes && (
                                    <span className="text-[11px] text-slate-400 truncate max-w-[220px]">
                                      {exp.notes}
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-3">
                                {exp.paymentMethod === 'CASH' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold text-[11px] border border-amber-200">
                                    <Banknote className="w-3 h-3 text-amber-600" />
                                    CASH
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 font-semibold text-[11px] border border-blue-200">
                                    <CreditCard className="w-3 h-3 text-blue-600" />
                                    UPI
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                                {exp.time || 'N/A'}
                              </td>

                              <td className="py-3 px-4 text-right font-black text-rose-600 text-sm font-mono">
                                {formatINR(exp.amount)}
                              </td>

                              <td className="py-3 px-4 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => handleStartHistoryEdit(dateStr, exp)}
                                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                                    title="Edit Entry"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleHistoryItemDelete(dateStr, exp.id)}
                                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer border border-rose-200"
                                    title="Delete Entry"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* History Edit Modal Dialog */}
      {editingHistoryItem && editingHistoryDate && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Edit Expense ({formatDisplayDate(editingHistoryDate)})
              </h3>
              <button
                onClick={() => {
                  setEditingHistoryItem(null);
                  setEditingHistoryDate(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHistoryEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Item Name</label>
                <input
                  type="text"
                  required
                  value={editingHistoryItem.name}
                  onChange={(e) => setEditingHistoryItem({ ...editingHistoryItem, name: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={editingHistoryItem.category}
                  onChange={(e) => setEditingHistoryItem({ ...editingHistoryItem, category: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={editingHistoryItem.amount}
                  onChange={(e) => setEditingHistoryItem({ ...editingHistoryItem, amount: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 font-bold font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingHistoryItem({ ...editingHistoryItem, paymentMethod: 'CASH' })}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      editingHistoryItem.paymentMethod === 'CASH'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Banknote className="w-4 h-4" />
                    <span>CASH</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingHistoryItem({ ...editingHistoryItem, paymentMethod: 'UPI' })}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                      editingHistoryItem.paymentMethod === 'UPI'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>UPI</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor / Notes</label>
                <input
                  type="text"
                  value={editingHistoryItem.notes || ''}
                  onChange={(e) => setEditingHistoryItem({ ...editingHistoryItem, notes: e.target.value })}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingHistoryItem(null);
                    setEditingHistoryDate(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
