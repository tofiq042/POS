import { TableBill, TableState, TableStatus } from '../types/billingTypes';
import { saveTablesToFirestore } from '../services/firestoreService';

const BILLING_STORAGE_KEY = 'batchelors_cafe_tables_v2';
const BILL_NO_COUNTER_KEY = 'batchelors_cafe_bill_no_counter';
const TOKEN_NO_COUNTER_KEY = 'batchelors_cafe_token_no_counter';

export function getNextBillNo(): number {
  try {
    const current = localStorage.getItem(BILL_NO_COUNTER_KEY);
    const val = current ? parseInt(current, 10) : 94;
    const next = val + 1;
    localStorage.setItem(BILL_NO_COUNTER_KEY, next.toString());
    return val;
  } catch (e) {
    return Math.floor(100 + Math.random() * 900);
  }
}

export function getNextTokenNo(): number {
  try {
    const current = localStorage.getItem(TOKEN_NO_COUNTER_KEY);
    const val = current ? parseInt(current, 10) : 37;
    const next = val + 1;
    localStorage.setItem(TOKEN_NO_COUNTER_KEY, next.toString());
    return val;
  } catch (e) {
    return Math.floor(10 + Math.random() * 90);
  }
}

export function createEmptyBill(tableId: number): TableBill {
  const dateStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return {
    tableId,
    tableName: tableId === 0 ? 'TAKEAWAY' : `TABLE ${tableId}`,
    orderType: tableId === 0 ? 'TAKEAWAY' : 'DINE_IN',
    billNo: 0,
    tokenNo: 0,
    customerName: '',
    customerPhone: '',
    cashierName: 'biller',
    items: [],
    subTotal: 0,
    discount: 0,
    tax: 0,
    grandTotal: 0,
    status: 'AVAILABLE',
    payment: {
      method: 'CASH',
      cashAmount: 0,
      upiAmount: 0,
      tenderedCash: 0,
      changeGiven: 0,
      transactionRef: '',
      isSettled: false,
    },
    createdAt: dateStr,
    updatedAt: dateStr,
    isSaved: false,
    isKotSent: false,
    isReadyToSettle: false,
    occupiedAt: undefined,
  };
}

export function loadAllTableStates(): Record<number, TableBill> {
  try {
    const raw = localStorage.getItem(BILLING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const result: Record<number, TableBill> = {};
      for (let i = 0; i <= 6; i++) {
        if (parsed[i]) {
          result[i] = parsed[i];
        } else {
          result[i] = createEmptyBill(i);
        }
      }
      return result;
    }
  } catch (e) {
    console.error('Failed to load table states from localStorage', e);
  }

  const initial: Record<number, TableBill> = {};
  for (let i = 0; i <= 6; i++) {
    initial[i] = createEmptyBill(i);
  }
  return initial;
}

export function saveAllTableStates(tables: Record<number, TableBill>): void {
  try {
    localStorage.setItem(BILLING_STORAGE_KEY, JSON.stringify(tables));
  } catch (e) {
    console.error('Failed to save table states to localStorage', e);
  }

  saveTablesToFirestore(tables).catch((err) => {
    console.error('Failed to sync tables to Firestore:', err);
  });
}

export function resetTableBill(tableId: number): TableBill {
  const newBill = createEmptyBill(tableId);
  return newBill;
}

