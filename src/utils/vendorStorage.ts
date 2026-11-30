import { Vendor, VendorPurchase, VendorPayment, VendorSummary, AllVendorsStats } from '../types/vendorTypes';
import { getTodayString } from './dateUtils';
import {
  saveVendorToFirestore,
  deleteVendorFromFirestore,
  savePurchaseToFirestore,
  deletePurchaseFromFirestore,
  savePaymentToFirestore,
  deletePaymentFromFirestore,
} from '../services/firestoreService';

const VENDORS_KEY = 'batchelors_cafe_vendors_v2';
const PURCHASES_KEY = 'batchelors_cafe_vendor_purchases_v2';
const PAYMENTS_KEY = 'batchelors_cafe_vendor_payments_v2';

// Helper to format time
function getCurrentFormattedTime(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// --- STORAGE READ & WRITE ---

export function getVendors(): Vendor[] {
  try {
    const data = localStorage.getItem(VENDORS_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Failed to parse vendors from storage:', err);
  }
  return [];
}

export function saveVendor(vendorData: Omit<Vendor, 'id' | 'createdAt'> & { id?: string }): Vendor {
  const vendors = getVendors();
  let savedVendor: Vendor;

  if (vendorData.id) {
    savedVendor = {
      ...vendorData,
      id: vendorData.id,
      createdAt: vendors.find((v) => v.id === vendorData.id)?.createdAt || new Date().toISOString(),
    };
    const updated = vendors.map((v) => (v.id === savedVendor.id ? savedVendor : v));
    localStorage.setItem(VENDORS_KEY, JSON.stringify(updated));
  } else {
    savedVendor = {
      ...vendorData,
      id: 'vnd_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      createdAt: new Date().toISOString(),
    };
    const updated = [savedVendor, ...vendors];
    localStorage.setItem(VENDORS_KEY, JSON.stringify(updated));
  }

  saveVendorToFirestore(savedVendor).catch((err) => {
    console.error('Failed to sync vendor to Firestore:', err);
  });

  return savedVendor;
}

export function deleteVendor(vendorId: string): void {
  const vendors = getVendors().filter((v) => v.id !== vendorId);
  localStorage.setItem(VENDORS_KEY, JSON.stringify(vendors));

  const purchases = getPurchases().filter((p) => p.vendorId !== vendorId);
  localStorage.setItem(PURCHASES_KEY, JSON.stringify(purchases));

  const payments = getPayments().filter((p) => p.vendorId !== vendorId);
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));

  deleteVendorFromFirestore(vendorId).catch((err) => {
    console.error('Failed to delete vendor from Firestore:', err);
  });
}

export function getPurchases(vendorId?: string): VendorPurchase[] {
  try {
    const data = localStorage.getItem(PURCHASES_KEY);
    let purchases: VendorPurchase[] = [];
    if (data) {
      purchases = JSON.parse(data);
    }

    if (vendorId) {
      return purchases.filter((p) => p.vendorId === vendorId);
    }
    return purchases;
  } catch (err) {
    console.error('Failed to parse purchases from storage:', err);
    return [];
  }
}

export function savePurchase(
  purchaseData: Omit<VendorPurchase, 'id' | 'time'> & { id?: string; time?: string }
): VendorPurchase {
  const purchases = getPurchases();
  const timeStr = purchaseData.time || getCurrentFormattedTime();

  let savedPurchase: VendorPurchase;

  if (purchaseData.id) {
    savedPurchase = {
      ...purchaseData,
      id: purchaseData.id,
      time: timeStr,
    };
    const updated = purchases.map((p) => (p.id === savedPurchase.id ? savedPurchase : p));
    localStorage.setItem(PURCHASES_KEY, JSON.stringify(updated));
  } else {
    savedPurchase = {
      ...purchaseData,
      id: 'pur_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      time: timeStr,
    };
    const updated = [savedPurchase, ...purchases];
    localStorage.setItem(PURCHASES_KEY, JSON.stringify(updated));
  }

  savePurchaseToFirestore(savedPurchase).catch((err) => {
    console.error('Failed to sync purchase to Firestore:', err);
  });

  return savedPurchase;
}

