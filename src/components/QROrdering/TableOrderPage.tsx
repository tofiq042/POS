import React, { useState, useEffect } from 'react';
import { CustomerMenu } from './CustomerMenu';
import { CustomerCart } from './CustomerCart';
import { OrderConfirmation } from './OrderConfirmation';
import { QROrder } from '../../types/qrOrderTypes';
import { TableSession } from '../../types/tableSessionTypes';
import { TableBill } from '../../types/billingTypes';
import { isValidTableId } from '../../services/qrOrderService';
import {
  getClientTableSessionId,
  subscribeTableSession,
} from '../../services/tableSessionService';
import {
  subscribePOSTable,
} from '../../services/firestoreService';
import {
  isPOSTableOccupied,
  isTableOccupied,
} from '../../utils/tableOccupancy';
import { logRouteDiagnostics } from '../../utils/urlUtils';
import { Coffee, AlertCircle, Users, Sparkles, RefreshCw } from 'lucide-react';

export const TableOrderPage: React.FC = () => {
  const [tableId, setTableId] = useState<number | null>(null);
  const [hasInvalidTableError, setHasInvalidTableError] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<Record<string, number>>({});
  const [activeConfirmedOrder, setActiveConfirmedOrder] = useState<QROrder | null>(null);

  // Table state: POS table + QR customer session
  const [currentSession, setCurrentSession] = useState<TableSession | null>(null);
  const [posTableBill, setPosTableBill] = useState<TableBill | null>(null);
  const [clientSessionId, setClientSessionId] = useState<string | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);

  // Extract table parameter from URL on mount
  useEffect(() => {
    let extractedId: number | null = null;
    let foundInvalid = false;

    if (typeof window !== 'undefined') {
      // 1. Search Query (?table=1)
      const searchParams = new URLSearchParams(window.location.search);
      const searchTable = searchParams.get('table');
      if (searchTable !== null) {
        const parsed = parseInt(searchTable, 10);
        if (isValidTableId(parsed)) {
          extractedId = parsed;
        } else {
          foundInvalid = true;
        }
      }

      // 2. Hash Query (#/order?table=1 or #1)
      if (extractedId === null && window.location.hash) {
        const hash = window.location.hash;
        if (hash.includes('?')) {
          const hashParams = new URLSearchParams(hash.split('?')[1]);
          const hashTable = hashParams.get('table');
          if (hashTable !== null) {
            const parsed = parseInt(hashTable, 10);
            if (isValidTableId(parsed)) {
              extractedId = parsed;
            } else {
              foundInvalid = true;
            }
          }
        } else {
          const match = hash.match(/\/order\/(\d+)/i) || hash.match(/#(\d+)/);
          if (match && match[1]) {
            const parsed = parseInt(match[1], 10);
            if (isValidTableId(parsed)) {
              extractedId = parsed;
            } else {
              foundInvalid = true;
            }
          }
        }
      }

      // 3. Path parameter (/order/1)
      if (extractedId === null && window.location.pathname) {
        const pathMatch = window.location.pathname.match(/\/order\/(\d+)/i);
        if (pathMatch && pathMatch[1]) {
          const parsed = parseInt(pathMatch[1], 10);
          if (isValidTableId(parsed)) {
            extractedId = parsed;
          } else {
            foundInvalid = true;
          }
        }
      }
    }

    logRouteDiagnostics('TableOrderPage Mount', {
      extractedTableId: extractedId,
      foundInvalid,
      rawSearch: typeof window !== 'undefined' ? window.location.search : '',
      rawPathname: typeof window !== 'undefined' ? window.location.pathname : '',
    });

    if (foundInvalid && extractedId === null) {
      setHasInvalidTableError(true);
      setIsCheckingSession(false);
    } else {
      setHasInvalidTableError(false);
      setTableId(extractedId);
      if (extractedId !== null) {
        setClientSessionId(getClientTableSessionId(extractedId));
      }
    }
  }, []);

  // Real-time listener for BOTH Table Session status and POS Table status
  useEffect(() => {
    if (!tableId || !isValidTableId(tableId)) {
      setIsCheckingSession(false);
      return;
    }

    setIsCheckingSession(true);
    const storedSession = getClientTableSessionId(tableId);
    setClientSessionId(storedSession);

    let sessionReceived = false;
    let posReceived = false;
    const checkInitialReady = () => {
      if (sessionReceived && posReceived) {
        setIsCheckingSession(false);
      }
    };

    // 1. Subscribe to QR table customer session
    const unsubSession = subscribeTableSession(tableId, (session) => {
      setCurrentSession(session);
      sessionReceived = true;
      checkInitialReady();
      // Re-check client session in case it was created/cleared
      const currentStored = getClientTableSessionId(tableId);
      setClientSessionId(currentStored);
    });

    // 2. Subscribe to POS table billing state
    const unsubPos = subscribePOSTable(tableId, (tableBill) => {
      setPosTableBill(tableBill);
      posReceived = true;
      checkInitialReady();
    });

    return () => {
      unsubSession();
      unsubPos();
    };
  }, [tableId]);

  // Update Item Quantity in Cart
  const handleUpdateQuantity = (productId: string, newQty: number) => {
    setCartItems((prev) => {
      const updated = { ...prev };
      if (newQty <= 0) {
        delete updated[productId];
      } else {
        updated[productId] = newQty;
      }
      return updated;
    });
  };

  // Clear Cart
  const handleClearCart = () => {
    setCartItems({});
  };

  // Handle Order Placed Success
  const handleOrderPlaced = (order: QROrder) => {
    setCartItems({});
    setActiveConfirmedOrder(order);
    if (order.qrSessionId && tableId) {
      setClientSessionId(order.qrSessionId);
    }
  };

  // Handle Order More: Retain same table session ID and return to menu
  const handleOrderMore = () => {
    setCartItems({});
    setActiveConfirmedOrder(null);
  };

  // Handle Table Selection
  const handleSelectTable = (num: number) => {
    setTableId(num);
    setHasInvalidTableError(false);
    setClientSessionId(getClientTableSessionId(num));
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState(null, '', `?table=${num}`);
    }
  };

  // 1. Handle Invalid / Missing Table ID
  if (tableId === null || hasInvalidTableError) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 bg-rose-500/20 text-rose-400 border border-rose-500/40 rounded-2xl flex items-center justify-center mx-auto">
            {hasInvalidTableError ? <AlertCircle className="w-8 h-8 text-rose-400" /> : <Coffee className="w-8 h-8" />}
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-white">Batchelor's Cafe</h2>
            {hasInvalidTableError ? (
              <p className="text-xs text-rose-300 leading-relaxed font-semibold bg-rose-950/60 p-2.5 rounded-xl border border-rose-800">
                Invalid table number detected. Please scan a valid Batchelor's Cafe table QR code (Tables 1 to 6) or select your table below:
              </p>
            ) : (
              <p className="text-xs text-slate-300 leading-relaxed font-medium">
                Welcome! Please select your table number below to browse our digital menu and order:
              </p>
            )}
          </div>

          {/* Quick Table Selection (1 to 6) */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleSelectTable(num)}
                className="p-3.5 rounded-2xl bg-slate-800 hover:bg-rose-600 active:scale-95 text-white font-black font-mono text-sm border border-slate-700 hover:border-rose-500 transition cursor-pointer flex flex-col items-center justify-center gap-1 shadow-sm group"
              >
                <span className="text-[10px] text-slate-400 group-hover:text-rose-200 font-sans font-bold uppercase tracking-wider">
                  Table
                </span>
                <span className="text-base">{num}</span>
              </button>
            ))}
          </div>

          <div className="p-3 bg-slate-800/80 rounded-2xl text-[11px] font-mono text-slate-400 border border-slate-700/60">
            Or scan the QR tent card on your table
          </div>
        </div>
      </div>
    );
  }

  // 2. Authoritative Occupancy Evaluation:
  // Rule:
  // - Table is OCCUPIED if POS bill is active OR QR session is active
  // - Exception: If current client has the active qrSessionId matching currentSession, they are authorized to order more.
  const isPosOccupied = isPOSTableOccupied(posTableBill);
  const isSessionActive = currentSession !== null && currentSession.status === 'ACTIVE';

  const isMyActiveSession =
    isSessionActive &&
    Boolean(clientSessionId) &&
    currentSession?.qrSessionId === clientSessionId;

  // Occupied for this user if:
  // - NOT my active session AND (POS is occupied OR QR session is active)
  const isOccupiedByAnother = isMyActiveSession ? false : (isPosOccupied || isSessionActive);

  // If table is occupied by someone else (POS or other QR customer), show clean friendly Occupied Screen (zero customer data exposed)
  if (isOccupiedByAnother && !isCheckingSession) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-7 text-center space-y-5 shadow-2xl animate-fadeIn">
          <div className="w-16 h-16 bg-amber-500/20 text-amber-400 border border-amber-500/40 rounded-3xl flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="font-mono text-xs font-black text-amber-400 bg-amber-950/80 px-3 py-1 rounded-full border border-amber-700/50 uppercase tracking-wider">
              TABLE {tableId}
            </span>
            <h2 className="text-xl font-black text-white pt-1">TABLE ALREADY OCCUPIED</h2>
            <p className="text-sm text-slate-300 font-medium leading-relaxed px-2">
              This table is currently occupied by another customer or has an active order.
            </p>
          </div>

          <div className="p-4 bg-slate-800/90 rounded-2xl text-xs text-slate-400 border border-slate-700/70 font-medium leading-relaxed">
            Please contact our staff if you need assistance or would like to be seated at another table.
          </div>

          <button
            type="button"
            onClick={() => {
              setIsCheckingSession(true);
              setTimeout(() => setIsCheckingSession(false), 500);
            }}
            className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-98 text-slate-300 font-bold text-xs transition cursor-pointer border border-slate-700 flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Availability Again</span>
          </button>
        </div>
      </div>
    );
  }

  // 3. If order is confirmed, show confirmation view
  if (activeConfirmedOrder) {
    return (
      <OrderConfirmation
        initialOrder={activeConfirmedOrder}
        onOrderMore={handleOrderMore}
      />
    );
  }

  // Check if current user is active table occupant (for "Order More Items" banner)
  const isExistingOccupant = isMyActiveSession;

  // 4. Render Customer Ordering Interface
  return (
    <div className="min-h-screen bg-slate-950 pb-28">
      {/* Existing Occupant Active Session Banner */}
      {isExistingOccupant && (
        <div className="sticky top-0 z-30 bg-emerald-950/95 border-b border-emerald-700/50 backdrop-blur-md px-4 py-2.5 text-center text-xs font-bold text-emerald-200 flex items-center justify-center gap-2 shadow-md">
          <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span>Active Table {tableId} Session • You can add more items to your table order</span>
        </div>
      )}

      <CustomerMenu
        tableId={tableId}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
      />

      <CustomerCart
        tableId={tableId}
        qrSessionId={clientSessionId || undefined}
        cartItems={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={handleClearCart}
        onOrderPlaced={handleOrderPlaced}
      />
    </div>
  );
};
