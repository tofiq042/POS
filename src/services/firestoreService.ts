import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { DateRecord, ExpenseItem } from '../types';
import { TableBill } from '../types/billingTypes';
import { Vendor, VendorPurchase, VendorPayment } from '../types/vendorTypes';
import { getTodayString, getPreviousDateString } from '../utils/dateUtils';
import { generateInitialSeedData, calculateRecordTotals } from '../utils/storage';

// Helper to ensure authenticated user before database write
export function requireAuth(): void {
  if (!auth.currentUser) {
    throw new Error('User is not authenticated. Please sign in to perform database operations.');
  }
}

// Helper to format India (Asia/Kolkata) business date as YYYY-MM-DD
export function getIndiaBusinessDate(date: Date = new Date()): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date);
  } catch {
    const istOffset = 5.5 * 60 * 60 * 1000;
    const istDate = new Date(date.getTime() + istOffset);
    return istDate.toISOString().slice(0, 10);
  }
}

// Helper to wrap snapshot listener until Firebase auth user is ready
function withAuthSubscription(createSnapshot: () => () => void): () => void {
  let unsubscribeSnapshot: (() => void) | null = null;

  const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
    if (user) {
      if (unsubscribeSnapshot) unsubscribeSnapshot();
      unsubscribeSnapshot = createSnapshot();
    }
  });

  return () => {
    unsubscribeAuth();
    if (unsubscribeSnapshot) unsubscribeSnapshot();
  };
}

// Helper to format current time
function getCurrentFormattedTime(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// Helper to recursively remove undefined properties from Firestore payloads
export function removeUndefinedValues<T>(value: T): T {
  if (value === undefined) {
    return undefined as T;
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date || value instanceof Timestamp) {
    return value;
  }

  // Check if it's a Firestore sentinel / FieldValue (e.g. serverTimestamp())
  if (
    value.constructor &&
    value.constructor.name !== 'Object' &&
    value.constructor.name !== 'Array'
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => removeUndefinedValues(item)) as T;
  }

  const result: Record<string, any> = {};
  for (const [key, val] of Object.entries(value as Record<string, any>)) {
    if (val !== undefined) {
      result[key] = removeUndefinedValues(val);
    }
  }

  return result as T;
}

// ==========================================
// 1. DAILY RECORDS (daily_records collection)
// ==========================================

export function subscribeDailyRecords(onUpdate: (recordsMap: Record<string, DateRecord>) => void): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'daily_records');
    return onSnapshot(colRef, async (snapshot) => {
      if (snapshot.empty) {
        await seedInitialDailyRecords();
        return;
      }

      const firestoreMap: Record<string, DateRecord> = {};
      snapshot.forEach((docSnap) => {
        firestoreMap[docSnap.id] = docSnap.data() as DateRecord;
      });

      // Guarantee yesterday and today records always exist in Firestore
      const todayStr = getTodayString();
      const yesterdayStr = getPreviousDateString(todayStr);

      if (!firestoreMap[yesterdayStr] || !firestoreMap[todayStr]) {
        const seedData = generateInitialSeedData();
        if (!firestoreMap[yesterdayStr]) {
          firestoreMap[yesterdayStr] = seedData[yesterdayStr];
          await setDoc(doc(db, 'daily_records', yesterdayStr), seedData[yesterdayStr], { merge: true }).catch(() => {});
        }
        if (!firestoreMap[todayStr]) {
          const yTotals = calculateRecordTotals(firestoreMap[yesterdayStr]);
          const cleanToday: DateRecord = {
            date: todayStr,
            openingCash: yTotals.closingCash,
            openingUpi: yTotals.closingUpi,
            openingSaved: true,
            salesCash: 0,
            salesUpi: 0,
            expenses: [],
            isFinalSaved: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          firestoreMap[todayStr] = cleanToday;
          await setDoc(doc(db, 'daily_records', todayStr), cleanToday, { merge: true }).catch(() => {});
        }
      }

      onUpdate(firestoreMap);
    }, (error) => {
      console.error('Firestore daily_records subscription error:', error);
    });
  });
}

