import React, { useState } from 'react';
import { MENU_ITEMS } from '../../data/menuData';
import { createQROrder } from '../../services/qrOrderService';
import { QROrder, CustomerSubmissionPayload } from '../../types/qrOrderTypes';
import {
  ShoppingCart,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  User,
  Phone,
  MessageSquare,
} from 'lucide-react';

interface CustomerCartProps {
  tableId: number;
  qrSessionId?: string;
  cartItems: Record<string, number>; // productId -> quantity
  onUpdateQuantity: (productId: string, newQty: number) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: QROrder) => void;
}

export const CustomerCart: React.FC<CustomerCartProps> = ({
  tableId,
  qrSessionId,
  cartItems,
  onUpdateQuantity,
  onClearCart,
  onOrderPlaced,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [specialInstructions, setSpecialInstructions] = useState<string>('');

  const [touchedFields, setTouchedFields] = useState<{ name?: boolean; phone?: boolean }>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Compute Cart Summary
  const cartList = Object.entries(cartItems)
    .map(([productId, qty]) => {
      const product = MENU_ITEMS.find((m) => m.id === productId);
      if (!product || qty <= 0) return null;
      return {
        product,
        quantity: qty,
        totalPrice: product.price * qty,
      };
    })
    .filter(Boolean) as { product: (typeof MENU_ITEMS)[0]; quantity: number; totalPrice: number }[];

  const totalCount = cartList.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartList.reduce((sum, item) => sum + item.totalPrice, 0);

  // Validation
  const trimmedName = customerName.trim();
  const digitsPhone = customerPhone.replace(/\D/g, '');
  const isNameValid = trimmedName.length >= 2;
  const isPhoneValid = digitsPhone.length >= 10;
  const isFormValid = isNameValid && isPhoneValid;

  if (totalCount === 0) {
    return null;
  }

  // Handle Place Order
  const handlePlaceOrder = async () => {
    setTouchedFields({ name: true, phone: true });

    if (!isNameValid) {
      setSubmitError('Please enter your Name (at least 2 characters).');
      return;
    }

    if (!isPhoneValid) {
      setSubmitError('Please enter a valid 10-digit Mobile Number.');
      return;
    }

    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    // Generate Client-Side Idempotency Token
    const idempotencyToken = `tok_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    const payload: CustomerSubmissionPayload = {
      tableId,
      items: cartList.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      })),
      customerName: trimmedName,
      customerPhone: digitsPhone,
      specialInstructions: specialInstructions.trim() || undefined,
      idempotencyToken,
      qrSessionId,
    };

    try {
      const createdOrder = await createQROrder(payload);
      setIsSubmitting(false);
      onOrderPlaced(createdOrder);
    } catch (err: any) {
      console.error('Failed to place QR order:', err);
      setIsSubmitting(false);
      if (err.message?.includes('TABLE_ALREADY_OCCUPIED') || err.code === 'TABLE_ALREADY_OCCUPIED') {
        setSubmitError('This table is currently occupied by another customer. Please contact our staff for assistance.');
      } else {
        setSubmitError(err.message || 'Unable to place order. Please try again.');
      }
    }
  };

  return (
    <>
      {/* Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 p-3 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 max-w-lg mx-auto shadow-2xl">
        <button
          onClick={() => setIsOpen(true)}
          className="w-full py-3.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white font-extrabold text-sm transition cursor-pointer shadow-lg flex items-center justify-between gap-3 border border-rose-500"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center font-mono font-black text-xs">
              {totalCount}
            </div>
            <div className="text-left leading-tight">
              <span className="block text-xs uppercase text-rose-100 font-bold tracking-wider">
                Table {tableId} Cart
              </span>
              <span className="text-base font-black font-mono">₹{subtotal}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 uppercase tracking-wider font-black text-xs">
            <span>View Cart</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Cart Drawer / Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 backdrop-blur-xs p-0 sm:p-4 animate-fade-in">
          <div
            className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shrink-0">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-black text-base leading-tight">Your Order Cart</h2>
                  <p className="text-[11px] text-rose-400 font-mono font-extrabold uppercase tracking-wider">
                    Batchelor's Cafe • Table {tableId}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Notice */}
            {submitError && (
              <div className="mx-4 mt-3 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Cart Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
                <span>Selected Items ({totalCount})</span>
                <button
                  onClick={onClearCart}
                  className="text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer font-sans normal-case"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Cart</span>
                </button>
              </div>

              {/* Items List */}
              <div className="space-y-2.5">
                {cartList.map(({ product, quantity, totalPrice }) => (
                  <div
                    key={product.id}
                    className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs text-slate-900 leading-snug">
                        {product.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {quantity} × ₹{product.price} = <strong className="text-slate-800">₹{totalPrice}</strong>
                      </p>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl p-1 shadow-2xs">
                      <button
                        onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono font-extrabold text-xs min-w-[16px] text-center text-slate-900">
                        {quantity}
                      </span>
                      <button
                        onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Customer Details Form (MANDATORY NAME & PHONE) */}
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider font-mono">
                    Customer Details
                  </h4>
                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                    * Required for Order
                  </span>
                </div>

                <div className="space-y-2.5">
                  {/* Customer Name */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-rose-600" />
                      <span>Full Name</span>
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => {
                        setCustomerName(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      onBlur={() => setTouchedFields((prev) => ({ ...prev, name: true }))}
                      placeholder="Enter your name"
                      className={`w-full p-2.5 bg-slate-50 border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 ${
                        touchedFields.name && !isNameValid
                          ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500 text-rose-900'
                          : 'border-slate-300 focus:ring-slate-800 text-slate-900'
                      }`}
                    />
                    {touchedFields.name && !isNameValid && (
                      <p className="text-[10px] text-rose-600 mt-1 font-semibold">
                        Customer name is required (min 2 characters).
                      </p>
                    )}
                  </div>

                  {/* Customer Mobile Number */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-rose-600" />
                      <span>Mobile Number</span>
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (submitError) setSubmitError(null);
                      }}
                      onBlur={() => setTouchedFields((prev) => ({ ...prev, phone: true }))}
                      placeholder="10-digit mobile number"
                      maxLength={14}
                      className={`w-full p-2.5 bg-slate-50 border rounded-xl text-xs font-mono font-medium focus:outline-none focus:ring-2 ${
                        touchedFields.phone && !isPhoneValid
                          ? 'border-rose-400 bg-rose-50/50 focus:ring-rose-500 text-rose-900'
                          : 'border-slate-300 focus:ring-slate-800 text-slate-900'
                      }`}
                    />
                    {touchedFields.phone && !isPhoneValid && (
                      <p className="text-[10px] text-rose-600 mt-1 font-semibold">
                        Valid 10-digit mobile number is required.
                      </p>
                    )}
                  </div>

                  {/* Cooking Instructions (Optional) */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                      <span>Cooking Instructions (Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={specialInstructions}
                      onChange={(e) => setSpecialInstructions(e.target.value)}
                      placeholder="e.g., Less spicy, extra cheese, no onions..."
                      className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-slate-800 font-medium text-slate-900"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Total & Place Order Button */}
            <div className="p-4 bg-slate-900 text-white border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400 font-medium">TOTAL AMOUNT</span>
                <span className="font-black text-xl font-mono text-white">₹{subtotal}</span>
              </div>

              <button
                onClick={handlePlaceOrder}
                disabled={isSubmitting || cartList.length === 0}
                className={`w-full py-3.5 px-4 rounded-2xl font-black text-sm uppercase tracking-wider transition shadow-lg flex items-center justify-center gap-2 cursor-pointer border ${
                  isSubmitting || cartList.length === 0
                    ? 'bg-slate-700 text-slate-400 border-slate-600 cursor-not-allowed'
                    : 'bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white border-rose-500'
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>PLACING ORDER...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-rose-200" />
                    <span>PLACE ORDER (₹{subtotal})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
