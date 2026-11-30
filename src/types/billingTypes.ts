export type TableStatus = 'AVAILABLE' | 'OCCUPIED' | 'PAID';

export type PaymentMethodType = 'CASH' | 'UPI' | 'PART_PAYMENT';

export type OrderType = 'DINE_IN' | 'TAKEAWAY';

export interface CartItem {
  id: string;
  menuItemId: string;
  name: string;
  price: number;
  qty: number;
  total: number;
  note?: string;
  category?: string;
}

export interface PaymentDetails {
  method: PaymentMethodType;
  cashAmount: number;
  upiAmount: number;
  tenderedCash: number;
  changeGiven: number;
  transactionRef?: string;
  isSettled: boolean;
  settledAt?: string;
}

export interface TableBill {
  tableId: number; // 1 to 6 (or 0 for Takeaway)
  tableName: string; // "TABLE 1", "TABLE 2", or "TAKEAWAY"
  orderType?: OrderType;
  billNo: number;
  tokenNo: number;
  customerName: string;
  customerPhone: string;
  cashierName: string;
  items: CartItem[];
  subTotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  status: TableStatus;
  payment: PaymentDetails;
  createdAt: string;
  updatedAt: string;
  isSaved: boolean;
  isKotSent?: boolean;
  isReadyToSettle?: boolean;
  occupiedAt?: string; // ISO string when table order was first saved/occupied
  id?: string;
  invoiceId?: string;
  businessDate?: string;
  createdAtTimestamp?: any;
  savedAt?: any;
}

export interface TableState {
  tableId: number;
  tableName: string;
  currentBill: TableBill;
}
