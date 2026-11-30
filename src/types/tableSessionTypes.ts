import { Timestamp, FieldValue } from 'firebase/firestore';

export type TableSessionStatus = 'ACTIVE' | 'CLOSED';

export interface TableSession {
  tableId: number; // 1 to 6
  qrSessionId: string; // Secure UUID
  status: TableSessionStatus; // 'ACTIVE' | 'CLOSED'
  claimedAt: string; // ISO date string
  claimedAtTimestamp?: Timestamp | FieldValue | any;
  updatedAt: string;
  updatedAtTimestamp?: Timestamp | FieldValue | any;
  closedAt?: string | null;
  closedAtTimestamp?: Timestamp | FieldValue | any;
}
