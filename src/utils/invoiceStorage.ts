import { TableBill } from '../types/billingTypes';
import {
  saveInvoiceToFirestore,
  deleteInvoiceFromFirestore,
  clearAllInvoicesFromFirestore,
} from '../services/firestoreService';

const TODAY_INVOICES_STORAGE_KEY = 'batchelors_cafe_today_invoices_v1';

export function getTodayInvoices(): TableBill[] {
  try {
    const raw = localStorage.getItem(TODAY_INVOICES_STORAGE_KEY);
    if (raw) {
      const parsed: TableBill[] = JSON.parse(raw);
      return parsed.sort((a, b) => b.billNo - a.billNo);
    }
  } catch (e) {
    console.error('Failed to parse today invoices from localStorage', e);
  }
  return [];
}

export function saveTodayInvoices(invoices: TableBill[]): void {
  try {
    const sorted = [...invoices].sort((a, b) => b.billNo - a.billNo);
    localStorage.setItem(TODAY_INVOICES_STORAGE_KEY, JSON.stringify(sorted));
    for (const inv of sorted) {
      saveInvoiceToFirestore(inv).catch(() => {});
    }
  } catch (e) {
    console.error('Failed to save today invoices to localStorage', e);
  }
}

export async function saveOrUpdateInvoiceAsync(bill: TableBill): Promise<TableBill[]> {
  if (!bill || !bill.items || bill.items.length === 0 || !bill.billNo || bill.billNo === 0) {
    return getTodayInvoices();
  }

  // Await Firestore write. Will throw if database error or unauthenticated!
  await saveInvoiceToFirestore(bill);

  const currentList = getTodayInvoices();
  const existingIdx = currentList.findIndex((inv) => inv.billNo === bill.billNo);

  let updatedList: TableBill[];
  if (existingIdx >= 0) {
    updatedList = [...currentList];
    updatedList[existingIdx] = bill;
  } else {
    updatedList = [bill, ...currentList];
  }

  try {
    localStorage.setItem(TODAY_INVOICES_STORAGE_KEY, JSON.stringify(updatedList));
  } catch (e) {
    console.error('Failed to set localStorage invoice backup:', e);
  }

  return updatedList;
}

export function saveOrUpdateInvoice(bill: TableBill): TableBill[] {
  if (!bill || !bill.items || bill.items.length === 0 || !bill.billNo || bill.billNo === 0) return getTodayInvoices();

  const currentList = getTodayInvoices();
  const existingIdx = currentList.findIndex((inv) => inv.billNo === bill.billNo);

  let updatedList: TableBill[];
  if (existingIdx >= 0) {
    updatedList = [...currentList];
    updatedList[existingIdx] = bill;
  } else {
    updatedList = [bill, ...currentList];
  }

  try {
    localStorage.setItem(TODAY_INVOICES_STORAGE_KEY, JSON.stringify(updatedList));
  } catch {}

  saveInvoiceToFirestore(bill).catch((err) => {
    console.error('Failed to save invoice to Firestore:', err);
  });

  return updatedList;
}

export function deleteInvoiceByBillNo(billNo: number): TableBill[] {
  const currentList = getTodayInvoices();
  const filtered = currentList.filter((inv) => inv.billNo !== billNo);
  try {
    localStorage.setItem(TODAY_INVOICES_STORAGE_KEY, JSON.stringify(filtered));
  } catch {}

  deleteInvoiceFromFirestore(billNo).catch((err) => {
    console.error('Failed to delete invoice from Firestore:', err);
  });

  return filtered;
}

export function clearAllTodayInvoices(): TableBill[] {
  try {
    localStorage.setItem(TODAY_INVOICES_STORAGE_KEY, JSON.stringify([]));
  } catch {}

  clearAllInvoicesFromFirestore().catch((err) => {
    console.error('Failed to clear invoices from Firestore:', err);
  });

  return [];
}

