import React, { useState, useEffect, useRef } from 'react';
import { TableBill } from '../types/billingTypes';
import { loadAllTableStates, saveAllTableStates, resetTableBill } from '../utils/billingStorage';
import { saveOrUpdateInvoice, saveOrUpdateInvoiceAsync } from '../utils/invoiceStorage';
import { subscribeTables, getNextBillNoFromFirestore, getNextTokenNoFromFirestore } from '../services/firestoreService';
import { MinimalPOSWorkspace } from './MinimalPOSWorkspace';
import { FloorPlanGrid } from './FloorPlanGrid';
import { subscribeActiveQROrders, markQROrdersSettledForTable } from '../services/qrOrderService';
import { closeTableSession, releaseTable } from '../services/tableSessionService';
import { CheckCircle2, Users, Receipt, Flame } from 'lucide-react';

interface TableBillingTabProps {
  onAddSalesToToday: (cashAmount: number, upiAmount: number) => void;
  defaultViewMode?: 'grid' | 'invoices';
  initialTableId?: number;
  onNavigateToLiveOrders?: () => void;
}

export const TableBillingTab: React.FC<TableBillingTabProps> = ({
  onAddSalesToToday,
  initialTableId,
  onNavigateToLiveOrders,
}) => {
  const [tables, setTables] = useState<Record<number, TableBill>>({});
  const [activeTableId, setActiveTableId] = useState<number>(initialTableId ?? 1);
  const [viewMode, setViewMode] = useState<'floor_plan' | 'workspace'>(
    initialTableId !== undefined ? 'workspace' : 'floor_plan'
  );
  const [settlementNotice, setSettlementNotice] = useState<string | null>(null);

  // Sync initialTableId if it changes from outside (e.g. from Live Orders)
  useEffect(() => {
    if (initialTableId !== undefined) {
      setActiveTableId(initialTableId);
      setViewMode('workspace');
    }
  }, [initialTableId]);

  // Real-time audio chime for incoming QR customer orders in background (preserves sounds without redundant UI banner)
  const acknowledgedQROrdersRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const unsub = subscribeActiveQROrders((orders) => {
      const newOrders = orders.filter((o) => o.status === 'NEW');
      let isNew = false;
      for (const ord of newOrders) {
        if (!acknowledgedQROrdersRef.current.has(ord.orderId)) {
          isNew = true;
          acknowledgedQROrdersRef.current.add(ord.orderId);
        }
      }
      if (isNew) {
        try {
          const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
          if (AudioContext) {
            const ctx = new AudioContext();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.2, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.4);
          }
        } catch {
          // Audio autoplay policy
        }
      }
    });
    return () => unsub();
  }, []);

  // Initial load and real-time Firestore tables subscription
  useEffect(() => {
    const loaded = loadAllTableStates();
    if (Object.keys(loaded).length > 0) {
      setTables(loaded);
    }

    const unsubscribe = subscribeTables((freshTables) => {
      setTables(freshTables);
    });

    return () => unsubscribe();
  }, []);

  // Save table state whenever updated
  const updateTablesState = (updated: Record<number, TableBill>) => {
    setTables(updated);
    saveAllTableStates(updated);
  };

  // Select Table to open Billing Window
  const handleSelectTable = (tableId: number) => {
    setActiveTableId(tableId);
  };

  // Clear / Reset Table manually
  const handleClearTable = (tableId: number) => {
    const freshBill = resetTableBill(tableId);
    const updated = { ...tables, [tableId]: freshBill };
    updateTablesState(updated);
    releaseTable(tableId).catch((err) => {
      console.warn(`Could not release table ${tableId} on clear:`, err);
    });
  };

  // Helper to ensure bill gets an official sequential number when active
  const ensureBillNumber = async (bill: TableBill): Promise<TableBill> => {
    if (bill.items && bill.items.length > 0 && (!bill.billNo || bill.billNo === 0)) {
      const nextBillNo = await getNextBillNoFromFirestore();
      const nextTokenNo = await getNextTokenNoFromFirestore();
      return {
        ...bill,
        billNo: nextBillNo,
        tokenNo: nextTokenNo,
      };
    }
    return bill;
  };

  // Save bill state (e.g., items added, occupied)
  const handleSaveBill = async (updatedBill: TableBill) => {
    let billToSave = await ensureBillNumber(updatedBill);
    const hasItems = billToSave.items && billToSave.items.length > 0;

    if (hasItems) {
      // Ensure occupiedAt timestamp is set on first save if not already present
      if (!billToSave.occupiedAt) {
        billToSave = {
          ...billToSave,
          occupiedAt: new Date().toISOString(),
        };
      }
    } else {
      billToSave = {
        ...billToSave,
        occupiedAt: undefined,
      };
    }

    const updated = { ...tables, [billToSave.tableId]: billToSave };
    updateTablesState(updated);
  };

  // Reassign order from one table to another
  const handleReassignTable = async (fromTableId: number, toTableId: number, billPayload: TableBill) => {
    if (fromTableId === toTableId) return;

    const existingTargetBill = tables[toTableId];
    let newTargetBill: TableBill;

    const sourceOccupiedAt = billPayload.occupiedAt || new Date().toISOString();

    if (existingTargetBill && existingTargetBill.items && existingTargetBill.items.length > 0) {
      // Merge items if target table already has an active order
      const combinedItems = [...existingTargetBill.items, ...billPayload.items];
      const newSubTotal = combinedItems.reduce((sum, item) => sum + item.total, 0);
      const newDiscount = (existingTargetBill.discount || 0) + (billPayload.discount || 0);
      const newGrandTotal = Math.max(0, newSubTotal - newDiscount);

      newTargetBill = {
        ...existingTargetBill,
        tableId: toTableId,
        tableName: `TABLE ${toTableId}`,
        customerName: existingTargetBill.customerName || billPayload.customerName,
        customerPhone: existingTargetBill.customerPhone || billPayload.customerPhone,
        items: combinedItems,
        subTotal: newSubTotal,
        discount: newDiscount,
        grandTotal: newGrandTotal,
        status: 'OCCUPIED',
        isSaved: true,
        updatedAt: new Date().toLocaleTimeString(),
        occupiedAt: existingTargetBill.occupiedAt || sourceOccupiedAt,
      };
    } else {
      // Assign cleanly to target table
      newTargetBill = {
        ...billPayload,
        tableId: toTableId,
        tableName: `TABLE ${toTableId}`,
        status: billPayload.items && billPayload.items.length > 0 ? 'OCCUPIED' : 'AVAILABLE',
        isSaved: billPayload.items && billPayload.items.length > 0,
        updatedAt: new Date().toLocaleTimeString(),
        occupiedAt: billPayload.items && billPayload.items.length > 0 ? sourceOccupiedAt : undefined,
      };
    }

    // Reset old table to AVAILABLE and release session
    const freshOldBill = resetTableBill(fromTableId);
    releaseTable(fromTableId).catch((err) => {
      console.warn('Could not release old table session:', err);
    });

    const updatedTables = {
      ...tables,
      [fromTableId]: freshOldBill,
      [toTableId]: newTargetBill,
    };

    updateTablesState(updatedTables);
    setActiveTableId(toTableId); // Switch to target table view

    setSettlementNotice(
      `Order reassigned from Table ${fromTableId} to Table ${toTableId} successfully! Saved to Firestore.`
    );
    setTimeout(() => {
      setSettlementNotice(null);
    }, 5000);
  };

  // Settle bill payment: sync sales to active day ledger & ONLY reset table after database save is confirmed
  const handleSettleBill = async (updatedBill: TableBill, cashAdded: number, upiAdded: number) => {
    try {
      const finalBill = await ensureBillNumber(updatedBill);

      // 1. Save invoice to Firestore & await write confirmation
      if (finalBill.items && finalBill.items.length > 0) {
        await saveOrUpdateInvoiceAsync(finalBill);
      }

      // 2. Log sale into daily ledger
      if (cashAdded > 0 || upiAdded > 0) {
        onAddSalesToToday(cashAdded, upiAdded);
      }

      // 3. Automatically mark any QR orders for this table as SETTLED
      await markQROrdersSettledForTable(finalBill.tableId).catch((err) => {
        console.warn('Could not mark QR orders settled:', err);
      });

      // 4. Automatically close and release the table session so it becomes AVAILABLE
      await releaseTable(finalBill.tableId).catch((err) => {
        console.warn('Could not release table session:', err);
      });

      // 5. Automatically reset the settled table so it becomes AVAILABLE for new customer assignment
      const freshBillForNextCustomer = resetTableBill(finalBill.tableId);
      const updatedTables = { ...tables, [finalBill.tableId]: freshBillForNextCustomer };
      updateTablesState(updatedTables);

      // 6. Show confirmation notice
      const totalSettled = cashAdded + upiAdded;
      setSettlementNotice(
        `Table ${finalBill.tableId} settled successfully as Bill #${finalBill.billNo} (₹${totalSettled.toFixed(2)})! Table ${finalBill.tableId} is now AVAILABLE for new customers.`
      );

      // Auto-hide notice after 6 seconds
      setTimeout(() => {
        setSettlementNotice(null);
      }, 6000);
    } catch (err: any) {
      console.error('Failed to settle bill and save to database:', err);
      alert(`Invoice could not be saved to database: ${err?.message || 'Network/Database error'}. The table order was NOT cleared. Please try again.`);
      throw err;
    }
  };

  return (
    <div className="space-y-4">
      {/* View Switcher: Café Table Floor Plan vs Active Table Billing Workspace */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('floor_plan')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'floor_plan'
                ? 'bg-indigo-600 text-white shadow-2xs font-black ring-1 ring-indigo-500'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Café Table Floor Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('workspace')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'workspace'
                ? 'bg-rose-600 text-white shadow-2xs font-black ring-1 ring-rose-500'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>
              {activeTableId === 0 ? 'Takeaway Billing' : `Table ${activeTableId} Billing`}
            </span>
          </button>
        </div>

        {onNavigateToLiveOrders && (
          <button
            type="button"
            onClick={onNavigateToLiveOrders}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="View Live Orders terminal"
          >
            <Flame className="w-3.5 h-3.5 text-rose-400" />
            <span>Live Orders</span>
          </button>
        )}
      </div>

      {/* Settlement Banner Notification */}
      {settlementNotice && (
        <div className="bg-emerald-600 text-white p-3.5 rounded-2xl shadow-md flex items-center justify-between gap-3 text-xs font-bold animate-fadeIn border border-emerald-500">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0" />
            <span>{settlementNotice}</span>
          </div>
          <button
            onClick={() => setSettlementNotice(null)}
            className="text-white/80 hover:text-white font-black text-sm px-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Billing Content: Floor Plan Grid OR Table Workspace */}
      {viewMode === 'floor_plan' ? (
        <FloorPlanGrid
          tables={tables}
          onSelectTable={(tableId) => {
            setActiveTableId(tableId);
            setViewMode('workspace');
          }}
          onClearTable={handleClearTable}
          onUpdateTableBill={handleSaveBill}
        />
      ) : (
        <MinimalPOSWorkspace
          tables={tables}
          activeTableId={activeTableId}
          onSelectTable={handleSelectTable}
          onNavigateToLiveOrders={onNavigateToLiveOrders}
          onBackToFloorPlan={() => setViewMode('floor_plan')}
          onSaveBill={handleSaveBill}
          onSettleBill={handleSettleBill}
          onClearTable={handleClearTable}
          onReassignTable={handleReassignTable}
        />
      )}
    </div>
  );
};

