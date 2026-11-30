import * as XLSX from 'xlsx';
import { DateRecord } from '../types';
import { calculateRecordTotals } from './storage';
import { formatINR } from './dateUtils';

/**
 * Export date records to Excel XLSX format
 */
export function exportToExcel(records: DateRecord[], filenamePrefix = 'Batchelors_Cafe_Report'): void {
  const wb = XLSX.utils.book_new();

  // Sort records by date ascending
  const sortedRecords = [...records].sort((a, b) => a.date.localeCompare(b.date));

  // 1. Daily Balance Summary Sheet
  const summaryRows = sortedRecords.map((rec) => {
    const totals = calculateRecordTotals(rec);
    return {
      'Date': rec.date,
      'Opening Cash (₹)': totals.openingCash,
      'Opening UPI (₹)': totals.openingUpi,
      'Total Opening (₹)': totals.totalOpening,
      'Sales Cash (₹)': totals.salesCash,
      'Sales UPI (₹)': totals.salesUpi,
      'Total Sales (₹)': totals.totalSales,
      'Expenses Cash (₹)': totals.expensesCash,
      'Expenses UPI (₹)': totals.expensesUpi,
      'Total Expenses (₹)': totals.totalExpenses,
      'Closing Cash (₹)': totals.closingCash,
      'Closing UPI (₹)': totals.closingUpi,
      'Total Closing (₹)': totals.totalClosing,
      'Net Profit / Growth (₹)': totals.netDayChange,
      'Opening Locked': rec.openingSaved ? 'YES' : 'NO',
      'Final Day Saved': rec.isFinalSaved ? 'CLOSED' : 'OPEN',
      'Notes': rec.notes || '',
    };
  });

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  
  // Set column widths for summary sheet
  const summaryColWidths = [
    { wch: 12 }, // Date
    { wch: 18 }, // Opening Cash
    { wch: 18 }, // Opening UPI
    { wch: 18 }, // Total Opening
    { wch: 16 }, // Sales Cash
    { wch: 16 }, // Sales UPI
    { wch: 16 }, // Total Sales
    { wch: 18 }, // Expenses Cash
    { wch: 18 }, // Expenses UPI
    { wch: 18 }, // Total Expenses
    { wch: 18 }, // Closing Cash
    { wch: 18 }, // Closing UPI
    { wch: 18 }, // Total Closing
    { wch: 22 }, // Net Profit
    { wch: 15 }, // Opening Saved
    { wch: 15 }, // Final Saved
    { wch: 30 }, // Notes
  ];
  summarySheet['!cols'] = summaryColWidths;

  XLSX.utils.book_append_sheet(wb, summarySheet, 'Daily Balances');

  // 2. Itemized Expenses Sheet
  const expenseRows: any[] = [];
  sortedRecords.forEach((rec) => {
    if (rec.expenses && rec.expenses.length > 0) {
      rec.expenses.forEach((exp) => {
        expenseRows.push({
          'Date': rec.date,
          'Expense Item': exp.name,
          'Category': exp.category,
          'Payment Method': exp.paymentMethod,
          'Amount (₹)': exp.amount,
          'Time': exp.time || 'N/A',
          'Notes': exp.notes || '',
        });
      });
    }
  });

  if (expenseRows.length === 0) {
    expenseRows.push({
      'Date': 'N/A',
      'Expense Item': 'No expenses recorded yet',
      'Category': '-',
      'Payment Method': '-',
      'Amount (₹)': 0,
      'Time': '-',
      'Notes': '',
    });
  }

  const expenseSheet = XLSX.utils.json_to_sheet(expenseRows);
  expenseSheet['!cols'] = [
    { wch: 12 },
    { wch: 28 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, expenseSheet, 'Itemized Expenses');

  // 3. Overall Totals Sheet
  let grandSalesCash = 0;
  let grandSalesUpi = 0;
  let grandExpCash = 0;
  let grandExpUpi = 0;

  sortedRecords.forEach((rec) => {
    const totals = calculateRecordTotals(rec);
    grandSalesCash += totals.salesCash;
    grandSalesUpi += totals.salesUpi;
    grandExpCash += totals.expensesCash;
    grandExpUpi += totals.expensesUpi;
  });

  const totalsRows = [
    { 'Metric': 'Total Days Recorded', 'Value': sortedRecords.length },
    { 'Metric': 'Total Sales Cash (₹)', 'Value': grandSalesCash },
    { 'Metric': 'Total Sales UPI (₹)', 'Value': grandSalesUpi },
    { 'Metric': 'Grand Total Sales (₹)', 'Value': grandSalesCash + grandSalesUpi },
    { 'Metric': 'Total Expenses Cash (₹)', 'Value': grandExpCash },
    { 'Metric': 'Total Expenses UPI (₹)', 'Value': grandExpUpi },
    { 'Metric': 'Grand Total Expenses (₹)', 'Value': grandExpCash + grandExpUpi },
    { 'Metric': 'Net Income / Profit (₹)', 'Value': (grandSalesCash + grandSalesUpi) - (grandExpCash + grandExpUpi) },
    { 'Metric': 'Report Generated At', 'Value': new Date().toLocaleString() },
  ];

  const totalsSheet = XLSX.utils.json_to_sheet(totalsRows);
  totalsSheet['!cols'] = [{ wch: 28 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, totalsSheet, 'Financial Overview');

  // Write file
  const fileName = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

export interface ExpenseHistoryExportRow {
  date: string;
  id: string;
  name: string;
  category: string;
  paymentMethod: string;
  amount: number;
  time?: string;
  notes?: string;
}

export function exportExpenseHistoryToExcel(
  items: ExpenseHistoryExportRow[],
  filenamePrefix = 'Batchelors_Expense_History'
): void {
  const wb = XLSX.utils.book_new();

  // 1. Filtered Expenses Sheet
  const rows = items.map((item) => ({
    'Date': item.date,
    'Expense Item': item.name,
    'Category': item.category,
    'Payment Method': item.paymentMethod,
    'Amount (₹)': item.amount,
    'Time': item.time || 'N/A',
    'Vendor / Notes': item.notes || '',
  }));

  if (rows.length === 0) {
    rows.push({
      'Date': 'N/A',
      'Expense Item': 'No expense entries found',
      'Category': '-',
      'Payment Method': '-',
      'Amount (₹)': 0,
      'Time': '-',
      'Vendor / Notes': '',
    });
  }

  const sheet = XLSX.utils.json_to_sheet(rows);
  sheet['!cols'] = [
    { wch: 14 },
    { wch: 28 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, sheet, 'Expense History');

  // 2. Summary Sheet
  let totalCash = 0;
  let totalUpi = 0;
  const categoryTotals: Record<string, number> = {};

  items.forEach((item) => {
    if (item.paymentMethod === 'CASH') totalCash += item.amount;
    else totalUpi += item.amount;

    categoryTotals[item.category] = (categoryTotals[item.category] || 0) + item.amount;
  });

  const summaryRows = [
    { 'Summary Metric': 'Total Entries', 'Value': items.length },
    { 'Summary Metric': 'Total Cash Expenses (₹)', 'Value': totalCash },
    { 'Summary Metric': 'Total UPI Expenses (₹)', 'Value': totalUpi },
    { 'Summary Metric': 'Grand Total Expenses (₹)', 'Value': totalCash + totalUpi },
    { 'Summary Metric': '', 'Value': '' },
    { 'Summary Metric': '--- CATEGORY BREAKDOWN ---', 'Value': '' },
    ...Object.entries(categoryTotals).map(([cat, val]) => ({
      'Summary Metric': cat,
      'Value': val,
    })),
  ];

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 30 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary & Breakdown');

  // Download XLSX
  const fileName = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
