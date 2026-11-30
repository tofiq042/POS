import React, { useState, useEffect } from 'react';
import {
  Vendor,
  VendorPurchase,
  VendorPayment,
  VendorSummary,
  AllVendorsStats,
} from '../types/vendorTypes';
import {
  getVendors,
  saveVendor,
  deleteVendor,
  getPurchases,
  savePurchase,
  deletePurchase,
  getPayments,
  savePayment,
  deletePayment,
  getVendorSummary,
  getAllVendorsStats,
} from '../utils/vendorStorage';
import {
  subscribeVendors,
  subscribePurchases,
  subscribePayments,
} from '../services/firestoreService';
import { getTodayString } from '../utils/dateUtils';
import {
  Building2,
  Plus,
  Search,
  Phone,
  MapPin,
  FileText,
  DollarSign,
  CreditCard,
  Wallet,
  Trash2,
  Edit2,
  Receipt,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle,
  AlertCircle,
  Clock,
  User,
  X,
  Filter,
  Printer,
  ChevronRight,
  TrendingDown,
  Layers,
  Sparkles,
} from 'lucide-react';

interface VendorsTabProps {
  currentDate?: string;
}

export const VendorsTab: React.FC<VendorsTabProps> = ({ currentDate }) => {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [purchases, setPurchases] = useState<VendorPurchase[]>([]);
  const [payments, setPayments] = useState<VendorPayment[]>([]);
  const [stats, setStats] = useState<AllVendorsStats>({
    totalVendors: 0,
    totalPurchases: 0,
    totalPaidCash: 0,
    totalPaidUpi: 0,
    totalPaid: 0,
    totalRemainingBalance: 0,
  });

  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeLedgerTab, setActiveLedgerTab] = useState<'all' | 'purchases' | 'payments'>('all');

  // Modal states
  const [showVendorModal, setShowVendorModal] = useState<boolean>(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);

  const [showPurchaseModal, setShowPurchaseModal] = useState<boolean>(false);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);

  // Vendor Form state
  const [vName, setVName] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vContact, setVContact] = useState('');
  const [vAddress, setVAddress] = useState('');
  const [vGstin, setVGstin] = useState('');
  const [vNotes, setVNotes] = useState('');

  // Purchase Form state
  const [purVendorId, setPurVendorId] = useState('');
  const [purBillNo, setPurBillNo] = useState('');
  const [purDate, setPurDate] = useState(currentDate || getTodayString());
  const [purItems, setPurItems] = useState('');
  const [purTotal, setPurTotal] = useState('');
  const [purPaid, setPurPaid] = useState('');
  const [purMethod, setPurMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [purNotes, setPurNotes] = useState('');

  // Payment Form state
  const [payVendorId, setPayVendorId] = useState('');
  const [payDate, setPayDate] = useState(currentDate || getTodayString());
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'UPI'>('CASH');
  const [payRefNo, setPayRefNo] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Refresh all state
  const refreshData = () => {
    const vList = getVendors();
    setVendors(vList);
    setPurchases(getPurchases());
    setPayments(getPayments());
    setStats(getAllVendorsStats());

    if (!selectedVendorId && vList.length > 0) {
      setSelectedVendorId(vList[0].id);
    }
  };

  useEffect(() => {
    refreshData();

    const unsubV = subscribeVendors((vList) => {
      setVendors(vList);
      try {
        localStorage.setItem('batchelors_cafe_vendors_v2', JSON.stringify(vList));
      } catch {}
      if (!selectedVendorId && vList.length > 0) {
        setSelectedVendorId(vList[0].id);
      }
    });

    const unsubPur = subscribePurchases((purList) => {
      setPurchases(purList);
      try {
        localStorage.setItem('batchelors_cafe_vendor_purchases_v2', JSON.stringify(purList));
      } catch {}
    });

    const unsubPay = subscribePayments((payList) => {
      setPayments(payList);
      try {
        localStorage.setItem('batchelors_cafe_vendor_payments_v2', JSON.stringify(payList));
      } catch {}
    });

    return () => {
      unsubV();
      unsubPur();
      unsubPay();
    };
  }, [currentDate]);

  // Open Vendor Modal
  const handleOpenVendorModal = (vendor?: Vendor) => {
    if (vendor) {
      setEditingVendor(vendor);
      setVName(vendor.name);
      setVPhone(vendor.phone);
      setVContact(vendor.contactPerson || '');
      setVAddress(vendor.address || '');
      setVGstin(vendor.gstin || '');
      setVNotes(vendor.notes || '');
    } else {
      setEditingVendor(null);
      setVName('');
      setVPhone('');
      setVContact('');
      setVAddress('');
      setVGstin('');
      setVNotes('');
    }
    setShowVendorModal(true);
  };

  // Submit Vendor
  const handleSubmitVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vPhone.trim()) return;

    saveVendor({
      id: editingVendor?.id,
      name: vName.trim(),
      phone: vPhone.trim(),
      contactPerson: vContact.trim() || undefined,
      address: vAddress.trim() || undefined,
      gstin: vGstin.trim() || undefined,
      notes: vNotes.trim() || undefined,
    });

    setShowVendorModal(false);
    refreshData();
  };

  // Delete Vendor
  const handleDeleteVendor = (id: string, name: string) => {
    if (confirm(`Delete vendor "${name}" and all associated purchases and payments?`)) {
      deleteVendor(id);
      if (selectedVendorId === id) {
        setSelectedVendorId(null);
      }
      refreshData();
    }
  };

  // Open Purchase Modal
  const handleOpenPurchaseModal = (targetVendorId?: string) => {
    setPurVendorId(targetVendorId || selectedVendorId || (vendors[0]?.id || ''));
    setPurBillNo('');
    setPurDate(currentDate || getTodayString());
    setPurItems('');
    setPurTotal('');
    setPurPaid('');
    setPurMethod('CASH');
    setPurNotes('');
    setShowPurchaseModal(true);
  };

  // Submit Purchase
  const handleSubmitPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const totalNum = parseFloat(purTotal) || 0;
    const paidNum = parseFloat(purPaid) || 0;
    if (!purVendorId || totalNum <= 0) return;

    savePurchase({
      vendorId: purVendorId,
      billNo: purBillNo.trim() || undefined,
      date: purDate,
      itemsSummary: purItems.trim() || 'Raw Materials / Supplies',
      totalAmount: totalNum,
      paidAmount: Math.min(paidNum, totalNum),
      paymentMethod: purMethod,
      notes: purNotes.trim() || undefined,
    });

    setShowPurchaseModal(false);
    refreshData();
  };

  // Open Payment Modal
  const handleOpenPaymentModal = (targetVendorId?: string) => {
    const vId = targetVendorId || selectedVendorId || (vendors[0]?.id || '');
    setPayVendorId(vId);
    setPayDate(currentDate || getTodayString());

    // Pre-fill amount with remaining balance if available
    const vSum = vId ? getVendorSummary(vId) : null;
    setPayAmount(vSum?.remainingBalance ? vSum.remainingBalance.toString() : '');
    setPayMethod('CASH');
    setPayRefNo('');
    setPayNotes('');
    setShowPaymentModal(true);
  };

  // Submit Payment
  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(payAmount) || 0;
    if (!payVendorId || amt <= 0) return;

    savePayment({
      vendorId: payVendorId,
      date: payDate,
      amount: amt,
      paymentMethod: payMethod,
      referenceNo: payRefNo.trim() || undefined,
      notes: payNotes.trim() || undefined,
    });

    setShowPaymentModal(false);
    refreshData();
  };

  // Filtered vendors
  const filteredVendors = vendors.filter((v) => {
    const q = searchQuery.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.phone.includes(q) ||
      (v.contactPerson && v.contactPerson.toLowerCase().includes(q))
    );
  });

  const activeVendorSummary = selectedVendorId ? getVendorSummary(selectedVendorId) : null;
  const activeVendorPurchases = selectedVendorId ? getPurchases(selectedVendorId) : [];
  const activeVendorPayments = selectedVendorId ? getPayments(selectedVendorId) : [];

  // Combined transactions timeline for active vendor
  const activeTransactions = [
    ...activeVendorPurchases.map((p) => ({
      type: 'PURCHASE' as const,
      id: p.id,
      date: p.date,
      time: p.time,
      description: p.itemsSummary,
      billNo: p.billNo,
      totalAmount: p.totalAmount,
      paidAmount: p.paidAmount,
      method: p.paymentMethod,
      notes: p.notes,
    })),
    ...activeVendorPayments.map((pay) => ({
      type: 'PAYMENT' as const,
      id: pay.id,
      date: pay.date,
      time: pay.time,
      description: pay.notes || 'Vendor Payment / Settlement',
      billNo: pay.referenceNo ? `Ref: ${pay.referenceNo}` : undefined,
      totalAmount: 0,
      paidAmount: pay.amount,
      method: pay.paymentMethod,
      notes: pay.notes,
    })),
  ].sort((a, b) => new Date(`${b.date} ${b.time}`).getTime() - new Date(`${a.date} ${a.time}`).getTime());

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Top Section Header & Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Vendor Management & Dues
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Track supplier purchases, cash & UPI payments, and outstanding balances
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenVendorModal()}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-950 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <Plus className="w-4 h-4 text-rose-400" />
            <span>+ New Vendor</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenPurchaseModal()}
            disabled={vendors.length === 0}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            <Receipt className="w-4 h-4 text-rose-100" />
            <span>Record Purchase</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenPaymentModal()}
            disabled={vendors.length === 0}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            <Wallet className="w-4 h-4 text-emerald-100" />
            <span>Make Payment</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Vendors */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Vendors</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">{stats.totalVendors}</div>
          <p className="text-[11px] text-slate-500 font-medium">Registered Cafe Suppliers</p>
        </div>

        {/* Total Purchases */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Purchases</span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 font-mono">
            ₹{stats.totalPurchases.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-slate-500 font-medium">Cumulative Stock Bills</p>
        </div>

        {/* Total Paid */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Total Paid</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600 font-mono">
            ₹{stats.totalPaid.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-slate-500">
            <span className="text-emerald-700">Cash: ₹{stats.totalPaidCash.toLocaleString('en-IN')}</span>
            <span>|</span>
            <span className="text-slate-700">UPI: ₹{stats.totalPaidUpi.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Total Remaining Balance / Outstanding Dues */}
        <div className="bg-rose-50 p-4 rounded-xl border border-rose-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-rose-800 text-xs font-bold uppercase tracking-wider">
            <span>Remaining Balance</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-600 font-mono">
            ₹{stats.totalRemainingBalance.toLocaleString('en-IN')}
          </div>
          <p className="text-[11px] text-rose-200 font-medium">Total Pending Vendor Dues</p>
        </div>
      </div>

      {/* Main Content Layout: Left Vendors List + Right Selected Vendor Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 4 Cols: Vendor Selection List */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-2xs flex flex-col h-[640px]">
          {/* List Header & Search */}
          <div className="p-3.5 border-b border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <span>Vendors Directory</span>
                <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full text-xs font-mono font-bold">
                  {vendors.length}
                </span>
              </h2>
            </div>

            <div className="bg-slate-50 rounded-xl p-2 border border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search vendor name or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-slate-400 hover:text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Vendors Cards List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredVendors.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-slate-400">
                <Building2 className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs font-bold text-slate-500">No vendors found</p>
                <button
                  onClick={() => handleOpenVendorModal()}
                  className="text-xs text-amber-600 font-bold hover:underline"
                >
                  + Add First Vendor
                </button>
              </div>
            ) : (
              filteredVendors.map((v) => {
                const summary = getVendorSummary(v.id);
                const isSelected = selectedVendorId === v.id;
                const due = summary?.remainingBalance || 0;

                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedVendorId(v.id)}
                    className={`p-3 rounded-xl border transition cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-extrabold text-xs tracking-tight truncate">{v.name}</div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                          due > 0
                            ? isSelected
                              ? 'bg-rose-500/30 text-rose-300 border border-rose-500/40'
                              : 'bg-rose-100 text-rose-800 border border-rose-200'
                            : isSelected
                            ? 'bg-emerald-500/30 text-emerald-300'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {due > 0 ? `Due: ₹${due.toLocaleString('en-IN')}` : 'Settled ✓'}
                      </span>
                    </div>

                    <div
                      className={`flex items-center justify-between text-[11px] font-mono ${
                        isSelected ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      <span className="flex items-center gap-1 font-bold">
                        <Phone className="w-3 h-3 text-amber-500" />
                        <span>{v.phone}</span>
                      </span>
                      <span>Total: ₹{(summary?.totalPurchases || 0).toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right 8 Cols: Selected Vendor Ledger & Transactions */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-2xs flex flex-col min-h-[640px]">
          {!selectedVendorId || !activeVendorSummary ? (
            <div className="p-12 text-center text-slate-400 space-y-3 m-auto">
              <Building2 className="w-12 h-12 mx-auto text-slate-300" />
              <p className="text-sm font-bold text-slate-600">Select a vendor from the list to view statement</p>
            </div>
          ) : (
            <>
              {/* Vendor Info Header */}
              <div className="p-4 border-b border-slate-200 bg-slate-50/50 rounded-t-2xl space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-slate-900 tracking-tight">
                        {activeVendorSummary.vendor.name}
                      </h2>
                      <button
                        onClick={() => handleOpenVendorModal(activeVendorSummary.vendor)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition cursor-pointer"
                        title="Edit Vendor Details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          handleDeleteVendor(activeVendorSummary.vendor.id, activeVendorSummary.vendor.name)
                        }
                        className="p-1 rounded-lg text-rose-400 hover:text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                        title="Delete Vendor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1 font-medium">
                      <span className="flex items-center gap-1 font-mono font-bold text-slate-900">
                        <Phone className="w-3.5 h-3.5 text-amber-500" />
                        <span>{activeVendorSummary.vendor.phone}</span>
                      </span>
                      {activeVendorSummary.vendor.contactPerson && (
                        <span className="flex items-center gap-1">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{activeVendorSummary.vendor.contactPerson}</span>
                        </span>
                      )}
                      {activeVendorSummary.vendor.gstin && (
                        <span className="bg-slate-200/80 px-2 py-0.5 rounded text-[10px] font-mono font-bold text-slate-800">
                          GST: {activeVendorSummary.vendor.gstin}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Vendor Quick Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenPurchaseModal(activeVendorSummary.vendor.id)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 text-indigo-200" />
                      <span>Record Purchase</span>
                    </button>

                    <button
                      onClick={() => handleOpenPaymentModal(activeVendorSummary.vendor.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-2xs"
                    >
                      <Wallet className="w-3.5 h-3.5 text-amber-300" />
                      <span>Pay Vendor</span>
                    </button>
                  </div>
                </div>

                {/* Vendor Summary Metrics Bar */}
                <div className="grid grid-cols-3 gap-2 bg-white p-3 rounded-xl border border-slate-200 font-mono text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Bills</span>
                    <span className="text-sm font-black text-slate-900">
                      ₹{activeVendorSummary.totalPurchases.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Paid</span>
                    <span className="text-sm font-black text-emerald-600">
                      ₹{activeVendorSummary.totalPaid.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="bg-rose-50/60 p-1.5 rounded-lg border border-rose-100">
                    <span className="text-[10px] text-rose-700 font-bold uppercase block">Remaining Balance</span>
                    <span className="text-sm font-black text-rose-600">
                      ₹{activeVendorSummary.remainingBalance.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Transactions Tabs & Ledger Content */}
              <div className="p-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                  <button
                    onClick={() => setActiveLedgerTab('all')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      activeLedgerTab === 'all'
                        ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Statement ({activeTransactions.length})
                  </button>
                  <button
                    onClick={() => setActiveLedgerTab('purchases')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      activeLedgerTab === 'purchases'
                        ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Purchases ({activeVendorPurchases.length})
                  </button>
                  <button
                    onClick={() => setActiveLedgerTab('payments')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      activeLedgerTab === 'payments'
                        ? 'bg-white text-slate-900 shadow-2xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Payments ({activeVendorPayments.length})
                  </button>
                </div>
              </div>

              {/* Ledger Transactions Table */}
              <div className="flex-1 overflow-y-auto p-4">
                {activeTransactions.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 space-y-2">
                    <Receipt className="w-10 h-10 mx-auto text-slate-300" />
                    <p className="text-xs font-bold text-slate-600">No transactions logged for this vendor</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
                          <th className="py-2 px-3">Date & Time</th>
                          <th className="py-2 px-3">Type</th>
                          <th className="py-2 px-3">Bill / Ref #</th>
                          <th className="py-2 px-3">Description</th>
                          <th className="py-2 px-3 text-right">Bill Total</th>
                          <th className="py-2 px-3 text-right">Amount Paid</th>
                          <th className="py-2 px-3 text-center">Mode</th>
                          <th className="py-2 px-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-800 font-sans">
                        {activeTransactions
                          .filter((t) => {
                            if (activeLedgerTab === 'purchases') return t.type === 'PURCHASE';
                            if (activeLedgerTab === 'payments') return t.type === 'PAYMENT';
                            return true;
                          })
                          .map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/80 transition">
                              <td className="py-2.5 px-3 font-mono text-[11px]">
                                <div className="font-bold text-slate-900">{tx.date}</div>
                                <div className="text-[10px] text-slate-400">{tx.time}</div>
                              </td>

                              <td className="py-2.5 px-3">
                                {tx.type === 'PURCHASE' ? (
                                  <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 text-[10px] font-bold uppercase inline-flex items-center gap-1">
                                    <ArrowUpRight className="w-3 h-3 text-indigo-600" />
                                    <span>Purchase</span>
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase inline-flex items-center gap-1">
                                    <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                                    <span>Payment</span>
                                  </span>
                                )}
                              </td>

                              <td className="py-2.5 px-3 font-mono font-bold text-slate-700">
                                {tx.billNo || '—'}
                              </td>

                              <td className="py-2.5 px-3 max-w-[200px] truncate text-slate-700 font-medium">
                                {tx.description}
                              </td>

                              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                {tx.totalAmount > 0 ? `₹${tx.totalAmount.toLocaleString('en-IN')}` : '—'}
                              </td>

                              <td className="py-2.5 px-3 text-right font-mono font-extrabold text-emerald-600">
                                ₹{tx.paidAmount.toLocaleString('en-IN')}
                              </td>

                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                    tx.method === 'CASH'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-indigo-100 text-indigo-800'
                                  }`}
                                >
                                  {tx.method}
                                </span>
                              </td>

                              <td className="py-2.5 px-3 text-center">
                                <button
                                  onClick={() => {
                                    if (confirm('Delete this transaction record?')) {
                                      if (tx.type === 'PURCHASE') deletePurchase(tx.id);
                                      else deletePayment(tx.id);
                                      refreshData();
                                    }
                                  }}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                                  title="Delete Transaction"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* --- MODAL 1: ADD / EDIT VENDOR --- */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl relative border border-slate-200 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-500" />
                <span>{editingVendor ? 'Edit Vendor Details' : 'Create New Vendor'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowVendorModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitVendor} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Vendor / Supplier Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amul Dairy Supplies"
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 98250 12345"
                    value={vPhone}
                    onChange={(e) => setVPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Jayeshbhai"
                    value={vContact}
                    onChange={(e) => setVContact(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
                <input
                  type="text"
                  placeholder="e.g. Station Road, Bharuch"
                  value={vAddress}
                  onChange={(e) => setVAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 24AAACA1234A1Z5"
                  value={vGstin}
                  onChange={(e) => setVGstin(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Description</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Milk & Paneer Daily Supply"
                  value={vNotes}
                  onChange={(e) => setVNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowVendorModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-950 text-white text-xs font-black transition cursor-pointer shadow-md"
                >
                  {editingVendor ? 'Update Vendor' : 'Save Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: RECORD PURCHASE --- */}
      {showPurchaseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl relative border border-slate-200 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-600" />
                <span>Record Vendor Purchase</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPurchaseModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPurchase} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Select Vendor <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={purVendorId}
                  onChange={(e) => setPurVendorId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="" disabled>
                    Select Vendor
                  </option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bill / Invoice No.</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-102"
                    value={purBillNo}
                    onChange={(e) => setPurBillNo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Purchase Date</label>
                  <input
                    type="date"
                    required
                    value={purDate}
                    onChange={(e) => setPurDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Items Summary</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 50L Milk, 5kg Butter & Cream"
                  value={purItems}
                  onChange={(e) => setPurItems(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Total Bill Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="0"
                    value={purTotal}
                    onChange={(e) => setPurTotal(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-black text-indigo-700 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount Paid Now (₹)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0"
                    value={purPaid}
                    onChange={(e) => setPurPaid(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-black text-emerald-700 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Payment Mode */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPurMethod('CASH')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs transition border cursor-pointer ${
                      purMethod === 'CASH'
                        ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    CASH
                  </button>
                  <button
                    type="button"
                    onClick={() => setPurMethod('UPI')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs transition border cursor-pointer ${
                      purMethod === 'UPI'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    UPI / Online
                  </button>
                </div>
              </div>

              {/* Calculated Remaining Balance Badge */}
              <div className="bg-slate-100 p-2.5 rounded-xl flex items-center justify-between text-xs font-mono font-bold">
                <span className="text-slate-600">Remaining Bill Balance:</span>
                <span className="text-rose-600 font-extrabold text-sm">
                  ₹
                  {Math.max(0, (parseFloat(purTotal) || 0) - (parseFloat(purPaid) || 0)).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPurchaseModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition cursor-pointer shadow-md"
                >
                  Save Purchase
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 3: MAKE PAYMENT VIA CASH OR UPI --- */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-5 max-w-md w-full space-y-4 shadow-2xl relative border border-slate-200 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                <span>Make Vendor Payment (Cash / UPI)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-xl bg-slate-100 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Select Vendor <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={payVendorId}
                  onChange={(e) => {
                    setPayVendorId(e.target.value);
                    const vSum = getVendorSummary(e.target.value);
                    if (vSum) {
                      setPayAmount(vSum.remainingBalance.toString());
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="" disabled>
                    Select Vendor
                  </option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Date</label>
                  <input
                    type="date"
                    required
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Amount Paid (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="0"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono font-black text-emerald-700 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Payment Method: CASH or UPI */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayMethod('CASH')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs transition border cursor-pointer ${
                      payMethod === 'CASH'
                        ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    💵 CASH
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('UPI')}
                    className={`py-2 px-3 rounded-xl font-bold text-xs transition border cursor-pointer ${
                      payMethod === 'UPI'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    📱 UPI / Online
                  </button>
                </div>
              </div>

              {payMethod === 'UPI' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    UPI Ref / Transaction ID
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI987654321"
                    value={payRefNo}
                    onChange={(e) => setPayRefNo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Notes / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Part payment against pending balance"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition cursor-pointer shadow-md"
                >
                  Submit Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
