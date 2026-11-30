import { Timestamp, FieldValue } from 'firebase/firestore';

export type QROrderStatus = 'NEW' | 'ACCEPTED' | 'READY' | 'SETTLED' | 'CANCELLED';

export interface QROrderItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
  specialInstructions?: string;
  isVeg?: boolean;
  category?: string;
}

export interface QROrder {
  orderId: string;
  qrSessionId?: string;
  tableId: number;
  source: 'QR';
  status: QROrderStatus;
  items: QROrderItem[];
  subtotal: number;
  customerName?: string;
  customerPhone?: string;
  specialInstructions?: string;
  idempotencyToken: string;
  createdAt: string | Timestamp | FieldValue | any;
  updatedAt: string | Timestamp | FieldValue | any;
  acceptedAt?: string;
  cancelledAt?: string;
  settledAt?: string;
}

export interface CustomerSubmissionItem {
  productId: string;
  quantity: number;
  specialInstructions?: string;
}

export interface CustomerSubmissionPayload {
  tableId: number;
  items: CustomerSubmissionItem[];
  customerName?: string;
  customerPhone?: string;
  specialInstructions?: string;
  idempotencyToken: string;
  qrSessionId?: string;
}