export async function saveDailyRecord(record: DateRecord): Promise<void> {
  requireAuth();
  const docRef = doc(db, 'daily_records', record.date);
  const updatedRecord: DateRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  const payload = removeUndefinedValues(updatedRecord);
  await setDoc(docRef, payload, { merge: true });
}

// Initial seed if Firestore has no daily_records
async function seedInitialDailyRecords(): Promise<void> {
  const seedData = generateInitialSeedData();
  for (const [date, rec] of Object.entries(seedData)) {
    await setDoc(doc(db, 'daily_records', date), rec, { merge: true });
  }
}

// ==========================================
// 2. INVOICES (invoices collection)
// ==========================================

export function normalizeInvoice(raw: any): TableBill {
  if (!raw || typeof raw !== 'object') {
    return {
      id: `inv_${Date.now()}`,
      invoiceId: `inv_${Date.now()}`,
      billNo: 0,
      tableId: 0,
      tableName: 'Counter / Takeaway',
      tokenNo: 0,
      customerName: '',
      customerPhone: '',
      cashierName: 'biller',
      items: [],
      subTotal: 0,
      discount: 0,
      tax: 0,
      grandTotal: 0,
      status: 'PAID',
      payment: {
        method: 'CASH',
        cashAmount: 0,
        upiAmount: 0,
        tenderedCash: 0,
        changeGiven: 0,
        transactionRef: '',
        isSettled: true,
      },
      createdAt: '',
      updatedAt: '',
      isSaved: true,
    };
  }

  const billNo = Number(raw.billNo) || 0;
  const grandTotal = Number(raw.grandTotal ?? raw.totalAmount ?? raw.subTotal) || 0;
  const subTotal = Number(raw.subTotal) || grandTotal;
  const items = Array.isArray(raw.items) ? raw.items : [];

  const invoiceId =
    raw.invoiceId ||
    (raw.id && !raw.id.startsWith('table_') ? raw.id : null) ||
    (billNo ? `inv_${billNo}` : `inv_${Date.now()}`);

  return {
    ...raw,
    id: invoiceId,
    invoiceId,
    billNo,
    tableId: Number(raw.tableId) || 0,
    tableName: raw.tableName || (Number(raw.tableId) > 0 ? `TABLE ${raw.tableId}` : 'TAKEAWAY'),
    orderType: raw.orderType || (Number(raw.tableId) > 0 ? 'DINE_IN' : 'TAKEAWAY'),
    tokenNo: Number(raw.tokenNo) || 0,
    customerName: raw.customerName || '',
    customerPhone: raw.customerPhone || '',
    cashierName: raw.cashierName || 'biller',
    items,
    subTotal,
    discount: Number(raw.discount) || 0,
    tax: Number(raw.tax) || 0,
    grandTotal,
    businessDate: raw.businessDate || '',
    status: raw.status === 'OCCUPIED' ? 'OCCUPIED' : 'PAID',
    payment: {
      method: raw.payment?.method || raw.paymentMethod || 'CASH',
      cashAmount: Number(raw.payment?.cashAmount) || (raw.paymentMethod === 'CASH' ? grandTotal : 0),
      upiAmount: Number(raw.payment?.upiAmount) || (raw.paymentMethod === 'UPI' ? grandTotal : 0),
      tenderedCash: Number(raw.payment?.tenderedCash) || 0,
      changeGiven: Number(raw.payment?.changeGiven) || 0,
      transactionRef: raw.payment?.transactionRef || raw.transactionRef || '',
      isSettled: raw.payment?.isSettled ?? true,
    },
    createdAt:
      raw.createdAt ||
      (raw.createdAtTimestamp?.toDate?.()
        ? raw.createdAtTimestamp.toDate().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
        : ''),
    updatedAt: raw.updatedAt || '',
    isSaved: true,
    createdAtTimestamp: raw.createdAtTimestamp,
    savedAt: raw.savedAt,
  };
}

