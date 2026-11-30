import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  runTransaction,
} from 'firebase/firestore';
import { db, auth, projectId, resolvedDbId } from '../lib/firebase';
import {
  QROrder,
  QROrderItem,
  CustomerSubmissionPayload,
} from '../types/qrOrderTypes';
import { TableBill, CartItem } from '../types/billingTypes';
import { MENU_ITEMS } from '../data/menuData';
import { removeUndefinedValues } from './firestoreService';
import { claimTableSession } from './tableSessionService';

export function isValidTableId(tableId: any): tableId is number {
  const num = Number(tableId);
  return !isNaN(num) && Number.isInteger(num) && num >= 1 && num <= 6;
}

// 1. Submit Customer QR Order to Firestore with Atomic Table Session Verification
export async function createQROrder(
  payload: CustomerSubmissionPayload
): Promise<QROrder> {
  const {
    tableId,
    items,
    customerName,
    customerPhone,
    specialInstructions,
    idempotencyToken,
    qrSessionId: requestedQrSessionId,
  } = payload;

  if (!isValidTableId(tableId)) {
    throw new Error(`Invalid table number: ${tableId}. Allowed tables are 1 to 6.`);
  }

  const trimmedCustomerName = customerName?.trim() || '';
  const digitsCustomerPhone = customerPhone ? customerPhone.replace(/\D/g, '') : '';

  if (trimmedCustomerName.length < 2) {
    throw new Error('Customer Name is mandatory (at least 2 characters).');
  }

  if (digitsCustomerPhone.length < 10) {
    throw new Error('Customer Mobile Number is mandatory (10 digits).');
  }

  if (!items || !Array.isArray(items) || items.length === 0) {
    throw new Error('Cannot place an empty order. Please select at least one item.');
  }

  if (!idempotencyToken || typeof idempotencyToken !== 'string') {
    throw new Error('Missing client idempotency token.');
  }

  // 1. Atomic Table Claim / Session Verification
  // Throws TABLE_ALREADY_OCCUPIED if another customer currently has an active session on this table
  const sessionResult = await claimTableSession(tableId, requestedQrSessionId);
  const activeQrSessionId = sessionResult.qrSessionId;

  // 2. Authoritative Price Lookup & Validation
  const validatedItems: QROrderItem[] = [];
  let calculatedSubtotal = 0;

  for (const item of items) {
    if (!item.productId || typeof item.productId !== 'string') {
      throw new Error('Invalid product ID in order submission.');
    }

    const qty = Math.floor(Number(item.quantity));
    if (isNaN(qty) || qty <= 0) {
      throw new Error(`Invalid quantity (${item.quantity}) for product.`);
    }

    // Lookup trusted product in Firestore or static catalog
    let matchedProduct: { id: string; name: string; price: number; isVeg?: boolean; category: string } | undefined = MENU_ITEMS.find((m) => m.id === item.productId);
    
    try {
      const prodDocRef = doc(db, 'restaurants', 'batchelors_cafe', 'products', item.productId);
      const prodSnap = await getDoc(prodDocRef);
      if (prodSnap.exists()) {
        const pData = prodSnap.data();
        matchedProduct = {
          id: prodSnap.id,
          name: pData.name,
          price: Number(pData.price) || 0,
          isVeg: pData.isVeg ?? true,
          category: pData.category || 'General',
        };
      }
    } catch {
      // Fallback to static catalog if network/permission fails
    }

    if (!matchedProduct) {
      throw new Error(`Product not found or unavailable: ${item.productId}`);
    }

    const authoritativePrice = Number(matchedProduct.price) || 0;
    const itemTotal = authoritativePrice * qty;
    calculatedSubtotal += itemTotal;

    validatedItems.push({
      productId: matchedProduct.id,
      name: matchedProduct.name,
      quantity: qty,
      price: authoritativePrice,
      total: itemTotal,
      specialInstructions: item.specialInstructions?.trim() || undefined,
      isVeg: matchedProduct.isVeg,
      category: matchedProduct.category,
    });
  }

  // Unique Order ID generation using crypto.randomUUID
  const randomSuffix = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').substring(0, 10)
    : Math.random().toString(36).substring(2, 10);
  const orderId = `qr_${Date.now()}_${randomSuffix}`;
  const orderDocRef = doc(db, 'qr_orders', orderId);

  const newOrderData: QROrder = {
    orderId,
    qrSessionId: activeQrSessionId,
    tableId,
    source: 'QR',
    status: 'NEW',
    items: validatedItems,
    subtotal: calculatedSubtotal,
    customerName: trimmedCustomerName,
    customerPhone: digitsCustomerPhone,
    specialInstructions: specialInstructions?.trim() || undefined,
    idempotencyToken,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const cleanPayload: Record<string, any> = removeUndefinedValues(newOrderData);
  cleanPayload.createdAtTimestamp = serverTimestamp();

  // Diagnostic Logging for Firestore QR Order Creation
  if (typeof window !== 'undefined') {
    console.log('QR_AUTH_STATE', {
      authUid: auth.currentUser?.uid ?? null,
    });
    console.log('QR_FIRESTORE_DEBUG', {
      projectId,
      databaseId: resolvedDbId || '(default)',
      collection: 'qr_orders',
      documentId: orderId,
      payloadKeys: Object.keys(cleanPayload),
      tableId: cleanPayload.tableId,
      tableIdType: typeof cleanPayload.tableId,
      status: cleanPayload.status,
      source: cleanPayload.source,
      customerNameType: typeof cleanPayload.customerName,
      customerNameLength: cleanPayload.customerName?.length,
      customerPhoneType: typeof cleanPayload.customerPhone,
      customerPhoneLength: cleanPayload.customerPhone?.length,
      itemsIsArray: Array.isArray(cleanPayload.items),
      itemsLength: cleanPayload.items?.length,
      orderIdFromPayload: cleanPayload.orderId,
      orderIdFromPath: orderId,
      orderIdMatches: cleanPayload.orderId === orderId,
      hasQrSessionId: Boolean(cleanPayload.qrSessionId),
      hasCreatedAtTimestamp: Boolean(cleanPayload.createdAtTimestamp),
    });
  }

  await setDoc(orderDocRef, cleanPayload);
  return newOrderData;
}

// 2. Real-Time Subscription to Active QR Orders for POS
export function subscribeActiveQROrders(
  onUpdate: (orders: QROrder[]) => void
): () => void {
  const colRef = collection(db, 'qr_orders');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const ordersList: QROrder[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as QROrder;
        // Filter active statuses: NEW, ACCEPTED, READY
        if (data && (data.status === 'NEW' || data.status === 'ACCEPTED' || data.status === 'READY')) {
          ordersList.push(data);
        }
      });

      // Sort newest first
      ordersList.sort((a: any, b: any) => {
        const timeB = b.createdAtTimestamp?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
        const timeA = a.createdAtTimestamp?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
        return timeB - timeA;
      });

      onUpdate(ordersList);
    },
    (error) => {
      console.error('Firestore subscribeActiveQROrders error:', error);
    }
  );
}

