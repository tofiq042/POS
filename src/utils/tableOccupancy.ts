import { TableBill } from '../types/billingTypes';
import { TableSession } from '../types/tableSessionTypes';

/**
 * Authoritative POS Table Occupancy Evaluation.
 * Matches POS logic across TableButtonGrid, FloorPlanGrid, and MinimalPOSWorkspace:
 * A table has an active POS bill if:
 * 1. Status is 'OCCUPIED'
 * 2. Has active items in cart and is not PAID/settled
 * 3. Has saved flag or KOT sent with items
 * 4. Has marked ready to settle
 * 5. Has positive totals and is not settled
 */
export function isPOSTableOccupied(tableBill: TableBill | null | undefined): boolean {
  if (!tableBill) return false;
  if (tableBill.status === 'PAID') return false;
  if (tableBill.status === 'OCCUPIED') return true;
  if (tableBill.items && tableBill.items.length > 0) return true;
  if (tableBill.isSaved && tableBill.items && tableBill.items.length > 0) return true;
  if (tableBill.isKotSent && tableBill.items && tableBill.items.length > 0) return true;
  if (tableBill.isReadyToSettle && tableBill.items && tableBill.items.length > 0) return true;
  if ((tableBill.grandTotal > 0 || tableBill.subTotal > 0) && (!tableBill.payment || !tableBill.payment.isSettled)) return true;
  if (tableBill.billNo > 0 && (!tableBill.payment || !tableBill.payment.isSettled)) return true;
  return false;
}

/**
 * Evaluates whether a QR Table Session is actively claiming the table.
 */
export function isQRSessionActive(session: TableSession | null | undefined): boolean {
  if (!session) return false;
  return session.status === 'ACTIVE';
}

/**
 * Centralized Authoritative Table Occupancy Rule:
 * 
 * TABLE OCCUPIED = (Active POS bill exists) OR (Active QR session exists)
 * TABLE AVAILABLE = (NO Active POS bill) AND (NO Active QR session)
 *
 * @param tableId Table number (1-6)
 * @param posBills Map of TableBills by tableId OR single TableBill for this table
 * @param qrSessions Map of TableSessions by tableId OR single TableSession for this table
 */
export function isTableOccupied(
  tableId: number,
  posBills?: Record<number, TableBill> | TableBill | null,
  qrSessions?: Record<number, TableSession> | TableSession | null
): boolean {
  let bill: TableBill | null | undefined = null;
  if (posBills) {
    if ('tableId' in posBills && typeof (posBills as TableBill).tableId === 'number') {
      bill = posBills as TableBill;
    } else {
      bill = (posBills as Record<number, TableBill>)[tableId];
    }
  }

  let session: TableSession | null | undefined = null;
  if (qrSessions) {
    if ('tableId' in qrSessions && typeof (qrSessions as TableSession).tableId === 'number') {
      session = qrSessions as TableSession;
    } else {
      session = (qrSessions as Record<number, TableSession>)[tableId];
    }
  }

  const posActive = isPOSTableOccupied(bill);
  const qrActive = isQRSessionActive(session);

  return posActive || qrActive;
}
