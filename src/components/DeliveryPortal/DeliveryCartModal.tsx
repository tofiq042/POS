import React, { useState } from 'react';
import { Product } from '../../types/productTypes';
import { DeliveryAddress, DeliveryCustomerInfo } from '../../types/deliveryOrderTypes';
import { getHomeDeliveryPrice, calculateDeliveryCartTotals } from '../../utils/deliveryPricing';
import { ProductImage } from '../ProductImage';
import {
  ShoppingBag,
  X,
  Plus,
  Minus,
  Trash2,
  MapPin,
  Tag,
  ShieldCheck,
  Truck,
  AlertCircle,
  Sparkles,
  Info,
  CheckCircle2,
  User,
  Phone,
  Home,
} from 'lucide-react';

interface DeliveryCartModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: Record<string, number>; // productId -> quantity
  productsMap: Map<string, Product>;
  onUpdateQuantity: (productId: string, newQty: number) => void;
  onClearCart: () => void;
}

export const DeliveryCartModal: React.FC<DeliveryCartModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  productsMap,
  onUpdateQuantity,
  onClearCart,
}) => {
  const [isAddressFormOpen, setIsAddressFormOpen] = useState<boolean>(false);
  const [address, setAddress] = useState<DeliveryAddress>({
    fullName: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    landmark: '',
    area: 'Bharuch City',
    city: 'Bharuch',
    pincode: '392001',
  });

  const [couponCode, setCouponCode] = useState<string>('');
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [showCheckoutNotice, setShowCheckoutNotice] = useState<boolean>(false);

  if (!isOpen) return null;

  // Build cart item list
  const activeItems = Object.entries(cartItems)
    .map(([productId, qty]) => {
      const product = productsMap.get(productId);
      if (!product || qty <= 0) return null;
      const unitPrice = getHomeDeliveryPrice(product);
      return {
        product,
        quantity: qty,
        unitPrice,
        lineTotal: unitPrice * qty,
      };
    })
    .filter(Boolean) as {
    product: Product;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];

  const totals = calculateDeliveryCartTotals(activeItems);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCouponMessage('Offers & discount coupons will be available in Phase 2 with Cashfree checkout.');
  };

  const handleProceedToCheckout = () => {
    setShowCheckoutNotice(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans animate-in fade-in duration-200">
      <div
        className="bg-slate-900 border-t sm:border border-slate-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center font-bold">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white leading-tight">
                Home Delivery Cart
              </h2>
              <span className="text-[11px] font-mono text-amber-400 font-bold">
                {totals.totalItemCount} {totals.totalItemCount === 1 ? 'item' : 'items'} • ₹{totals.subtotal}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeItems.length > 0 && (
              <button
                onClick={onClearCart}
                className="text-[11px] font-bold text-slate-400 hover:text-rose-400 px-2 py-1 rounded-lg hover:bg-slate-800 transition cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {activeItems.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-slate-800/80 text-slate-500 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-sm font-bold text-white">Your delivery cart is empty</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Explore Batchelor's Cafe menu and add delicious food items to your home delivery order.
              </p>
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition cursor-pointer"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <>
              {/* Rapido Delivery Partner Model Notice */}
              <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-3.5 space-y-2 text-amber-200">
                <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                  <Truck className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>DELIVERY INFORMATION (RAPIDO)</span>
                </div>
                <div className="text-[11px] space-y-1 text-amber-100/90 leading-relaxed font-sans">
                  <p>• Food orders are prepaid online.</p>
                  <p>• Delivery is arranged separately through <strong>Rapido</strong>.</p>
                  <p>• Delivery charges are <strong>NOT included in your cafe food bill</strong> and must be paid directly to the delivery partner upon arrival.</p>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2.5">
                <span className="text-[11px] font-extrabold uppercase font-mono tracking-wider text-slate-400 block">
                  Order Items ({activeItems.length})
                </span>

                <div className="divide-y divide-slate-800/80 rounded-2xl bg-slate-850/60 border border-slate-800 overflow-hidden">
                  {activeItems.map(({ product, quantity, unitPrice, lineTotal }) => (
                    <div key={product.id} className="p-3 flex items-center gap-3">
                      {/* Thumbnail Image */}
                      <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700/60">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          category={product.category}
                          variant="thumbnail"
                        />
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-3 h-3 rounded-xs border flex items-center justify-center shrink-0 ${
                              product.isVeg ? 'border-emerald-500' : 'border-rose-500'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                product.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                          </span>
                          <h4 className="text-xs font-extrabold text-white truncate">
                            {product.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] font-bold text-amber-400 font-mono">
                            ₹{unitPrice}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            × {quantity} = <strong className="text-white">₹{lineTotal}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center bg-slate-900 border border-slate-750 rounded-xl p-1 shrink-0">
                        <button
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition cursor-pointer"
                          title="Decrease"
                        >
                          {quantity === 1 ? (
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          ) : (
                            <Minus className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span className="w-8 text-center text-xs font-mono font-bold text-white">
                          {quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          className="w-7 h-7 rounded-lg bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition cursor-pointer"
                          title="Increase"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Offers / Coupon Section (Phase 1 Foundation) */}
              <div className="bg-slate-850/60 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                    <Tag className="w-4 h-4 text-rose-400" />
                    <span>Apply Cafe Coupon</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                    Phase 1 Foundation
                  </span>
                </div>

                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter Coupon Code (e.g. CAFE50)"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 font-mono uppercase"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer"
                  >
                    Apply
                  </button>
                </form>

                {couponMessage && (
                  <p className="text-[11px] text-amber-300 font-mono flex items-center gap-1.5 pt-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{couponMessage}</span>
                  </p>
                )}
              </div>

              {/* Delivery Address Preview / Structure (Phase 1 Foundation) */}
              <div className="bg-slate-850/60 border border-slate-800 rounded-2xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    <span>Delivery Address (Bharuch)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddressFormOpen(!isAddressFormOpen)}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-bold cursor-pointer"
                  >
                    {isAddressFormOpen ? 'Hide' : address.fullName ? 'Edit Address' : '+ Add Address'}
                  </button>
                </div>

                {address.fullName ? (
                  <div className="text-xs text-slate-300 space-y-0.5 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
                    <div className="font-bold text-white flex items-center justify-between">
                      <span>{address.fullName}</span>
                      <span className="font-mono text-slate-400">{address.phone}</span>
                    </div>
                    <p className="text-slate-400">{address.addressLine1} {address.addressLine2}</p>
                    <p className="text-slate-500 text-[11px] font-mono">
                      {address.landmark ? `${address.landmark}, ` : ''}{address.area}, {address.city} - {address.pincode}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    No address saved yet. You can provide delivery location during online checkout.
                  </p>
                )}

                {isAddressFormOpen && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 block">Full Name</label>
                        <input
                          type="text"
                          value={address.fullName}
                          onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                          placeholder="e.g. Rahul Sharma"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-emerald-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 block">Phone Number</label>
                        <input
                          type="tel"
                          value={address.phone}
                          onChange={(e) => setAddress({ ...address, phone: e.target.value })}
                          placeholder="10-digit mobile number"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-emerald-500 font-mono"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400 block">Flat / House / Building Address</label>
                      <input
                        type="text"
                        value={address.addressLine1}
                        onChange={(e) => setAddress({ ...address, addressLine1: e.target.value })}
                        placeholder="House / Flat / Street Name"
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 block">Landmark (Optional)</label>
                        <input
                          type="text"
                          value={address.landmark}
                          onChange={(e) => setAddress({ ...address, landmark: e.target.value })}
                          placeholder="Near landmark"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-emerald-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 block">Area / Locality</label>
                        <input
                          type="text"
                          value={address.area}
                          onChange={(e) => setAddress({ ...address, area: e.target.value })}
                          placeholder="e.g. Zadeshwar Road"
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-hidden focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bill Details */}
              <div className="bg-slate-850/60 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <span className="text-[11px] font-extrabold uppercase font-mono tracking-wider text-slate-400 block">
                  Bill Summary
                </span>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Food Subtotal ({totals.totalItemCount} items)</span>
                    <span className="font-mono font-bold text-white">₹{totals.subtotal}</span>
                  </div>

                  <div className="flex justify-between text-slate-400">
                    <span>Discount</span>
                    <span className="font-mono">₹{totals.discountAmount}</span>
                  </div>

                  <div className="flex justify-between text-amber-300 py-1 border-y border-slate-800/80">
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      <span>Delivery Charge</span>
                    </span>
                    <span className="text-[11px] font-bold font-mono">Pay directly to Rapido</span>
                  </div>

                  <div className="flex justify-between items-baseline pt-1 text-sm font-black text-white">
                    <span>TOTAL FOOD PAYMENT</span>
                    <span className="text-base font-mono text-amber-400">₹{totals.totalFoodPayment}</span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 font-mono text-center pt-1">
                  Delivery charges are payable separately to the delivery partner.
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Checkout Bar */}
        {activeItems.length > 0 && (
          <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-slate-400 block">Total Food Bill</span>
                <span className="text-xl font-black text-amber-400 font-mono leading-none">
                  ₹{totals.totalFoodPayment}
                </span>
              </div>

              <button
                onClick={handleProceedToCheckout}
                className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider transition cursor-pointer shadow-lg flex items-center gap-2"
              >
                <span>Proceed to Pay</span>
                <ShieldCheck className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>ONLINE PREPAID ORDERS ONLY • NO COD</span>
            </div>
          </div>
        )}
      </div>

      {/* Phase 1 Informational Notice Modal */}
      {showCheckoutNotice && (
        <div className="fixed inset-0 z-60 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-white">
                Phase 1 Portal Foundation
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Home Delivery menu pricing and cart foundation are active. Online prepaid payments via <strong>Cashfree</strong> will be integrated in Phase 2.
              </p>
            </div>

            <div className="bg-slate-800/80 p-3.5 rounded-2xl text-left text-xs space-y-1.5 border border-slate-700">
              <div className="font-bold text-amber-300 flex items-center gap-1.5">
                <Truck className="w-4 h-4" />
                <span>Prepaid & Rapido Model:</span>
              </div>
              <p className="text-[11px] text-slate-300">
                • Food bill: ₹{totals.totalFoodPayment} (Prepaid online via Cashfree in Phase 2)
              </p>
              <p className="text-[11px] text-slate-300">
                • Delivery: Paid directly to Rapido rider upon arrival.
              </p>
            </div>

            <button
              onClick={() => setShowCheckoutNotice(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition cursor-pointer"
            >
              Back to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
