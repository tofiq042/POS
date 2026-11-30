import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { TableSession } from '../types/tableSessionTypes';
import { TableBill } from '../types/billingTypes';
import { removeUndefinedValues } from './firestoreService';
import { isPOSTableOccupied, isTableOccupied } from '../utils/tableOccupancy';

const STORAGE_SESSION_PREFIX = 'batchelors_table_session_';

/**
 * Generate a cryptographically secure table session UUID
 */
export function generateSecureSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Get stored session ID from client browser localStorage
 */
export function getClientTableSessionId(tableId: number): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${STORAGE_SESSION_PREFIX}${tableId}`);
  } catch (e) {
    console.warn('Could not read table session from localStorage:', e);
    return null;
  }
}

/**
 * Store session ID in client browser localStorage
 */
export function setClientTableSessionId(tableId: number, sessionId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${STORAGE_SESSION_PREFIX}${tableId}`, sessionId);
  } catch (e) {
    console.warn('Could not write table session to localStorage:', e);
  }
}

/**
 * Remove stored session ID from client browser localStorage
 */
export function clearClientTableSessionId(tableId: number): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${STORAGE_SESSION_PREFIX}${tableId}`);
  } catch (e) {
    console.warn('Could not clear table session from localStorage:', e);
  }
}

/**
 * Atomic Claim Table Session using Firestore Transaction.
 * 
 * Authoritative Rule:
 * TABLE AVAILABLE = NO ACTIVE POS BILL AND NO ACTIVE QR SESSION
 * TABLE OCCUPIED = ACTIVE POS BILL OR ACTIVE QR SESSION
 * 
 * Guarantees:
 * - If Table 1 has an active POS bill/order created by staff, QR claim is REJECTED with 'TABLE_ALREADY_OCCUPIED'.
 * - If Table 1 already has an active QR session belonging to Customer A, Customer B is REJECTED with 'TABLE_ALREADY_OCCUPIED'.
 * - If Customer A already holds the active session ID, they are authorized to place additional orders.
 * - Only ONE customer can atomically claim an available table (no race conditions).
 */
export async function claimTableSession(
  tableId: number,
  existingClientSessionId?: string | null
): Promise<{ success: boolean; qrSessionId: string; isNewClaim: boolean }> {
  if (!tableId || tableId < 1 || tableId > 6) {
    throw new Error(`Invalid table ID: ${tableId}`);
  }

  const sessionDocRef = doc(db, 'table_sessions', `table_${tableId}`);
  const tableDocRef = doc(db, 'tables', `table_${tableId}`);

  return await runTransaction(db, async (transaction) => {
    // 1. Transaction reads must happen before any writes
    const sessionSnap = await transaction.get(sessionDocRef);
    const tableSnap = await transaction.get(tableDocRef);

    let sessionData: TableSession | null = null;
    if (sessionSnap.exists()) {
      sessionData = sessionSnap.data() as TableSession;
    }

    let posBill: TableBill | null = null;
    if (tableSnap.exists()) {
      posBill = tableSnap.data() as TableBill;
    }

    const isPosOccupied = isPOSTableOccupied(posBill);
    const isSessionActive = sessionData !== null && sessionData.status === 'ACTIVE';

    // Case 1: Existing customer ordering more items with matching active session ID
    if (isSessionActive && existingClientSessionId && sessionData?.qrSessionId === existingClientSessionId) {
      return {
        success: true,
        qrSessionId: existingClientSessionId,
        isNewClaim: false,
      };
    }

    // Case 2: Blocked if POS table has an active order/bill OR another customer has an active QR session
    if (isPosOccupied || isSessionActive) {
      const error = new Error('TABLE_ALREADY_OCCUPIED');
      (error as any).code = 'TABLE_ALREADY_OCCUPIED';
      throw error;
    }

    // Case 3: Table is completely AVAILABLE (no active POS bill AND no active QR session)
    const newSessionId = generateSecureSessionId();
    const nowIso = new Date().toISOString();

    const newSessionPayload: TableSession = {
      tableId,
      qrSessionId: newSessionId,
      status: 'ACTIVE',
      claimedAt: nowIso,
      updatedAt: nowIso,
      closedAt: null,
    };

    const cleanPayload = removeUndefinedValues({
      ...newSessionPayload,
      claimedAtTimestamp: serverTimestamp(),
      updatedAtTimestamp: serverTimestamp(),
    });

    transaction.set(sessionDocRef, cleanPayload);

    // Save newly claimed session ID to local storage
    setClientTableSessionId(tableId, newSessionId);

    return {
      success: true,
      qrSessionId: newSessionId,
      isNewClaim: true,
    };
  });
}

/**
 * Check whether a table is currently occupied by POS bill or another customer or available
 */
export async function checkTableOccupancy(
  tableId: number,
  clientSessionId?: string | null
): Promise<{
  isOccupiedByOther: boolean;
  isActiveForMe: boolean;
  isAvailable: boolean;
  activeSession: TableSession | null;
  posTableBill: TableBill | null;
}> {
  if (!tableId || tableId < 1 || tableId > 6) {
    return {
      isOccupiedByOther: false,
      isActiveForMe: false,
      isAvailable: false,
      activeSession: null,
      posTableBill: null,
    };
  }

  try {
    const sessionDocRef = doc(db, 'table_sessions', `table_${tableId}`);
    const tableDocRef = doc(db, 'tables', `table_${tableId}`);

    const [sessionSnap, tableSnap] = await Promise.all([
      getDoc(sessionDocRef),
      getDoc(tableDocRef),
    ]);

    const sessionData = sessionSnap.exists() ? (sessionSnap.data() as TableSession) : null;
    const posBill = tableSnap.exists() ? (tableSnap.data() as TableBill) : null;

    const isPosOccupied = isPOSTableOccupied(posBill);
    const isSessionActive = sessionData !== null && sessionData.status === 'ACTIVE';

    if (isSessionActive && clientSessionId && sessionData?.qrSessionId === clientSessionId) {
      return {
        isOccupiedByOther: false,
        isActiveForMe: true,
        isAvailable: false,
        activeSession: sessionData,
        posTableBill: posBill,
      };
    }

    if (isPosOccupied || isSessionActive) {
      return {
        isOccupiedByOther: true,
        isActiveForMe: false,
        isAvailable: false,
        activeSession: sessionData,
        posTableBill: posBill,
      };
    }

    return {
      isOccupiedByOther: false,
      isActiveForMe: false,
      isAvailable: true,
      activeSession: sessionData,
      posTableBill: posBill,
    };
  } catch (error) {
    console.error(`Error checking table occupancy for table ${tableId}:`, error);
    // In case of read error or offline, fallback safely
    return {
      isOccupiedByOther: false,
      isActiveForMe: false,
      isAvailable: true,
      activeSession: null,
      posTableBill: null,
    };
  }
}

/**
 * Real-time subscription to Table Session status
 */
export function subscribeTableSession(
  tableId: number,
  onUpdate: (session: TableSession | null) => void
): () => void {
  if (!tableId || tableId < 1 || tableId > 6) {
    return () => {};
  }

  const sessionDocRef = doc(db, 'table_sessions', `table_${tableId}`);
  return onSnapshot(
    sessionDocRef,
    (snap) => {
      if (snap.exists()) {
        onUpdate(snap.data() as TableSession);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      console.error(`Error subscribing to table session ${tableId}:`, err);
    }
  );
}

/**
 * Close/Release a Table Session when POS bill is settled or table is cleared.
 * This makes the table AVAILABLE for new customers immediately.
 */
export async function closeTableSession(tableId: number): Promise<void> {
  if (!tableId || tableId < 1 || tableId > 6) return;

  try {
    const sessionDocRef = doc(db, 'table_sessions', `table_${tableId}`);
    const nowIso = new Date().toISOString();

    const payload = removeUndefinedValues({
      tableId,
      status: 'CLOSED',
      closedAt: nowIso,
      updatedAt: nowIso,
      closedAtTimestamp: serverTimestamp(),
      updatedAtTimestamp: serverTimestamp(),
    });

    await setDoc(sessionDocRef, payload, { merge: true });
    clearClientTableSessionId(tableId);
  } catch (error) {
    console.error(`Failed to close table session for table ${tableId}:`, error);
  }
}

/**
 * Authoritative single release mechanism for Table Occupancy.
 * Safely closes active QR table session, clears client token, and emits release diagnostic.
 */
export async function releaseTable(tableId: number): Promise<void> {
  if (!tableId || tableId < 1 || tableId > 6) return;

  try {
    await closeTableSession(tableId);
    clearClientTableSessionId(tableId);

    if (typeof window !== 'undefined') {
      console.log('TABLE_RELEASED', {
        tableId,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error(`Failed to release table ${tableId}:`, error);
  }
}