// 3. Real-Time Subscription to Single QR Order (for Customer Status Page)
export function subscribeQROrderById(
  orderId: string,
  onUpdate: (order: QROrder | null) => void
): () => void {
  const docRef = doc(db, 'qr_orders', orderId);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as QROrder);
      } else {
        onUpdate(null);
      }
    },
    (error) => {
      console.error(`Firestore subscribeQROrderById error for ${orderId}:`, error);
    }
  );
}

// 4. Real-Time Subscription to Orders for a Specific Table (for Table View in POS)
export function subscribeQROrdersForTable(
  tableId: number,
  onUpdate: (orders: QROrder[]) => void
): () => void {
  if (!isValidTableId(tableId)) return () => {};

  const colRef = collection(db, 'qr_orders');
  const q = query(
    colRef,
    where('tableId', '==', tableId),
    where('status', 'in', ['NEW', 'ACCEPTED', 'READY'])
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const orders: QROrder[] = [];
      snapshot.forEach((d) => orders.push(d.data() as QROrder));
      orders.sort((a: any, b: any) => {
        const timeB = b.createdAtTimestamp?.toMillis?.() || new Date(b.createdAt).getTime() || 0;
        const timeA = a.createdAtTimestamp?.toMillis?.() || new Date(a.createdAt).getTime() || 0;
        return timeB - timeA;
      });
      onUpdate(orders);
    },
    (err) => console.error(`Firestore subscribeQROrdersForTable error table ${tableId}:`, err)
  );
}