export function subscribeInvoices(
  onUpdate: (invoices: TableBill[]) => void,
  businessDate?: string
): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'invoices');
    const targetDate = businessDate || getIndiaBusinessDate();
    const q = query(colRef, where('businessDate', '==', targetDate));

    return onSnapshot(
      q,
      (snapshot) => {
        const firestoreList: TableBill[] = [];
        snapshot.forEach((docSnap) => {
          firestoreList.push(normalizeInvoice(docSnap.data()));
        });

        // Sort newest first
        firestoreList.sort((a: any, b: any) => {
          const timeB = b.createdAtTimestamp?.toMillis?.() || b.savedAt?.toMillis?.() || (b.billNo || 0);
          const timeA = a.createdAtTimestamp?.toMillis?.() || a.savedAt?.toMillis?.() || (a.billNo || 0);
          return timeB - timeA;
        });

        // Update local storage backup
        try {
          localStorage.setItem('batchelors_cafe_today_invoices_v1', JSON.stringify(firestoreList));
        } catch (e) {
          console.warn('LocalStorage invoice backup failed:', e);
        }

        onUpdate(firestoreList);
      },
      (error) => {
        console.error('Firestore subscribeInvoices error:', error);
      }
    );
  });
}

export function subscribeAllInvoices(
  onUpdate: (invoices: TableBill[]) => void
): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'invoices');

    return onSnapshot(
      colRef,
      (snapshot) => {
        const firestoreList: TableBill[] = [];
        snapshot.forEach((docSnap) => {
          firestoreList.push(normalizeInvoice(docSnap.data()));
        });

        // Sort newest first: by createdAtTimestamp, savedAt, or billNo desc
        firestoreList.sort((a: any, b: any) => {
          const timeB = b.createdAtTimestamp?.toMillis?.() || b.savedAt?.toMillis?.() || (b.billNo || 0);
          const timeA = a.createdAtTimestamp?.toMillis?.() || a.savedAt?.toMillis?.() || (a.billNo || 0);
          return timeB - timeA;
        });

        onUpdate(firestoreList);
      },
      (error) => {
        console.error('Firestore subscribeAllInvoices error:', error);
      }
    );
  });
}

export async function saveInvoiceToFirestore(bill: TableBill): Promise<void> {
  requireAuth();
  if (!bill || !bill.items || bill.items.length === 0) {
    throw new Error('Cannot save an empty invoice with no items.');
  }

  const currentIndiaDate = getIndiaBusinessDate();
  const targetBusinessDate = bill.businessDate || currentIndiaDate;
  const billNo = bill.billNo || 0;

  // Collision-safe document ID strategy for INVOICES:
  // 1. Preserve existing invoiceId if set on bill object
  // 2. Otherwise generate date-scoped doc ID (inv_<businessDate>_<billNo>) so bill #1 on different days never collides.
  // Note: Do NOT use bill.id here as bill.id is initialized as 'table_X' for active table bills!
  const docId =
    bill.invoiceId ||
    (billNo ? `inv_${targetBusinessDate}_${billNo}` : `inv_${targetBusinessDate}_${Date.now()}`);

  const docRef = doc(db, 'invoices', docId);

  // Check if invoice doc already exists to preserve original createdAtTimestamp
  const existingSnap = await getDoc(docRef);
  const exists = existingSnap.exists();
  const existingData = exists ? existingSnap.data() : null;

  const rawPayload: Record<string, any> = {
    ...bill,
    id: docId,
    invoiceId: docId,
    billNo,
    businessDate: targetBusinessDate,
    savedAt: serverTimestamp(),
    updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };

  if (existingData?.createdAtTimestamp) {
    rawPayload.createdAtTimestamp = existingData.createdAtTimestamp;
  } else if (!rawPayload.createdAtTimestamp) {
    rawPayload.createdAtTimestamp = serverTimestamp();
  }

  // Recursively remove any undefined properties so setDoc never fails
  const payload = removeUndefinedValues(rawPayload);

  // Assign IDs back to original object so subsequent calls use the exact same document ID
  bill.id = docId;
  bill.invoiceId = docId;
  bill.businessDate = targetBusinessDate;

  await setDoc(docRef, payload, { merge: true });
}

