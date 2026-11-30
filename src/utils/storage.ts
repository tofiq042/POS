import { DateRecord, CalculatedTotals, ExpenseItem } from '../types';
import { getTodayString, getPreviousDateString, getNextDateString } from './dateUtils';
import { saveDailyRecord } from '../services/firestoreService';

const STORAGE_KEY = 'batchelors_cafe_records_v1';

export function calculateRecordTotals(record: DateRecord): CalculatedTotals {
  const expensesCash = (record.expenses || [])
    .filter((e) => e.paymentMethod === 'CASH')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const expensesUpi = (record.expenses || [])
    .filter((e) => e.paymentMethod === 'UPI')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const totalExpenses = expensesCash + expensesUpi;

  const openingCash = Number(record.openingCash || 0);
  const openingUpi = Number(record.openingUpi || 0);
  const totalOpening = openingCash + openingUpi;

  const salesCash = Number(record.salesCash || 0);
  const salesUpi = Number(record.salesUpi || 0);
  const totalSales = salesCash + salesUpi;

  const closingCash = openingCash + salesCash - expensesCash;
  const closingUpi = openingUpi + salesUpi - expensesUpi;
  const totalClosing = closingCash + closingUpi;

  const netDayChange = totalSales - totalExpenses;

  return {
    openingCash,
    openingUpi,
    totalOpening,
    salesCash,
    salesUpi,
    totalSales,
    expensesCash,
    expensesUpi,
    totalExpenses,
    closingCash,
    closingUpi,
    totalClosing,
    netDayChange,
  };
}

// Load all stored date records map (deprecated: Firestore is single source of truth)
export function loadAllRecordsMap(): Record<string, DateRecord> {
  return {};
}

export function saveAllRecordsMap(records: Record<string, DateRecord>): void {
  // No-op: Firestore is single source of truth
}

// Fetch record for a specific date from in-memory records map
export function getRecordForDate(dateStr: string, records: Record<string, DateRecord> = {}): DateRecord {
  if (records[dateStr]) {
    const rec = records[dateStr];
    // If opening not saved yet, check if yesterday has a closing balance to auto-fill
    if (!rec.openingSaved) {
      const yesterdayStr = getPreviousDateString(dateStr);
      if (records[yesterdayStr]) {
        const yesterdayTotals = calculateRecordTotals(records[yesterdayStr]);
        return {
          ...rec,
          openingCash: yesterdayTotals.closingCash,
          openingUpi: yesterdayTotals.closingUpi,
        };
      }
    }
    return rec;
  }

  // Record doesn't exist yet: Create new record for this date
  const yesterdayStr = getPreviousDateString(dateStr);
  let initialOpeningCash = 2500;
  let initialOpeningUpi = 5000;

  if (records[yesterdayStr]) {
    const yesterdayTotals = calculateRecordTotals(records[yesterdayStr]);
    initialOpeningCash = yesterdayTotals.closingCash;
    initialOpeningUpi = yesterdayTotals.closingUpi;
  }

  const newRecord: DateRecord = {
    date: dateStr,
    openingCash: initialOpeningCash,
    openingUpi: initialOpeningUpi,
    openingSaved: false,
    salesCash: 0,
    salesUpi: 0,
    expenses: [],
    isFinalSaved: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return newRecord;
}

export function saveRecordForDate(record: DateRecord): DateRecord {
  const updatedRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };

  // Save to Firestore backend database
  saveDailyRecord(updatedRecord).catch((err) => {
    console.error('Failed to sync daily record to Firestore:', err);
  });

  return updatedRecord;
}

// Clear or Reset database
export function resetAllDataToDefault(): Record<string, DateRecord> {
  const seed = generateInitialSeedData();
  for (const rec of Object.values(seed)) {
    saveDailyRecord(rec).catch(() => {});
  }
  return seed;
}

// Clean initial seed data generator
export function generateInitialSeedData(): Record<string, DateRecord> {
  const todayStr = getTodayString();
  const yesterdayStr = getPreviousDateString(todayStr);

  const yesterdayRecord: DateRecord = {
    date: yesterdayStr,
    openingCash: 815,
    openingUpi: 960,
    openingSaved: true,
    salesCash: 0,
    salesUpi: 0,
    expenses: [],
    isFinalSaved: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const todayRecord: DateRecord = {
    date: todayStr,
    openingCash: 815,
    openingUpi: 960,
    openingSaved: true,
    salesCash: 0,
    salesUpi: 0,
    expenses: [],
    isFinalSaved: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    [yesterdayStr]: yesterdayRecord,
    [todayStr]: todayRecord,
  };
}