// 5. Safe Accept Workflow: Transactional Merge of QR Order into Table
export async function acceptQROrder(orderId: string): Promise<void> {
  const qrDocRef = doc(db, 'qr_orders', orderId);

  await runTransaction(db, async (transaction) => {
    // Read QR Order inside transaction
    const qrSnap = await transaction.get(qrDocRef);
    if (!qrSnap.exists()) {
      throw new Error(`QR Order ${orderId} does not exist.`);
    }

    const qrOrder = qrSnap.data() as QROrder;
    if (qrOrder.status !== 'NEW') {
      throw new Error(`QR Order ${orderId} is no longer NEW (current status: ${qrOrder.status}).`);
    }

    const tableId = qrOrder.tableId;
    if (!isValidTableId(tableId)) {
      throw new Error(`Invalid table ID ${tableId} on QR order.`);
    }

    // Read current Table document inside transaction
    const tableDocRef = doc(db, 'tables', `table_${tableId}`);
    const tableSnap = await transaction.get(tableDocRef);

    let existingTableBill: TableBill;
    if (tableSnap.exists()) {
      existingTableBill = tableSnap.data() as TableBill;
    } else {
      existingTableBill = {
        tableId,
        tableName: `TABLE ${tableId}`,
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
        createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        updatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        isSaved: false,
      };
    }

    // Merge QR Order items into active Table bill items
    const mergedItems: CartItem[] = [...(existingTableBill.items || [])];

    for (const qrItem of qrOrder.items) {
      // Find matching item by name & price
      const existingItemIndex = mergedItems.findIndex(
        (bi) => bi.name.toLowerCase().trim() === qrItem.name.toLowerCase().trim() && bi.price === qrItem.price
      );

      if (existingItemIndex >= 0) {
        // Increment quantity
        const currentQty = mergedItems[existingItemIndex].qty;
        const newQty = currentQty + qrItem.quantity;
        mergedItems[existingItemIndex] = {
          ...mergedItems[existingItemIndex],
          qty: newQty,
          total: newQty * qrItem.price,
        };
      } else {
        // Add new item
        mergedItems.push({
          id: `item_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
          menuItemId: qrItem.productId,
          name: qrItem.name,
          qty: qrItem.quantity,
          price: qrItem.price,
          total: qrItem.total,
          note: qrItem.specialInstructions ? `[QR] ${qrItem.specialInstructions}` : '[QR Order]',
          category: qrItem.category || 'QR',
        });
      }
    }

    // Recalculate totals for Table
    const subTotal = mergedItems.reduce((sum, it) => sum + (it.total || it.price * it.qty), 0);
    const discount = existingTableBill.discount || 0;
    const grandTotal = Math.max(0, subTotal - discount);

    const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });

    const updatedTableBill: TableBill = {
      ...existingTableBill,
      tableId,
      tableName: `TABLE ${tableId}`,
      customerName: existingTableBill.customerName || qrOrder.customerName || '',
      customerPhone: existingTableBill.customerPhone || qrOrder.customerPhone || '',
      items: mergedItems,
      subTotal,
      discount,
      grandTotal,
      status: 'OCCUPIED',
      updatedAt: nowStr,
      isSaved: true,
      isKotSent: false, // New items require KOT print
      occupiedAt: existingTableBill.occupiedAt || new Date().toISOString(),
    };

    // Clean payloads
    const cleanTablePayload = removeUndefinedValues(updatedTableBill);
    const cleanQRPayload = removeUndefinedValues({
      status: 'ACCEPTED',
      acceptedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Write both inside the transaction
    transaction.set(tableDocRef, cleanTablePayload, { merge: true });
    transaction.update(qrDocRef, cleanQRPayload);
  });
}

// 6. Cancel QR Order
export async function cancelQROrder(orderId: string, reason?: string): Promise<void> {
  const qrDocRef = doc(db, 'qr_orders', orderId);
  const payload = removeUndefinedValues({
    status: 'CANCELLED',
    specialInstructions: reason ? `[Cancelled] ${reason}` : undefined,
    cancelledAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  await updateDoc(qrDocRef, payload);
}

// 7. Mark QR Orders as SETTLED when table invoice is saved
export async function markQROrdersSettledForTable(tableId: number): Promise<void> {
  if (!isValidTableId(tableId)) return;

  try {
    const colRef = collection(db, 'qr_orders');
    const q = query(
      colRef,
      where('tableId', '==', tableId),
      where('status', 'in', ['ACCEPTED', 'READY'])
    );
    const snap = await getDocs(q);

    if (!snap.empty) {
      const updatePromises = snap.docs.map((docSnap) =>
        updateDoc(doc(db, 'qr_orders', docSnap.id), {
          status: 'SETTLED',
          settledAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
      );
      await Promise.all(updatePromises);
    }
  } catch (err) {
    console.error(`Error marking QR orders settled for table ${tableId}:`, err);
  }
}