export async function getInvoicesFromFirestore(businessDate?: string): Promise<TableBill[]> {
  requireAuth();
  const colRef = collection(db, 'invoices');
  const targetDate = businessDate || getIndiaBusinessDate();
  const q = query(colRef, where('businessDate', '==', targetDate));

  const snapshot = await getDocs(q);
  const invoices: TableBill[] = [];
  snapshot.forEach((docSnap) => {
    invoices.push(normalizeInvoice(docSnap.data()));
  });

  invoices.sort((a: any, b: any) => {
    const timeB = b.createdAtTimestamp?.toMillis?.() || b.savedAt?.toMillis?.() || (b.billNo || 0);
    const timeA = a.createdAtTimestamp?.toMillis?.() || a.savedAt?.toMillis?.() || (a.billNo || 0);
    return timeB - timeA;
  });

  return invoices;
}

export async function getAllInvoicesFromFirestore(): Promise<TableBill[]> {
  requireAuth();
  const colRef = collection(db, 'invoices');
  const snapshot = await getDocs(colRef);
  const invoices: TableBill[] = [];
  snapshot.forEach((docSnap) => {
    invoices.push(normalizeInvoice(docSnap.data()));
  });
  invoices.sort((a: any, b: any) => {
    const timeB = b.createdAtTimestamp?.toMillis?.() || b.savedAt?.toMillis?.() || (b.billNo || 0);
    const timeA = a.createdAtTimestamp?.toMillis?.() || a.savedAt?.toMillis?.() || (a.billNo || 0);
    return timeB - timeA;
  });
  return invoices;
}

export async function deleteInvoiceFromFirestore(billNo: number): Promise<void> {
  requireAuth();
  const colRef = collection(db, 'invoices');
  const q = query(colRef, where('billNo', '==', billNo));
  const snap = await getDocs(q);
  if (!snap.empty) {
    const deletePromises = snap.docs.map((d) => deleteDoc(d.ref));
    await Promise.all(deletePromises);
  } else {
    // Fallback doc ID
    const docRef = doc(db, 'invoices', `inv_${billNo}`);
    await deleteDoc(docRef).catch(() => {});
  }
}

export async function clearAllInvoicesFromFirestore(): Promise<void> {
  requireAuth();
  const colRef = collection(db, 'invoices');
  const snap = await getDocs(colRef);
  const deletePromises = snap.docs.map((docSnap) => deleteDoc(docSnap.ref));
  await Promise.all(deletePromises);
}

// ==========================================
// 3. VENDORS, PURCHASES, PAYMENTS
// ==========================================

export function subscribeVendors(onUpdate: (vendors: Vendor[]) => void): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'vendors');
    return onSnapshot(colRef, (snapshot) => {
      const list: Vendor[] = [];
      snapshot.forEach((docSnap) => list.push(docSnap.data() as Vendor));

      if (snapshot.empty) {
        seedInitialVendors();
      } else {
        onUpdate(list);
      }
    }, (error) => {
      console.error('Firestore vendors subscription error:', error);
    });
  });
}

export async function saveVendorToFirestore(
  vendorData: Omit<Vendor, 'id' | 'createdAt'> & { id?: string }
): Promise<Vendor> {
  requireAuth();
  const vendorId = vendorData.id || 'vnd_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
  const docRef = doc(db, 'vendors', vendorId);
  const docSnap = await getDoc(docRef);

  const vendor: Vendor = {
    ...vendorData,
    id: vendorId,
    createdAt: docSnap.exists() ? (docSnap.data().createdAt || new Date().toISOString()) : new Date().toISOString(),
  };

  const payload = removeUndefinedValues(vendor);
  await setDoc(docRef, payload, { merge: true });
  return vendor;
}

