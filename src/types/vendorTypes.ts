export interface Vendor {
  id: string;
  name: string;
  phone: string;
  contactPerson?: string;
  address?: string;
  gstin?: string;
  notes?: string;
  createdAt: string;
}

export interface VendorPurchase {
  id: string;
  vendorId: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "02:30 PM"
  billNo?: string;
  itemsSummary: string;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: 'CASH' | 'UPI';
  notes?: string;
}

export interface VendorPayment {
  id: string;
  vendorId: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "02:30 PM"
  amount: number;
  paymentMethod: 'CASH' | 'UPI';
  referenceNo?: string;
  notes?: string;
}

export interface VendorSummary {
  vendor: Vendor;
  totalPurchases: number;
  totalPaid: number;
  remainingBalance: number;
  purchaseCount: number;
  paymentCount: number;
}

export interface AllVendorsStats {
  totalVendors: number;
  totalPurchases: number;
  totalPaidCash: number;
  totalPaidUpi: number;
  totalPaid: number;
  totalRemainingBalance: number;
}
