import React, { useState, useEffect } from 'react';
import { TableBill, CartItem as CartItemType } from '../types/billingTypes';
import { MenuItem } from '../data/menuData';
import { ItemSearch } from './ItemSearch';
import { CartItemRow } from './CartItemRow';
import { PaymentSection } from './PaymentSection';
import { PrintPreview } from './PrintPreview';
import { KotPreview } from './KotPreview';
import { redeemCoupon } from '../services/couponService';
import {
  X,
  Save,
  User,
  Phone,
  Calculator,
  Receipt,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Tag,
} from 'lucide-react';

interface BillingWindowProps {
  bill: TableBill;
  onSaveBill: (updatedBill: TableBill) => void;
  onSettleBill: (updatedBill: TableBill, cashAdded: number, upiAdded: number) => void;
  onCloseWindow: () => void;
}

export const BillingWindow: React.FC<BillingWindowProps> = ({
  bill,
  onSaveBill,
  onSettleBill,
  onCloseWindow,
}) => {
  const [customerName, setCustomerName] = useState(bill.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(bill.customerPhone || '');
  const [cashierName, setCashierName] = useState(bill.cashierName || 'biller');
  const [items, setItems] = useState<CartItemType[]>(bill.items || []);
  const [discount, setDiscount] = useState<number>(bill.discount || 0);

  // Coupon state
  const [couponCode, setCouponCode] = useState<string>('');
  const [isRedeemingCoupon, setIsRedeemingCoupon] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    offer_type: string;
    fullName: string;
  } | null>(null);

  // Sync state if bill prop changes
  useEffect(() => {
    setCustomerName(bill.customerName || '');
    setCustomerPhone(bill.customerPhone || '');
    setCashierName(bill.cashierName || 'biller');
    setItems(bill.items || []);
    setDiscount(bill.discount || 0);
    setCouponCode('');
    setCouponError(null);
    setCouponSuccess(null);
    setAppliedCoupon(null);
  }, [bill]);

  // Recalculate totals
  const subTotal = items.reduce((sum, item) => sum + item.total, 0);
  const grandTotal = Math.max(0, subTotal - discount);

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  // Handler: Add menu item
  const handleAddItem = (menuItem: MenuItem, qty: number = 1) => {
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.menuItemId === menuItem.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = existing.qty + qty;
        updated[existingIdx] = {
          ...existing,
          qty: newQty,
          total: newQty * existing.price,
        };
        return updated;
      } else {
        const newItem: CartItemType = {
          id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          menuItemId: menuItem.id,
          name: menuItem.name,
          price: menuItem.price,
          qty: qty,
          total: menuItem.price * qty,
          note: '',
        };
        return [...prev, newItem];
      }
    });
  };

  // Handlers for cart modifications
  const handleUpdateQty = (id: string, newQty: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              qty: newQty,
              total: newQty * item.price,
            }
          : item
      )
    );
  };

  const handleUpdatePrice = (id: string, newPrice: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              price: newPrice,
              total: item.qty * newPrice,
            }
          : item
      )
    );
  };

  const handleUpdateNote = (id: string, note: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note } : item))
    );
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  // Helper: construct current bill payload
  const getCurrentBillPayload = (isSettled: boolean = false, paymentObj = bill.payment): TableBill => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    return {
      ...bill,
      customerName,
      customerPhone,
      cashierName,
      items,
      subTotal,
      discount,
      tax: 0,
      grandTotal,
      status: isSettled ? 'PAID' : items.length > 0 ? 'OCCUPIED' : 'AVAILABLE',
      payment: paymentObj,
      updatedAt: nowStr,
      isSaved: true,
    };
  };

  // Save bill without settling
  const handleSave = () => {
    const payload = getCurrentBillPayload(bill.payment.isSettled);
    onSaveBill(payload);
  };

  // Handle Coupon Redemption (Fresher Party Promotion)
  const handleApplyCoupon = async () => {
    if (!couponCode.trim() || appliedCoupon || isRedeemingCoupon) return;

    setCouponError(null);
    setCouponSuccess(null);
    setIsRedeemingCoupon(true);

    try {
      const result = await redeemCoupon(couponCode, cashierName);

      if (!result.ok) {
        setCouponError(result.error || 'Invalid coupon code or redemption failed.');
        return;
      }

      const offerType = (result.offer_type || '').toUpperCase();
      const guestName = result.fullName || 'Guest';

      if (offerType === 'FREE_COFFEE') {
        const freeCoffeeItem: CartItemType = {
          id: `item-fc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          menuItemId: 'm6',
          name: 'Free Coffee (Fresher Party)',
          price: 0,
          qty: 1,
          total: 0,
          note: `Coupon: ${couponCode.trim().toUpperCase()} (${guestName})`,
          category: 'Cold Coffee',
        };
        setItems((prev) => [...prev, freeCoffeeItem]);
        setAppliedCoupon({
          code: couponCode.trim().toUpperCase(),
          offer_type: 'FREE_COFFEE',
          fullName: guestName,
        });
        setCouponSuccess(`Coupon applied — ${guestName}'s Free Coffee`);
      } else if (offerType === 'PIZZA_DISCOUNT') {
        const pizzaItems = items.filter(
          (it) =>
            (it.category && it.category.toLowerCase().includes('pizza')) ||
            it.name.toLowerCase().includes('pizza')
        );
        const pizzaSubTotal = pizzaItems.reduce((sum, it) => sum + it.total, 0);

        let pizzaDiscountAmount = 0;
        if (pizzaSubTotal > 0) {
          pizzaDiscountAmount = Math.round(pizzaSubTotal * 0.10);
        } else if (subTotal > 0) {
          pizzaDiscountAmount = Math.round(subTotal * 0.10);
        }

        setDiscount((prev) => prev + pizzaDiscountAmount);
        setAppliedCoupon({
          code: couponCode.trim().toUpperCase(),
          offer_type: 'PIZZA_DISCOUNT',
          fullName: guestName,
        });
        setCouponSuccess(
          `Coupon applied — ${guestName}'s 10% Pizza Discount${
            pizzaDiscountAmount > 0 ? ` (₹${pizzaDiscountAmount} off)` : ''
          }`
        );
      } else {
        setAppliedCoupon({
          code: couponCode.trim().toUpperCase(),
          offer_type: offerType,
          fullName: guestName,
        });
        setCouponSuccess(`Coupon applied — ${guestName}'s ${offerType}`);
      }
    } catch (err: any) {
      console.error('Error applying coupon:', err);
      setCouponError('Unable to verify coupon — check connection');
    } finally {
      setIsRedeemingCoupon(false);
    }
  };

  // Shortcut key listener for F1 (Save Bill State)
  const handleSaveRef = React.useRef(handleSave);
  useEffect(() => {
    handleSaveRef.current = handleSave;
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1' || e.key === 'f1') {
        e.preventDefault();
        e.stopPropagation();
        handleSaveRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Settle handlers
  const handleSettleCash = (cashAmount: number, tendered: number, change: number) => {
    const paymentObj = {
      method: 'CASH' as const,
      cashAmount: grandTotal,
      upiAmount: 0,
      tenderedCash: tendered,
      changeGiven: change,
      isSettled: true,
      settledAt: new Date().toLocaleTimeString(),
    };
    const payload = getCurrentBillPayload(true, paymentObj);
    onSettleBill(payload, grandTotal, 0);
  };

  const handleSettleUpi = (upiAmount: number, refNo: string) => {
    const paymentObj = {
      method: 'UPI' as const,
      cashAmount: 0,
      upiAmount: grandTotal,
      tenderedCash: 0,
      changeGiven: 0,
      transactionRef: refNo,
      isSettled: true,
      settledAt: new Date().toLocaleTimeString(),
    };
    const payload = getCurrentBillPayload(true, paymentObj);
    onSettleBill(payload, 0, grandTotal);
  };

  const handleSettlePartPayment = (cashAmount: number, upiAmount: number) => {
    const paymentObj = {
      method: 'PART_PAYMENT' as const,
      cashAmount: cashAmount,
      upiAmount: upiAmount,
      tenderedCash: cashAmount,
      changeGiven: 0,
      isSettled: true,
      settledAt: new Date().toLocaleTimeString(),
    };
    const payload = getCurrentBillPayload(true, paymentObj);
    onSettleBill(payload, cashAmount, upiAmount);
  };

  const currentDateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }) + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-6xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto">
        {/* Modal Window Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-black text-lg flex items-center justify-center shadow-xs">
              T{bill.tableId}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-amber-300">
                  Billing Window — {bill.tableName}
                </h2>
                {bill.status === 'PAID' ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-blue-500 text-white uppercase">
                    PAID & SETTLED
                  </span>
                ) : bill.status === 'OCCUPIED' ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-500 text-white uppercase">
                    BILLED / OCCUPIED
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-600 text-white uppercase">
                    NEW BILL
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono text-slate-400">
                Bill No: <span className="text-white font-bold">{bill.billNo}</span> • KOT Token No: <span className="text-white font-bold">{bill.tokenNo}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick POS Shortcut Key Indicator Ribbon */}
            <div className="hidden md:flex items-center gap-2 bg-slate-800/90 px-3 py-1.5 rounded-xl text-[11px] font-mono text-slate-300 border border-slate-700/80">
              <span className="text-amber-400 font-bold uppercase tracking-wider text-[10px]">Shortcuts:</span>
              <span className="flex items-center gap-1">
                <kbd className="bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded text-[10px] font-bold border border-amber-500/40">F1</kbd> Save
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1">
                <kbd className="bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded text-[10px] font-bold border border-emerald-500/40">F2</kbd> Invoice
              </span>
              <span className="text-slate-600">•</span>
              <span className="flex items-center gap-1">
                <kbd className="bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded text-[10px] font-bold border border-indigo-500/40">F6</kbd> KOT
              </span>
            </div>

            <button
              type="button"
              onClick={handleSave}
              title="Save Bill State (F1)"
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              <Save className="w-4 h-4" />
              <span>Save Bill State</span>
              <span className="bg-slate-950/20 text-slate-900 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">F1</span>
            </button>
            <button
              type="button"
              onClick={onCloseWindow}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              title="Close window"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Customer & Order Metadata Inputs */}
        <div className="bg-slate-100/80 px-5 py-2.5 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {/* Customer Name */}
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
            <User className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Customer Name (e.g. Rahul Shah)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full bg-transparent font-medium text-slate-900 focus:outline-none"
            />
          </div>

          {/* Customer Phone */}
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
            <Phone className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Customer Phone No."
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full bg-transparent font-medium font-mono text-slate-900 focus:outline-none"
            />
          </div>

          {/* Cashier Name */}
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-300">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Cashier:</span>
            <input
              type="text"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="w-full bg-transparent font-bold text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Main Split Layout: Left Cart & Menu | Right Thermal Previews */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* LEFT 7 COLS: Menu Search + Cart Preview + Payment Options */}
          <div className="lg:col-span-7 space-y-4">
            {/* 1. Item Search & Price Auto-Fill Menu */}
            <ItemSearch onAddItem={handleAddItem} />

            {/* 2. Added Cart Preview List */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-extrabold text-xs text-slate-900">
                    Table Order Cart ({items.length} {items.length === 1 ? 'item' : 'items'})
                  </h3>
                </div>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setItems([])}
                    className="text-[11px] text-rose-600 hover:underline font-bold"
                  >
                    Clear Cart
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs space-y-1">
                  <Calculator className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold">No items added to Table {bill.tableId} yet.</p>
                  <p className="text-[11px] text-slate-400">Search above or click any menu item to add.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {items.map((item, idx) => (
                    <CartItemRow
                      key={item.id}
                      item={item}
                      index={idx}
                      onUpdateQty={handleUpdateQty}
                      onUpdatePrice={handleUpdatePrice}
                      onUpdateNote={handleUpdateNote}
                      onRemoveItem={handleRemoveItem}
                    />
                  ))}
                </div>
              )}

              {/* Running Bill Totals Breakdown */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs font-mono">
                <div className="flex justify-between text-slate-600 font-semibold">
                  <span>Sub Total:</span>
                  <span className="text-slate-900 font-bold">{formatINR(subTotal)}</span>
                </div>

                {/* Coupon Code Redemption (Fresher Party Promotion) */}
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 space-y-1.5 font-sans">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1 text-slate-700 shrink-0">
                      <Tag className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span className="text-[11px] font-bold">Coupon Code:</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-1 max-w-[190px]">
                      <input
                        type="text"
                        placeholder="e.g. FP2026"
                        value={couponCode}
                        disabled={!!appliedCoupon || isRedeemingCoupon}
                        onChange={(e) => {
                          setCouponCode(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyCoupon();
                          }
                        }}
                        className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-mono font-bold uppercase text-slate-900 focus:ring-1 focus:ring-rose-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={!couponCode.trim() || !!appliedCoupon || isRedeemingCoupon}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-extrabold text-[11px] transition shadow-2xs cursor-pointer disabled:cursor-not-allowed shrink-0 flex items-center gap-1"
                      >
                        {isRedeemingCoupon ? '...' : appliedCoupon ? 'Applied' : 'Apply'}
                      </button>
                    </div>
                  </div>

                  {/* Inline Coupon Error */}
                  {couponError && (
                    <div className="flex items-center gap-1.5 text-rose-700 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 text-[11px] font-bold animate-fadeIn">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                      <span className="truncate">{couponError}</span>
                    </div>
                  )}

                  {/* Inline Coupon Confirmation */}
                  {couponSuccess && (
                    <div className="flex items-center justify-between gap-1 text-emerald-900 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-300 text-[11px] font-bold animate-fadeIn">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span className="truncate">{couponSuccess}</span>
                      </div>
                      {appliedCoupon && (
                        <span className="text-[9px] bg-emerald-600 text-white px-1.5 py-0.5 rounded font-mono font-black shrink-0">
                          {appliedCoupon.code}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Discount Input */}
                <div className="flex items-center justify-between gap-2 text-slate-600 font-semibold">
                  <span>Discount (₹):</span>
                  <input
                    type="number"
                    min="0"
                    max={subTotal}
                    value={discount || ''}
                    onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                    placeholder="0"
                    className="w-20 bg-slate-50 border border-slate-300 rounded px-2 py-0.5 text-right font-mono font-bold text-rose-600 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                </div>

                <div className="flex justify-between items-center text-sm font-black text-slate-900 border-t border-slate-200 pt-2 font-mono">
                  <span className="text-xs uppercase font-sans tracking-wider text-slate-700">
                    Grand Total
                  </span>
                  <span className="text-lg text-emerald-600">{formatINR(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* 3. Payment Section (Cash, UPI, Part Payment) */}
            <PaymentSection
              grandTotal={grandTotal}
              onSettleCash={handleSettleCash}
              onSettleUpi={handleSettleUpi}
              onSettlePartPayment={handleSettlePartPayment}
            />
          </div>

          {/* RIGHT 5 COLS: Thermal Receipt & KOT Previews */}
          <div className="lg:col-span-5 space-y-4">
            <PrintPreview
              bill={getCurrentBillPayload(bill.payment.isSettled)}
              currentDateStr={currentDateStr}
            />

            <KotPreview
              bill={getCurrentBillPayload(bill.payment.isSettled)}
              currentDateStr={currentDateStr}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