export async function deleteVendorFromFirestore(vendorId: string): Promise<void> {
  requireAuth();
  await deleteDoc(doc(db, 'vendors', vendorId));

  // Also clean up purchases & payments for this vendor
  const purSnap = await getDocs(collection(db, 'vendor_purchases'));
  const purDeletes = purSnap.docs
    .filter((d) => d.data().vendorId === vendorId)
    .map((d) => deleteDoc(d.ref));

  const paySnap = await getDocs(collection(db, 'vendor_payments'));
  const payDeletes = paySnap.docs
    .filter((d) => d.data().vendorId === vendorId)
    .map((d) => deleteDoc(d.ref));

  await Promise.all([...purDeletes, ...payDeletes]);
}

async function seedInitialVendors(): Promise<void> {
  const vendorsToSeed: Vendor[] = [
    {
      id: 'vnd_amul',
      name: 'Amul Dairy Supplier (Jayeshbhai)',
      phone: '98250 12345',
      contactPerson: 'Jayeshbhai Patel',
      address: 'Station Road, Bharuch, Gujarat',
      gstin: '24AAACA1234A1Z5',
      notes: 'Milk, Butter, Paneer & Fresh Cream Daily Supply',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'vnd_bakery',
      name: 'Shreeji Bakery & Buns',
      phone: '94260 67890',
      contactPerson: 'Rameshbhai',
      address: 'GIDC Phase 2, Bharuch',
      gstin: '24BBBCB5678B2Z1',
      notes: 'Fresh Burger Buns, Sandwich Bread & Pizza Bases',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'vnd_grocery',
      name: 'Mahavir Groceries & Spices',
      phone: '98980 11223',
      contactPerson: 'Karan Shah',
      address: 'Bholav Market, Bharuch',
      notes: 'Cheese Blocks, Mayo, Sauces, Oregano & Spices',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'vnd_packaging',
      name: 'Universal Packaging Supplies',
      phone: '97230 44556',
      contactPerson: 'Sanjaybhai',
      address: 'Link Road, Bharuch',
      notes: 'Takeaway Boxes, Paper Bags, Coffee Cups & Straws',
      createdAt: new Date().toISOString(),
    },
  ];

  for (const v of vendorsToSeed) {
    const payload = removeUndefinedValues(v);
    await setDoc(doc(db, 'vendors', v.id), payload, { merge: true });
  }
}

// Purchases
export function subscribePurchases(onUpdate: (purchases: VendorPurchase[]) => void): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'vendor_purchases');
    return onSnapshot(colRef, (snapshot) => {
      const list: VendorPurchase[] = [];
      snapshot.forEach((docSnap) => list.push(docSnap.data() as VendorPurchase));

      if (snapshot.empty) {
        seedInitialPurchases();
      } else {
        onUpdate(list);
      }
    }, (error) => {
      console.error('Firestore vendor_purchases subscription error:', error);
    });
  });
}

export async function savePurchaseToFirestore(
  purchaseData: Omit<VendorPurchase, 'id' | 'time'> & { id?: string; time?: string }
): Promise<VendorPurchase> {
  requireAuth();
  const id = purchaseData.id || 'pur_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
  const time = purchaseData.time || getCurrentFormattedTime();

  const purchase: VendorPurchase = {
    ...purchaseData,
    id,
    time,
  };

  const payload = removeUndefinedValues(purchase);
  await setDoc(doc(db, 'vendor_purchases', id), payload, { merge: true });
  return purchase;
}

export async function deletePurchaseFromFirestore(purchaseId: string): Promise<void> {
  requireAuth();
  await deleteDoc(doc(db, 'vendor_purchases', purchaseId));
}

