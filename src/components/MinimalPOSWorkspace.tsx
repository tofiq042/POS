import React, { useState, useEffect, useRef } from 'react';
import { TableBill, CartItem as CartItemType, PaymentMethodType } from '../types/billingTypes';
import { MENU_ITEMS, MenuItem, getItemImage } from '../data/menuData';
import { ProductImage } from './ProductImage';
import { subscribeProducts } from '../services/productService';
import { Product } from '../types/productTypes';
import { PrintPreview } from './PrintPreview';
import { KotPreview } from './KotPreview';
import { PrinterSettingsModal } from './PrinterSettingsModal';
import { printThermalInvoice, printThermalKot } from '../utils/printUtils';
import { getStoredLogo, saveStoredLogo, removeStoredLogo, validateLogoFile } from '../utils/logoStorage';
import { subscribePrinterStatus } from '../services/thermalPrinterService';
import { redeemCoupon } from '../services/couponService';
import {
  Search,
  Receipt,
  Plus,
  Minus,
  Edit3,
  Save,
  Printer,
  ChefHat,
  User,
  Users,
  Phone,
  CreditCard,
  Wallet,
  X,
  Coffee,
  GlassWater,
  Beef,
  Pizza as PizzaIcon,
  Sandwich,
  Milk,
  IceCream,
  UtensilsCrossed,
  Utensils,
  Cookie,
  CupSoda,
  Sparkles,
  RotateCcw,
  Banknote,
  CheckCircle2,
  Image as ImageIcon,
  Upload,
  Trash2,
  Eye,
  ArrowLeft,
  Clock,
  Tag,
  AlertCircle,
  Flame,
  ShoppingBag,
} from 'lucide-react';

interface MinimalPOSWorkspaceProps {
  tables: Record<number, TableBill>;
  activeTableId: number;
  onSelectTable: (tableId: number) => void;
  onNavigateToLiveOrders?: () => void;
  onBackToFloorPlan?: () => void;
  onSaveBill: (updatedBill: TableBill) => void;
  onSettleBill: (updatedBill: TableBill, cashAdded: number, upiAdded: number) => void;
  onClearTable: (tableId: number) => void;
  onReassignTable?: (fromTableId: number, toTableId: number, billPayload: TableBill) => void;
}