export function deletePurchase(purchaseId: string): void {
  const purchases = getPurchases().filter((p) => p.id !== purchaseId);
  localStorage.setItem(PURCHASES_KEY, JSON.stringify(purchases));

  deletePurchaseFromFirestore(purchaseId).catch((err) => {
    console.error('Failed to delete purchase from Firestore:', err);
  });
}

export function getPayments(vendorId?: string): VendorPayment[] {
  try {
    const data = localStorage.getItem(PAYMENTS_KEY);
    let payments: VendorPayment[] = [];
    if (data) {
      payments = JSON.parse(data);
    }

    if (vendorId) {
      return payments.filter((p) => p.vendorId === vendorId);
    }
    return payments;
  } catch (err) {
    console.error('Failed to parse payments from storage:', err);
    return [];
  }
}

export function savePayment(
  paymentData: Omit<VendorPayment, 'id' | 'time'> & { id?: string; time?: string }
): VendorPayment {
  const payments = getPayments();
  const timeStr = paymentData.time || getCurrentFormattedTime();

  let savedPayment: VendorPayment;

  if (paymentData.id) {
    savedPayment = {
      ...paymentData,
      id: paymentData.id,
      time: timeStr,
    };
    const updated = payments.map((p) => (p.id === savedPayment.id ? savedPayment : p));
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify(updated));
  } else {
    savedPayment = {
      ...paymentData,
      id: 'pay_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
      time: timeStr,
    };
    const updated = [savedPayment, ...payments];
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify(updated));
  }

  savePaymentToFirestore(savedPayment).catch((err) => {
    console.error('Failed to sync payment to Firestore:', err);
  });

  return savedPayment;
}

export function deletePayment(paymentId: string): void {
  const payments = getPayments().filter((p) => p.id !== paymentId);
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));

  deletePaymentFromFirestore(paymentId).catch((err) => {
    console.error('Failed to delete payment from Firestore:', err);
  });
}


// --- CALCULATION HELPERS ---

export function getVendorSummary(vendorId: string): VendorSummary | null {
  const vendor = getVendors().find((v) => v.id === vendorId);
  if (!vendor) return null;

  const purchases = getPurchases(vendorId);
  const payments = getPayments(vendorId);

  const totalPurchases = purchases.reduce((sum, p) => sum + (p.totalAmount || 0), 0);
  const paidAtPurchase = purchases.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
  const directPayments = payments.reduce((sum, pay) => sum + (pay.amount || 0), 0);

  const totalPaid = paidAtPurchase + directPayments;
  const remainingBalance = Math.max(0, totalPurchases - totalPaid);

  return {
    vendor,
    totalPurchases,
    totalPaid,
    remainingBalance,
    purchaseCount: purchases.length,
    paymentCount: payments.length,
  };
}

export function getAllVendorsStats(): AllVendorsStats {
  const vendors = getVendors();
  const purchases = getPurchases();
  const payments = getPayments();

  let totalPurchases = 0;
  let totalPaidCash = 0;
  let totalPaidUpi = 0;

  // From Purchases
  purchases.forEach((p) => {
    totalPurchases += p.totalAmount || 0;
    if (p.paymentMethod === 'CASH') {
      totalPaidCash += p.paidAmount || 0;
    } else {
      totalPaidUpi += p.paidAmount || 0;
    }
  });

  // From Direct Payments
  payments.forEach((pay) => {
    if (pay.paymentMethod === 'CASH') {
      totalPaidCash += pay.amount || 0;
    } else {
      totalPaidUpi += pay.amount || 0;
    }
  });

  const totalPaid = totalPaidCash + totalPaidUpi;
  const totalRemainingBalance = Math.max(0, totalPurchases - totalPaid);

  return {
    totalVendors: vendors.length,
    totalPurchases,
    totalPaidCash,
    totalPaidUpi,
    totalPaid,
    totalRemainingBalance,
  };
}