async function seedInitialPurchases(): Promise<void> {
  const todayStr = getTodayString();
  const purchasesToSeed: VendorPurchase[] = [
    {
      id: 'pur_1',
      vendorId: 'vnd_amul',
      date: todayStr,
      time: '08:30 AM',
      billNo: 'INV-101',
      itemsSummary: '50 Liters Fresh Milk, 5kg Amul Butter',
      totalAmount: 3800,
      paidAmount: 2000,
      paymentMethod: 'CASH',
      notes: 'Morning fresh delivery',
    },
    {
      id: 'pur_2',
      vendorId: 'vnd_bakery',
      date: todayStr,
      time: '09:15 AM',
      billNo: 'SB-204',
      itemsSummary: '100 Pcs Burger Buns & 50 Pizza Bases',
      totalAmount: 1800,
      paidAmount: 1800,
      paymentMethod: 'UPI',
      notes: 'Full payment via UPI on delivery',
    },
    {
      id: 'pur_3',
      vendorId: 'vnd_grocery',
      date: todayStr,
      time: '10:45 AM',
      billNo: 'MG-98',
      itemsSummary: '10kg Mozzarella Cheese, Mayo Buckets & Sauces',
      totalAmount: 4500,
      paidAmount: 2500,
      paymentMethod: 'CASH',
      notes: 'Weekly raw materials batch',
    },
  ];

  for (const p of purchasesToSeed) {
    const payload = removeUndefinedValues(p);
    await setDoc(doc(db, 'vendor_purchases', p.id), payload, { merge: true });
  }
}

// Payments
export function subscribePayments(onUpdate: (payments: VendorPayment[]) => void): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'vendor_payments');
    return onSnapshot(colRef, (snapshot) => {
      const list: VendorPayment[] = [];
      snapshot.forEach((docSnap) => list.push(docSnap.data() as VendorPayment));

      if (snapshot.empty) {
        seedInitialPayments();
      } else {
        onUpdate(list);
      }
    }, (error) => {
      console.error('Firestore vendor_payments subscription error:', error);
    });
  });
}

export async function savePaymentToFirestore(
  paymentData: Omit<VendorPayment, 'id' | 'time'> & { id?: string; time?: string }
): Promise<VendorPayment> {
  requireAuth();
  const id = paymentData.id || 'pay_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
  const time = paymentData.time || getCurrentFormattedTime();

  const payment: VendorPayment = {
    ...paymentData,
    id,
    time,
  };

  const payload = removeUndefinedValues(payment);
  await setDoc(doc(db, 'vendor_payments', id), payload, { merge: true });
  return payment;
}

export async function deletePaymentFromFirestore(paymentId: string): Promise<void> {
  requireAuth();
  await deleteDoc(doc(db, 'vendor_payments', paymentId));
}

async function seedInitialPayments(): Promise<void> {
  const todayStr = getTodayString();
  const paymentsToSeed: VendorPayment[] = [
    {
      id: 'pay_1',
      vendorId: 'vnd_amul',
      date: todayStr,
      time: '02:00 PM',
      amount: 800,
      paymentMethod: 'UPI',
      referenceNo: 'UPI8891230492',
      notes: 'Part payment towards INV-101 remaining balance',
    },
  ];

  for (const pay of paymentsToSeed) {
    const payload = removeUndefinedValues(pay);
    await setDoc(doc(db, 'vendor_payments', pay.id), payload, { merge: true });
  }
}

// ==========================================
// 4. POS TABLES & COUNTERS
// ==========================================
// 6. TABLES (tables collection)
// ==========================================

import { isTableOccupied, isPOSTableOccupied, isQRSessionActive } from '../utils/tableOccupancy';
export { isTableOccupied, isPOSTableOccupied, isQRSessionActive };

/**
 * Real-time subscription to a single POS table document (accessible by QR customer pages without auth)
 */
export function subscribePOSTable(
  tableId: number,
  onUpdate: (tableBill: TableBill | null) => void
): () => void {
  if (!tableId || tableId < 1 || tableId > 6) {
    return () => {};
  }
  const tableDocRef = doc(db, 'tables', `table_${tableId}`);
  return onSnapshot(
    tableDocRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as TableBill);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      console.error(`Error subscribing to POS table_${tableId}:`, err);
    }
  );
}