export const MinimalPOSWorkspace: React.FC<MinimalPOSWorkspaceProps> = ({
  tables,
  activeTableId,
  onSelectTable,
  onNavigateToLiveOrders,
  onBackToFloorPlan,
  onSaveBill,
  onSettleBill,
  onClearTable,
  onReassignTable,
}) => {
  const currentBill = tables[activeTableId] || {
    tableId: activeTableId,
    tableName: activeTableId === 0 ? 'TAKEAWAY' : `Table ${activeTableId}`,
    orderType: activeTableId === 0 ? 'TAKEAWAY' : 'DINE_IN',
    billNo: 1000 + activeTableId,
    tokenNo: activeTableId,
    customerName: '',
    customerPhone: '',
    cashierName: 'Jelly Grande',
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
      isSettled: false,
    },
    createdAt: new Date().toLocaleTimeString(),
    updatedAt: new Date().toLocaleTimeString(),
    isSaved: false,
  };

  // State
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(currentBill.customerName || '');
  const [customerPhone, setCustomerPhone] = useState<string>(currentBill.customerPhone || '');
  const [cashierName, setCashierName] = useState<string>(currentBill.cashierName || 'Jelly Grande');
  const [items, setItems] = useState<CartItemType[]>(currentBill.items || []);
  const [discount, setDiscount] = useState<number>(currentBill.discount || 0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>(currentBill.payment?.method || 'CASH');

  // Coupon Redemption State (Fresher Party Promotion)
  const [couponCode, setCouponCode] = useState<string>('');
  const [isRedeemingCoupon, setIsRedeemingCoupon] = useState<boolean>(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    offer_type: string;
    fullName: string;
  } | null>(null);

  // Payment inputs
  const [cashTendered, setCashTendered] = useState<string>('');
  const [upiRefNo, setUpiRefNo] = useState<string>('');
  const [partCash, setPartCash] = useState<string>('');
  const [partUpi, setPartUpi] = useState<string>('');

  // Modals state
  const [showReceiptPreview, setShowReceiptPreview] = useState<boolean>(false);
  const [showKotPreview, setShowKotPreview] = useState<boolean>(false);
  const [showLogoModal, setShowLogoModal] = useState<boolean>(false);
  const [showPrinterModal, setShowPrinterModal] = useState<boolean>(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState<boolean>(false);
  const [isPrinterConnected, setIsPrinterConnected] = useState<boolean>(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(getStoredLogo());
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribePrinterStatus((st) => {
      setIsPrinterConnected(st.connected);
    });
    return () => unsub();
  }, []);

  // Live ticker for table occupancy timer
  const [nowTick, setNowTick] = useState<number>(Date.now());
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTick(Date.now());
    }, 1000); // 1s tick for live HH:MM:SS format
    return () => clearInterval(interval);
  }, []);

  // Helper to format table occupancy time in HH:MM:SS format
  const getOccupancyText = (occupiedAt?: string) => {
    if (!occupiedAt) return '';
    const startTime = new Date(occupiedAt).getTime();
    if (isNaN(startTime) || startTime <= 0) return '';
    const diffMs = Math.max(0, nowTick - startTime);
    const totalSeconds = Math.floor(diffMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  };

  // Active Note edit state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteInputText, setNoteInputText] = useState<string>('');

  // Sync state when activeTableId changes & Auto-Focus Search Box
  useEffect(() => {
    const bill = tables[activeTableId];
    if (bill) {
      setCustomerName(bill.customerName || '');
      setCustomerPhone(bill.customerPhone || '');
      setCashierName(bill.cashierName || 'Jelly Grande');
      setItems(bill.items || []);
      setDiscount(bill.discount || 0);
      setPaymentMethod(bill.payment?.method || 'CASH');
      setCashTendered('');
      setUpiRefNo('');
      setPartCash(bill.payment?.cashAmount ? bill.payment.cashAmount.toString() : '');
      setPartUpi(bill.payment?.upiAmount ? bill.payment.upiAmount.toString() : '');
      setCouponCode('');
      setCouponError(null);
      setCouponSuccess(null);
      setAppliedCoupon(null);
    }

    // Auto focus & highlight item search box when billing screen loads or table changes
    setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
        searchInputRef.current.select();
      }
    }, 50);
  }, [activeTableId, tables]);

  // Recalculate totals
  const subTotal = items.reduce((sum, i) => sum + i.total, 0);
  const grandTotal = Math.max(0, subTotal - discount);

  const formatINR = (val: number) => `₹${(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Default Cash Tendered & Part Payment Sync
  useEffect(() => {
    if (!cashTendered || parseFloat(cashTendered) < grandTotal) {
      setCashTendered(grandTotal.toString());
    }
    if (paymentMethod === 'PART_PAYMENT' && !partCash && !partUpi) {
      const half = Math.round(grandTotal / 2);
      setPartCash(half.toString());
      setPartUpi((grandTotal - half).toString());
    }
  }, [grandTotal, paymentMethod]);

  // Dynamic products subscription
  const [menuProducts, setMenuProducts] = useState<Product[]>([]);
  useEffect(() => {
    const unsub = subscribeProducts('batchelors_cafe', (prods) => {
      setMenuProducts(prods);
    });
    return () => unsub();
  }, []);

  const activeMenuItems: (MenuItem | Product)[] = menuProducts.length > 0 ? menuProducts : MENU_ITEMS;

  // Extract dynamic categories from menu
  const categories = ['All', ...Array.from(new Set(activeMenuItems.map((item) => item.category)))];

  const getCategoryIcon = (cat: string) => {
    const catLower = cat.toLowerCase();
    if (catLower.includes('cold coffee')) return <Coffee className="w-3.5 h-3.5 text-amber-700" />;
    if (catLower.includes('hot coffee')) return <Coffee className="w-3.5 h-3.5 text-amber-900" />;
    if (catLower.includes('coffee')) return <Coffee className="w-3.5 h-3.5 text-amber-800" />;
    if (catLower.includes('mojito') || catLower.includes('mocktail')) return <GlassWater className="w-3.5 h-3.5 text-teal-600" />;
    if (catLower.includes('burger')) return <Beef className="w-3.5 h-3.5 text-amber-600" />;
    if (catLower.includes('pizza')) return <PizzaIcon className="w-3.5 h-3.5 text-rose-600" />;
    if (catLower.includes('sandwich')) return <Sandwich className="w-3.5 h-3.5 text-emerald-600" />;
    if (catLower.includes('maggie') || catLower.includes('noodle')) return <Utensils className="w-3.5 h-3.5 text-yellow-600" />;
    if (catLower.includes('fries') || catLower.includes('snack')) return <Cookie className="w-3.5 h-3.5 text-amber-500" />;
    if (catLower.includes('garlic bread') || catLower.includes('bread')) return <Sandwich className="w-3.5 h-3.5 text-amber-700" />;
    if (catLower.includes('shake')) return <Milk className="w-3.5 h-3.5 text-purple-600" />;
    if (catLower.includes('ice cream') || catLower.includes('dessert')) return <IceCream className="w-3.5 h-3.5 text-pink-500" />;
    if (catLower.includes('beverage') || catLower.includes('drink')) return <CupSoda className="w-3.5 h-3.5 text-blue-600" />;
    if (catLower.includes('tea')) return <Coffee className="w-3.5 h-3.5 text-orange-700" />;
    if (catLower.includes('combo') || catLower.includes('deal')) return <Sparkles className="w-3.5 h-3.5 text-indigo-600" />;
    return <UtensilsCrossed className="w-3.5 h-3.5 text-slate-700" />;
  };

  // Filtered Menu Items
  const filteredMenuItems = activeMenuItems.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category.toLowerCase().includes(selectedCategory.toLowerCase());
    const matchesSearch =
      !searchQuery ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.shortCode && item.shortCode.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  // Add Item to Bill
  const handleAddItem = (menuItem: MenuItem | Product) => {
    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.menuItemId === menuItem.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const existing = updated[existingIdx];
        const newQty = existing.qty + 1;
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
          qty: 1,
          total: menuItem.price,
          note: '',
          category: menuItem.category,
        };
        return [...prev, newItem];
      }
    });
  };

  // Item modifications
  const handleUpdateQty = (id: string, newQty: number) => {
    if (newQty <= 0) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, qty: newQty, total: newQty * i.price } : i))
    );
  };

  const handleSaveNote = (id: string) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, note: noteInputText } : i)));
    setEditingNoteId(null);
    setNoteInputText('');
  };

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLogoUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateLogoFile(file);
    if (!validation.valid) {
      setLogoUploadError(validation.error || 'Invalid logo file');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      saveStoredLogo(result);
      setLogoUrl(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    removeStoredLogo();
    setLogoUrl(null);
    if (logoFileInputRef.current) logoFileInputRef.current.value = '';
  };

  // Construct current payload
  const getCurrentBillPayload = (isSettled: boolean = false, paymentObj = currentBill.payment): TableBill => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    const sourceOccupiedAt = currentBill.occupiedAt;
    const computedOccupiedAt = isSettled
      ? undefined
      : items.length > 0
      ? (sourceOccupiedAt || new Date().toISOString())
      : undefined;

    return {
      ...currentBill,
      tableId: activeTableId,
      tableName: activeTableId === 0 ? 'TAKEAWAY' : `Table ${activeTableId}`,
      orderType: activeTableId === 0 ? 'TAKEAWAY' : 'DINE_IN',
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
      isKotSent: currentBill.isKotSent || false,
      isReadyToSettle: isSettled ? false : (currentBill.isReadyToSettle || false),
      occupiedAt: computedOccupiedAt,
    };
  };

  // Save draft bill (manual F1 or button click)
  const handleSave = () => {
    const payload = getCurrentBillPayload(currentBill.payment?.isSettled || false);
    payload.isSaved = true;
    payload.status = items.length > 0 ? 'OCCUPIED' : 'AVAILABLE';
    onSaveBill(payload);
    if (onBackToFloorPlan) {
      onBackToFloorPlan();
    }
  };

  // Clear / Reset Current Active Table
  const handleClearCurrentTable = () => {
    setItems([]);
    setCustomerName('');
    setCustomerPhone('');
    setDiscount(0);
    setCashTendered('');
    setUpiRefNo('');
    setPartCash('');
    setPartUpi('');
    setCouponCode('');
    setCouponError(null);
    setCouponSuccess(null);
    setAppliedCoupon(null);
    onClearTable(activeTableId);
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
        // Automatically add a "Free Coffee" line item to current order at ₹0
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
        // Calculate 10% discount on pizza items in current order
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
          // If no pizza items in cart yet, apply 10% to current bill total as fallback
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
        // Fallback for other / customized offer types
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

  // Direct Print Bill (F2)
  const handlePrintBillDirect = async () => {
    if (items.length === 0) return;
    const payload = getCurrentBillPayload(currentBill.payment?.isSettled || false);
    payload.isSaved = true;
    payload.isReadyToSettle = true;
    payload.status = items.length > 0 ? 'OCCUPIED' : 'AVAILABLE';
    onSaveBill(payload);
    const res = await printThermalInvoice(payload);
    if (res.method === 'escpos' && res.success) {
      setPrintNotice(`⚡ Invoice sent to Thermal Printer (Bill #${payload.billNo || 'Auto'})`);
      setTimeout(() => setPrintNotice(null), 4000);
    } else if (res.message) {
      setPrintNotice(`ℹ️ ${res.message}`);
      setTimeout(() => setPrintNotice(null), 4000);
    }
    if (onBackToFloorPlan) {
      onBackToFloorPlan();
    }
  };

  // Direct Print KOT (F6)
  const handlePrintKotDirect = async () => {
    if (items.length === 0) return;
    const payload = getCurrentBillPayload(currentBill.payment?.isSettled || false);
    payload.isKotSent = true;
    payload.isSaved = true;
    payload.status = 'OCCUPIED';
    onSaveBill(payload);
    const res = await printThermalKot(payload);
    if (res.method === 'escpos' && res.success) {
      setPrintNotice(`⚡ KOT sent to Thermal Printer (Table ${payload.tableId})`);
      setTimeout(() => setPrintNotice(null), 4000);
    } else if (res.message) {
      setPrintNotice(`ℹ️ ${res.message}`);
      setTimeout(() => setPrintNotice(null), 4000);
    }
    if (onBackToFloorPlan) {
      onBackToFloorPlan();
    }
  };

  const [isSettling, setIsSettling] = useState(false);

  // Settle bill payment (F3) - Starts Settlement Process
  const handleSettleNow = async () => {
    if (items.length === 0 || isSettling) return;

    setIsSettling(true);
    try {
      let paymentObj = {
        method: paymentMethod,
        cashAmount: 0,
        upiAmount: 0,
        tenderedCash: 0,
        changeGiven: 0,
        transactionRef: upiRefNo,
        isSettled: true,
        settledAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
      };

      let cashAdded = 0;
      let upiAdded = 0;

      if (paymentMethod === 'CASH') {
        const numTendered = parseFloat(cashTendered) || grandTotal;
        const changeGiven = Math.max(0, numTendered - grandTotal);
        paymentObj.cashAmount = grandTotal;
        paymentObj.tenderedCash = numTendered;
        paymentObj.changeGiven = changeGiven;
        cashAdded = grandTotal;
      } else if (paymentMethod === 'UPI') {
        paymentObj.upiAmount = grandTotal;
        upiAdded = grandTotal;
      } else {
        // PART PAYMENT / Split
        const parsedCash = parseFloat(partCash) || 0;
        const parsedUpi = parseFloat(partUpi) || 0;
        paymentObj.cashAmount = parsedCash;
        paymentObj.upiAmount = parsedUpi;
        cashAdded = parsedCash;
        upiAdded = parsedUpi;
      }

      const payload = getCurrentBillPayload(true, paymentObj);
      payload.isKotSent = false;
      payload.isSaved = false;
      await onSettleBill(payload, cashAdded, upiAdded);
      if (onBackToFloorPlan) {
        onBackToFloorPlan();
      }
    } catch (err: any) {
      console.error('Error during settlement:', err);
    } finally {
      setIsSettling(false);
    }
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1' || e.key === 'f1') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'F2' || e.key === 'f2') {
        e.preventDefault();
        handlePrintBillDirect();
      } else if (e.key === 'F3' || e.key === 'f3') {
        e.preventDefault();
        handleSettleNow();
      } else if (e.key === 'F6' || e.key === 'f6') {
        e.preventDefault();
        handlePrintKotDirect();
      } else if (e.key === 'Escape') {
        if (showReceiptPreview) setShowReceiptPreview(false);
        else if (showKotPreview) setShowKotPreview(false);
        else if (showLogoModal) setShowLogoModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, grandTotal, customerName, customerPhone, paymentMethod, cashTendered, upiRefNo, partCash, partUpi, showReceiptPreview, showKotPreview, showLogoModal]);

  const numTendered = parseFloat(cashTendered) || grandTotal;
  const changeGiven = Math.max(0, numTendered - grandTotal);

  return (
    <div
      className="bg-slate-100 min-h-[calc(100vh-60px)] text-slate-900 p-2 sm:p-4 space-y-3 animate-fadeIn text-[12px] font-bold"
      style={{ fontFamily: 'Calibri, Candara, "Segoe UI", Arial, sans-serif' }}
    >
      {/* Top Header Bar: Fast Table & Takeaway Switcher + Live Orders Link */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          {onBackToFloorPlan && (
            <button
              type="button"
              onClick={onBackToFloorPlan}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs shrink-0"
              title="Return to Cafe Table Floor Plan"
            >
              <Users className="w-4 h-4 text-amber-300" />
              <span>Floor Plan</span>
            </button>
          )}

          {onNavigateToLiveOrders && (
            <button
              type="button"
              onClick={onNavigateToLiveOrders}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs shrink-0"
              title="View all Live Orders"
            >
              <Flame className="w-4 h-4" />
              <span>Live Orders</span>
            </button>
          )}

          {/* Table 1..6 and Takeaway (0) Fast Segmented Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto scrollbar-none">
            {[1, 2, 3, 4, 5, 6].map((tId) => {
              const tableObj = tables[tId];
              const isOccupied = tableObj && tableObj.items && tableObj.items.length > 0 && !tableObj.payment?.isSettled && tableObj.status !== 'PAID';
              const itemCount = tableObj?.items?.reduce((sum, it) => sum + (it.qty || 1), 0) || 0;
              const isSelected = activeTableId === tId;

              return (
                <button
                  key={`tbl-btn-${tId}`}
                  type="button"
                  onClick={() => onSelectTable(tId)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer flex items-center gap-1 shrink-0 ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-2xs font-black ring-1 ring-slate-800'
                      : isOccupied
                      ? 'bg-amber-100 text-amber-950 hover:bg-amber-200 font-extrabold border border-amber-300'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                  title={`Select Table ${tId} ${isOccupied ? `(${itemCount} items)` : '(Available)'}`}
                >
                  {isOccupied && !isSelected && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                  )}
                  <span>T{tId}</span>
                  {isOccupied && (
                    <span className={`text-[10px] px-1 py-0.2 rounded font-mono ${isSelected ? 'bg-rose-600 text-white' : 'bg-amber-200 text-amber-950 font-black'}`}>
                      {itemCount}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Takeaway Button (Table 0) */}
            {(() => {
              const takeawayObj = tables[0];
              const isTakeawayOccupied = takeawayObj && takeawayObj.items && takeawayObj.items.length > 0 && !takeawayObj.payment?.isSettled && takeawayObj.status !== 'PAID';
              const takeawayCount = takeawayObj?.items?.reduce((sum, it) => sum + (it.qty || 1), 0) || 0;
              const isTakeawaySelected = activeTableId === 0;

              return (
                <button
                  type="button"
                  onClick={() => onSelectTable(0)}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    isTakeawaySelected
                      ? 'bg-amber-600 text-white shadow-2xs font-black ring-1 ring-amber-700'
                      : isTakeawayOccupied
                      ? 'bg-amber-100 text-amber-950 hover:bg-amber-200 font-extrabold border border-amber-300'
                      : 'bg-white text-slate-700 hover:bg-slate-200'
                  }`}
                  title="Select Takeaway / Parcel Order"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Takeaway</span>
                  {isTakeawayOccupied && (
                    <span className={`text-[10px] px-1 py-0.2 rounded font-mono ${isTakeawaySelected ? 'bg-slate-900 text-white' : 'bg-amber-200 text-amber-950 font-black'}`}>
                      {takeawayCount}
                    </span>
                  )}
                </button>
              );
            })()}
          </div>

          {/* Active Order Label */}
          <div className="flex items-center gap-2">
            {activeTableId === 0 ? (
              <span className="text-sm font-black text-amber-950 font-mono uppercase bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-300 flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
                <span>TAKEAWAY ORDER</span>
              </span>
            ) : (
              <span className="text-sm font-black text-slate-900 font-mono uppercase bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200">
                TABLE {activeTableId}
              </span>
            )}

            {currentBill.occupiedAt && (
              <span className="text-[11px] font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-600" />
                <span>{getOccupancyText(currentBill.occupiedAt)}</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono ml-auto">
          <span className="text-slate-500 font-bold">
            {currentBill.billNo ? `Bill #${currentBill.billNo}` : 'Draft'} • Token #{currentBill.tokenNo || '---'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-extrabold text-slate-900">
            {items.length} {items.length === 1 ? 'Item' : 'Items'} ({formatINR(grandTotal)})
          </span>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT 7-8 COLS: Menu Categories + Items Grid */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col md:flex-row gap-3">
          {/* VERTICAL CATEGORIES LIST SIDEBAR */}
          <div className="w-full md:w-48 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs shrink-0 flex md:flex-col gap-1 overflow-x-auto md:overflow-x-visible scrollbar-none">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-mono px-2 py-1 hidden md:block">
              Categories ({categories.length - 1})
            </span>
            {categories.map((cat) => {
              const isActive = selectedCategory === cat;
              const itemCount = MENU_ITEMS.filter(
                (m) => cat === 'All' || m.category.toLowerCase().includes(cat.toLowerCase())
              ).length;

              return (
                <button
                  key={`cat-${cat}`}
                  onClick={() => setSelectedCategory(cat)}
                  className={`p-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 shrink-0 ${
                    isActive
                      ? 'bg-rose-600 text-white border-rose-700 font-black shadow-2xs ring-1 ring-rose-500'
                      : 'bg-slate-50 text-slate-800 hover:bg-slate-100 border-slate-200 font-bold'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`p-1 rounded-lg ${isActive ? 'bg-white/20 text-white' : 'bg-white border border-slate-200'}`}>
                      {getCategoryIcon(cat)}
                    </span>
                    <span className="truncate text-[12px] font-bold">{cat}</span>
                  </div>
                  <span
                    className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md ${
                      isActive ? 'bg-white text-rose-950 font-black' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {itemCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* MENU ITEMS GRID CONTENT */}
          <div className="flex-1 space-y-2.5 min-w-0">
            {/* Search Bar - Consistent rounded-xl Shape */}
            <div className="bg-white rounded-xl p-2 border border-slate-200/90 shadow-2xs focus-within:ring-2 focus-within:ring-rose-500/40 focus-within:border-rose-600 transition-all flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 px-2">
                <Search className="w-4 h-4 text-rose-600 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search item name or code... (Auto-focused)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-transparent text-[13px] font-extrabold text-slate-900 focus:outline-none placeholder:text-slate-400 font-mono"
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Category Title & Count */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-1 px-1">
              <h3 className="text-[15px] font-black text-slate-900 tracking-tight">
                {selectedCategory === 'All' ? 'All Menu Items' : selectedCategory}
              </h3>
              <span className="text-[11px] font-bold text-slate-500 font-mono">
                {filteredMenuItems.length} Items Available
              </span>
            </div>

            {/* 3 Products per Row Grid - Clean Uniform Cards with High-Res Images */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-3 gap-3.5">
              {filteredMenuItems.map((menuItem) => {
                const imageSrc = ('imageUrl' in menuItem && menuItem.imageUrl) || ('image' in menuItem && menuItem.image) || getItemImage(menuItem);

                return (
                  <div
                    key={menuItem.id}
                    onClick={() => handleAddItem(menuItem)}
                    className="aspect-square bg-white rounded-xl p-2.5 border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-slate-300 transition-all duration-200 flex flex-col justify-between group cursor-pointer active:scale-98 relative overflow-hidden"
                  >
                    {/* Square Image Container with Consistent Corners */}
                    <div className="w-full flex-1 rounded-lg overflow-hidden bg-slate-100 relative shadow-2xs mb-2">
                      <ProductImage
                        src={imageSrc}
                        alt={menuItem.name}
                        category={menuItem.category}
                        variant="pos"
                      />
                      {/* Clear Veg/Non-Veg Label Badge */}
                      <span
                        className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-extrabold font-mono tracking-tight shadow-xs ${
                          menuItem.isVeg
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300/90'
                            : 'bg-rose-50 text-rose-800 border border-rose-300/90'
                        }`}
                        title={menuItem.isVeg ? 'Vegetarian Item' : 'Non-Vegetarian Item'}
                      >
                        {menuItem.isVeg ? 'VEG' : 'NON-VEG'}
                      </span>
                    </div>

                    {/* Item Details */}
                    <div className="space-y-1 px-0.5">
                      <h4 className="font-extrabold text-[13px] sm:text-[14px] text-slate-900 line-clamp-1 leading-snug group-hover:text-rose-600 transition">
                        {menuItem.name}
                      </h4>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-[13px] sm:text-[14px] font-black text-slate-900 font-mono tracking-tight">
                          {formatINR(menuItem.price)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddItem(menuItem);
                          }}
                          className="text-[11px] bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-3 py-1 rounded-lg transition-colors shadow-2xs flex items-center gap-1 active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT 4-5 COLS: Order Billing Cart */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-2.5 sticky top-2">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-md space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-black text-slate-900 tracking-tight">
                    Table {activeTableId} Order
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsReassignModalOpen(true)}
                    title="Change / Reassign Table Number for this order"
                    className="px-2 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 transition flex items-center gap-1 cursor-pointer border border-rose-200 text-[11px] font-extrabold"
                  >
                    <Edit3 className="w-3 h-3 text-rose-600" />
                    <span>Change Table</span>
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 font-mono font-bold">
                  Bill #{currentBill.billNo > 0 ? currentBill.billNo : 'Auto'}
                </span>
              </div>

              {items.length > 0 && (
                <button
                  onClick={() => setItems([])}
                  className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-2 gap-2 text-[12px]">
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Customer Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-transparent font-bold text-slate-900 focus:outline-none text-[12px]"
                />
              </div>

              <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Phone No."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-transparent font-bold text-slate-900 focus:outline-none font-mono text-[12px]"
                />
              </div>
            </div>

            {/* Cart Items List */}
            {items.length === 0 ? (
              <div className="py-8 text-center text-slate-400 space-y-1 border-2 border-dashed border-slate-200 rounded-xl">
                <Receipt className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="text-[12px] font-bold text-slate-600">Table {activeTableId} bill is empty.</p>
                <p className="text-[10px] text-slate-400">Click any food item on the left to add.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {items.map((it) => {
                  const menuItemObj = activeMenuItems.find((m) => m.id === it.menuItemId);
                  const imageSrc = menuItemObj ? (('imageUrl' in menuItemObj && menuItemObj.imageUrl) || ('image' in menuItemObj && menuItemObj.image) || getItemImage(menuItemObj)) : '';

                  return (
                    <div
                      key={it.id}
                      className="p-2 bg-slate-50 rounded-xl border border-slate-200 space-y-1 hover:bg-slate-100 transition"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-slate-200">
                          <ProductImage
                            src={imageSrc}
                            alt={it.name}
                            category={it.category}
                            variant="thumbnail"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-extrabold text-[12px] text-slate-900 truncate">{it.name}</h4>
                          <span className="text-[11px] font-black text-slate-900 font-mono">
                            {formatINR(it.price)}
                          </span>
                        </div>

                        {/* Qty Stepper */}
                        <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(it.id, it.qty - 1)}
                            className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-mono font-black text-[12px] text-slate-900">
                            x{it.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateQty(it.id, it.qty + 1)}
                            className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 transition"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      {/* Notes & Subtotal */}
                      <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500 pt-1 border-t border-slate-200/60">
                        {editingNoteId === it.id ? (
                          <div className="flex items-center gap-1 w-full">
                            <input
                              type="text"
                              value={noteInputText}
                              onChange={(e) => setNoteInputText(e.target.value)}
                              placeholder="Special note..."
                              className="w-full bg-white border border-slate-300 rounded px-2 py-0.5 text-[10px] text-slate-900 focus:outline-none"
                            />
                            <button
                              onClick={() => handleSaveNote(it.id)}
                              className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingNoteId(it.id);
                              setNoteInputText(it.note || '');
                            }}
                            className="hover:text-slate-900 flex items-center gap-1 bg-white px-1.5 py-0.5 rounded border border-slate-200"
                          >
                            <Edit3 className="w-3 h-3 text-amber-600" />
                            <span>{it.note || 'Notes ✏️'}</span>
                          </button>
                        )}

                        <span className="font-mono font-black text-[12px] text-slate-900 ml-auto">
                          {formatINR(it.total)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bill Calculations */}
            <div className="space-y-2 pt-2 border-t border-slate-200 text-[12px] font-bold">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono text-slate-900">{formatINR(subTotal)}</span>
              </div>

              {/* Coupon Code Redemption Input (Fresher Party Promotion) */}
              <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 text-slate-700 shrink-0">
                    <Tag className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span className="text-[11px] font-bold">Coupon Code</span>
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

                {/* Inline Coupon Error Notification */}
                {couponError && (
                  <div className="flex items-center gap-1.5 text-rose-700 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 text-[11px] font-bold animate-fadeIn">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                    <span className="truncate">{couponError}</span>
                  </div>
                )}

                {/* Inline Coupon Confirmation Notification */}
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

              <div className="flex justify-between items-center text-slate-600">
                <span>Discount (₹)</span>
                <input
                  type="number"
                  min="0"
                  max={subTotal}
                  value={discount || ''}
                  onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                  placeholder="0"
                  className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 text-right font-mono font-black text-rose-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-between items-center text-[15px] font-black text-slate-900 border-t border-slate-200 pt-1.5 font-mono">
                <span className="font-sans text-[13px] text-slate-900">Total Payable</span>
                <span className="text-indigo-900">{formatINR(grandTotal)}</span>
              </div>
            </div>

            {/* Payment Method Selector (CASH, UPI, PART PAYMENT) */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <span className="text-[12px] font-black text-slate-900 block font-sans">Payment Method</span>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-0.5 ${
                    paymentMethod === 'CASH'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-1 ring-rose-500 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span className="text-[11px] font-bold">Cash</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('UPI')}
                  className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-0.5 ${
                    paymentMethod === 'UPI'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-1 ring-rose-500 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Wallet className="w-4 h-4 text-purple-600" />
                  <span className="text-[11px] font-bold">UPI</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('PART_PAYMENT')}
                  className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer flex flex-col items-center gap-0.5 ${
                    paymentMethod === 'PART_PAYMENT'
                      ? 'bg-rose-50 border-rose-600 text-rose-950 ring-1 ring-rose-500 font-black'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-rose-600" />
                  <span className="text-[11px] font-bold">Part Pay</span>
                </button>
              </div>

              {/* Payment Details Inputs */}
              {paymentMethod === 'CASH' && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5 text-[12px]">
                  <div className="flex justify-between font-bold text-slate-900 items-center">
                    <span>Cash Tendered:</span>
                    <input
                      type="number"
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-24 bg-white border border-slate-300 rounded-lg px-2 py-1 text-right font-mono font-black text-slate-900 focus:ring-2 focus:ring-rose-500/40 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700 pt-1 border-t border-slate-200">
                    <span>Change Return:</span>
                    <span className="font-mono font-black">{formatINR(changeGiven)}</span>
                  </div>
                </div>
              )}

              {paymentMethod === 'UPI' && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[12px] space-y-1">
                  <label className="font-bold text-slate-800 block text-[11px]">UPI Ref / Transaction No:</label>
                  <input
                    type="text"
                    placeholder="Enter UPI Ref # (Optional)"
                    value={upiRefNo}
                    onChange={(e) => setUpiRefNo(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1 font-mono font-bold text-slate-900 text-[12px] focus:ring-2 focus:ring-rose-500/40 focus:outline-none"
                  />
                </div>
              )}

              {paymentMethod === 'PART_PAYMENT' && (
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[12px] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">Cash Portion (₹):</span>
                    <input
                      type="number"
                      value={partCash}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setPartCash(e.target.value);
                        setPartUpi(Math.max(0, grandTotal - val).toString());
                      }}
                      className="w-24 bg-white border border-slate-300 rounded-lg px-2 py-1 text-right font-mono font-black text-slate-900 focus:ring-2 focus:ring-rose-500/40 focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">UPI Portion (₹):</span>
                    <input
                      type="number"
                      value={partUpi}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        setPartUpi(e.target.value);
                        setPartCash(Math.max(0, grandTotal - val).toString());
                      }}
                      className="w-24 bg-white border border-slate-300 rounded-lg px-2 py-1 text-right font-mono font-black text-slate-900 focus:ring-2 focus:ring-rose-500/40 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons: Save, Settle, Clear */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 py-3 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[12px] transition cursor-pointer flex items-center justify-center gap-1 shadow-xs"
                >
                  <Save className="w-4 h-4 text-rose-400" />
                  <span>Save (F1)</span>
                </button>

                <button
                  type="button"
                  onClick={handleSettleNow}
                  disabled={items.length === 0 || isSettling}
                  className="flex-1 py-3 px-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[12px] transition cursor-pointer flex items-center justify-center gap-1 disabled:opacity-50 shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSettling ? 'Saving...' : 'Settle (F3)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearCurrentTable}
                  className="py-3 px-3 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 transition cursor-pointer flex items-center justify-center gap-1 font-bold text-[12px]"
                  title="Clear Table Bill"
                >
                  <Trash2 className="w-4 h-4 text-rose-600" />
                  <span>Clear</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={handlePrintBillDirect}
                  disabled={items.length === 0}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 font-bold"
                >
                  <Printer className="w-3.5 h-3.5 text-rose-600" />
                  <span>Print Receipt (F2)</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintKotDirect}
                  disabled={items.length === 0}
                  className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 font-bold"
                >
                  <ChefHat className="w-3.5 h-3.5 text-rose-600" />
                  <span>Print KOT (F6)</span>
                </button>
              </div>

              {/* Print Notice Toast Banner */}
              {printNotice && (
                <div className="bg-emerald-900 text-emerald-100 px-3 py-1.5 rounded-lg text-xs font-bold border border-emerald-700 animate-fadeIn flex items-center justify-between">
                  <span>{printNotice}</span>
                  <button onClick={() => setPrintNotice(null)} className="text-emerald-300 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Print Bridge Hardware Status Bar */}
              <button
                type="button"
                onClick={() => setShowPrinterModal(true)}
                className="w-full py-1.5 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 border border-amber-300 transition text-[11px] font-bold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-amber-600" />
                  <span>Print Bridge: {isPrinterConnected ? 'Online (127.0.0.1:9100)' : 'Offline / Setup'}</span>
                </span>
                <span className={`w-2 h-2 rounded-full ${isPrinterConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Print Receipt Preview */}
      {showReceiptPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 rounded-3xl p-4 max-w-md w-full space-y-3 shadow-2xl relative animate-fadeIn border border-slate-800">
            <button
              onClick={() => setShowReceiptPreview(false)}
              className="absolute top-3 right-3 p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition cursor-pointer z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <PrintPreview
              bill={getCurrentBillPayload(currentBill.payment?.isSettled || false)}
              currentDateStr={new Date().toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            />
          </div>
        </div>
      )}

      {/* Modal KOT Preview */}
      {showKotPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 rounded-3xl p-4 max-w-md w-full space-y-3 shadow-2xl relative animate-fadeIn border border-slate-800">
            <button
              onClick={() => setShowKotPreview(false)}
              className="absolute top-3 right-3 p-2 rounded-xl text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 transition cursor-pointer z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <KotPreview
              bill={getCurrentBillPayload(currentBill.payment?.isSettled || false)}
              currentDateStr={new Date().toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            />
          </div>
        </div>
      )}

      {/* Modal Logo & Receipt Settings */}
      {showLogoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl relative animate-fadeIn">
            <button
              onClick={() => setShowLogoModal(false)}
              className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-900 bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-indigo-600" />
              <h3 className="text-[16px] font-black text-slate-900">Receipt Logo Settings</h3>
            </div>

            <div className="border border-dashed border-slate-300 rounded-2xl p-4 text-center bg-slate-50 space-y-3">
              {logoUrl ? (
                <div className="space-y-3">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs inline-block max-w-xs">
                    <img src={logoUrl} alt="Thermal Logo" className="max-h-24 mx-auto object-contain" />
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => logoFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Change Logo
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-2">
                  <p className="text-[12px] text-slate-600 font-bold">No custom receipt logo uploaded.</p>
                  <button
                    type="button"
                    onClick={() => logoFileInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Cafe Logo
                  </button>
                </div>
              )}

              <input
                ref={logoFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />

              {logoUploadError && (
                <p className="text-[11px] text-rose-600 font-bold bg-rose-50 p-2 rounded-lg border border-rose-200">
                  {logoUploadError}
                </p>
              )}
            </div>

            <div className="text-[11px] text-slate-500 font-medium space-y-1 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
              <p className="font-bold text-indigo-900">⚡ Direct Thermal Printing Enabled</p>
              <p>When you click <span className="font-mono font-bold">Print Bill (F2)</span> or <span className="font-mono font-bold">Print KOT (F6)</span>, your invoice or kitchen ticket prints instantly using this logo!</p>
            </div>

            <button
              onClick={() => setShowLogoModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-black text-[12px] cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Reassign Table Modal */}
      {isReassignModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fadeIn">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                  <Edit3 className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Move Order to Another Table</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Reassign Table {activeTableId}'s active order & items</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReassignModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 font-semibold">
              Select destination table to move this order ({items.length} items, {formatINR(grandTotal)}):
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              {[1, 2, 3, 4, 5, 6].map((tId) => {
                const targetBill = tables[tId];
                const isCurrent = tId === activeTableId;
                const hasTargetItems = targetBill?.items && targetBill.items.length > 0;
                const targetTotal = targetBill?.grandTotal || 0;

                return (
                  <button
                    key={tId}
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      if (onReassignTable) {
                        const payload = getCurrentBillPayload(currentBill.payment?.isSettled || false);
                        onReassignTable(activeTableId, tId, payload);
                        setIsReassignModalOpen(false);
                      }
                    }}
                    className={`p-3 rounded-xl text-left border transition flex flex-col justify-between gap-1 ${
                      isCurrent
                        ? 'bg-rose-50 border-rose-200 cursor-not-allowed opacity-80'
                        : hasTargetItems
                        ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-slate-900 cursor-pointer'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-slate-900 font-mono">
                        Table {tId}
                      </span>
                      {isCurrent ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-600 text-white">Current</span>
                      ) : hasTargetItems ? (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-600 text-white">Occupied</span>
                      ) : (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">Free</span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono font-bold text-slate-600 mt-1">
                      {isCurrent
                        ? `${items.length} items (Current)`
                        : hasTargetItems
                        ? `${targetBill.items.length} items (${formatINR(targetTotal)})`
                        : 'Empty Table'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsReassignModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ESC/POS Thermal Printer Settings Modal */}
      <PrinterSettingsModal
        isOpen={showPrinterModal}
        onClose={() => setShowPrinterModal(false)}
      />
    </div>
  );
};