export function subscribeTables(onUpdate: (tables: Record<number, TableBill>) => void): () => void {
  return withAuthSubscription(() => {
    const colRef = collection(db, 'tables');
    return onSnapshot(colRef, (snapshot) => {
      const map: Record<number, TableBill> = {};
      snapshot.forEach((docSnap) => {
        const tId = parseInt(docSnap.id.replace('table_', ''), 10);
        if (!isNaN(tId)) {
          map[tId] = docSnap.data() as TableBill;
        }
      });

      if (snapshot.empty) {
        seedInitialTables();
      } else {
        // Ensure all tables 1..6 and 0 (Takeaway) exist in returned map
        for (let i = 0; i <= 6; i++) {
          if (!map[i]) {
            map[i] = createEmptyTableBill(i);
          }
        }
        onUpdate(map);
      }
    }, (error) => {
      console.error('Firestore tables subscription error:', error);
    });
  });
}

export async function saveTablesToFirestore(tables: Record<number, TableBill>): Promise<void> {
  requireAuth();
  for (const key of Object.keys(tables)) {
    const i = parseInt(key, 10);
    if (!isNaN(i) && tables[i]) {
      const docRef = doc(db, 'tables', `table_${i}`);
      const cleanBill = removeUndefinedValues(tables[i]);
      await setDoc(docRef, cleanBill, { merge: true });
    }
  }
}

function createEmptyTableBill(tableId: number): TableBill {
  const dateStr = getCurrentFormattedTime();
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
  };
}

async function seedInitialTables(): Promise<void> {
  const tablesToSeed: Record<number, TableBill> = {};
  for (let i = 1; i <= 6; i++) {
    tablesToSeed[i] = createEmptyTableBill(i);
  }
  await saveTablesToFirestore(tablesToSeed);
}

// Global Bill & Token Counters
export async function getNextBillNoFromFirestore(): Promise<number> {
  const counterRef = doc(db, 'counters', 'global');
  try {
    let nextVal = 94;
    await runTransaction(db, async (transaction) => {
      const counterSnap = await transaction.get(counterRef);
      if (!counterSnap.exists()) {
        const colRef = collection(db, 'invoices');
        const invSnap = await getDocs(colRef);
        let maxNo = 93;
        invSnap.forEach((d) => {
          const b = d.data() as TableBill;
          if (b.billNo && b.billNo > maxNo) maxNo = b.billNo;
        });
        nextVal = maxNo + 1;
        transaction.set(counterRef, { billNo: nextVal + 1 }, { merge: true });
      } else {
        const current = counterSnap.data().billNo || 94;
        nextVal = current;
        transaction.update(counterRef, { billNo: current + 1 });
      }
    });
    return nextVal;
  } catch (err) {
    console.error('Error fetching bill number transaction from Firestore:', err);
    return Math.floor(100 + Math.random() * 900);
  }
}

export async function getNextTokenNoFromFirestore(): Promise<number> {
  const counterRef = doc(db, 'counters', 'global');
  try {
    let nextVal = 37;
    await runTransaction(db, async (transaction) => {
      const counterSnap = await transaction.get(counterRef);
      if (!counterSnap.exists()) {
        const colRef = collection(db, 'invoices');
        const invSnap = await getDocs(colRef);
        let maxToken = 36;
        invSnap.forEach((d) => {
          const b = d.data() as TableBill;
          if (b.tokenNo && b.tokenNo > maxToken) maxToken = b.tokenNo;
        });
        nextVal = maxToken + 1;
        transaction.set(counterRef, { tokenNo: nextVal + 1 }, { merge: true });
      } else {
        const current = counterSnap.data().tokenNo || 37;
        nextVal = current;
        transaction.update(counterRef, { tokenNo: current + 1 });
      }
    });
    return nextVal;
  } catch (err) {
    console.error('Error fetching token number transaction from Firestore:', err);
    return Math.floor(1 + Math.random() * 99);
  }
}
