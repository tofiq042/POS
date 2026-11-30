import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Save,
  Trash2,
  Image as ImageIcon,
  Tag,
  DollarSign,
  FileText,
} from 'lucide-react';
import { Product } from '../../types/productTypes';
import { saveOrUpdateProduct, deleteProduct, getLocalProducts } from '../../services/productService';
import { ProductImageUploader } from './ProductImageUploader';
import { ProductImage } from '../ProductImage';

interface ProductEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  product?: Product | null;
  categories: string[];
  restaurantId?: string;
  onSuccess?: () => void;
}

export const ProductEditModal: React.FC<ProductEditModalProps> = ({
  isOpen,
  onClose,
  product,
  categories,
  restaurantId = 'batchelors_cafe',
  onSuccess,
}) => {
  const isEditing = !!product;

  const [currentProductState, setCurrentProductState] = useState<Product | null>(product || null);
  const [id, setId] = useState<string>(product?.id || `P_${Date.now().toString().slice(-4)}`);
  const [name, setName] = useState<string>(product?.name || '');
  const [category, setCategory] = useState<string>(product?.category || (categories[0] || 'Cold Coffee'));
  const [newCategoryInput, setNewCategoryInput] = useState<string>('');
  const [isCustomCategory, setIsCustomCategory] = useState<boolean>(false);
  const [price, setPrice] = useState<number | string>(product?.price || '');
  const [homeDeliveryPrice, setHomeDeliveryPrice] = useState<number | string>(
    product?.homeDeliveryPrice !== undefined && product?.homeDeliveryPrice !== null ? product.homeDeliveryPrice : ''
  );
  const [homeDeliveryAvailable, setHomeDeliveryAvailable] = useState<boolean>(
    product?.homeDeliveryAvailable ?? true
  );
  const [shortCode, setShortCode] = useState<string>(product?.shortCode || '');
  const [description, setDescription] = useState<string>(product?.description || '');
  const [isVeg, setIsVeg] = useState<boolean>(product?.isVeg ?? true);
  const [isAvailable, setIsAvailable] = useState<boolean>(product?.isAvailable ?? true);

  const [activeTab, setActiveTab] = useState<'details' | 'image'>('details');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync state if product prop changes
  useEffect(() => {
    if (product) {
      setCurrentProductState(product);
      setId(product.id);
      setName(product.name);
      setCategory(product.category);
      setPrice(product.price);
      setHomeDeliveryPrice(
        product.homeDeliveryPrice !== undefined && product.homeDeliveryPrice !== null
          ? product.homeDeliveryPrice
          : ''
      );
      setHomeDeliveryAvailable(product.homeDeliveryAvailable ?? true);
      setShortCode(product.shortCode || '');
      setDescription(product.description || '');
      setIsVeg(product.isVeg ?? true);
      setIsAvailable(product.isAvailable ?? true);
    }
  }, [product]);

  if (!isOpen) return null;

  const refreshCurrentProduct = () => {
    if (product?.id) {
      const all = getLocalProducts(restaurantId);
      const latest = all.find((p) => p.id === product.id);
      if (latest) {
        setCurrentProductState(latest);
      }
    }
    if (onSuccess) onSuccess();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Product Name is required.');
      return;
    }

    const numericPrice = parseFloat(String(price));
    if (isNaN(numericPrice) || numericPrice < 0) {
      setErrorMessage('Price must be a valid positive number.');
      return;
    }

    let parsedDeliveryPrice: number | undefined = undefined;
    if (homeDeliveryPrice !== '' && homeDeliveryPrice !== null && homeDeliveryPrice !== undefined) {
      const numDel = parseFloat(String(homeDeliveryPrice));
      if (!isNaN(numDel) && numDel >= 0) {
        parsedDeliveryPrice = numDel;
      }
    }

    const finalCategory = isCustomCategory ? newCategoryInput.trim() || 'General' : category;

    setIsSaving(true);
    try {
      const latestFromStorage = product?.id ? getLocalProducts(restaurantId).find((p) => p.id === product.id) : null;

      const prodToSave: Product = {
        id: id.trim(),
        restaurantId,
        name: name.trim(),
        category: finalCategory,
        price: numericPrice,
        homeDeliveryPrice: parsedDeliveryPrice,
        homeDeliveryAvailable,
        shortCode: shortCode.trim() || undefined,
        description: description.trim() || undefined,
        isVeg,
        isAvailable,
        imageUrl: latestFromStorage?.imageUrl || currentProductState?.imageUrl || product?.imageUrl,
        imagePublicId: latestFromStorage?.imagePublicId || currentProductState?.imagePublicId || product?.imagePublicId,
        imageProvider: latestFromStorage?.imageProvider || currentProductState?.imageProvider || product?.imageProvider,
        createdAt: product?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveOrUpdateProduct(prodToSave);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save product.');
    } finally {
      setIsSaving(false);
    }
  };


  const handleDelete = async () => {
    if (!product) return;
    if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
      await deleteProduct(product.id, restaurantId);
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-sans">
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col text-slate-100 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold shrink-0">
              {isEditing ? <Tag className="w-5 h-5" /> : <Tag className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                {isEditing ? `Edit "${product.name}"` : 'Add New Product'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEditing ? `Product ID: ${product.id}` : 'Create a new menu item for POS and QR ordering'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation (Details vs Image) */}
        {isEditing && (
          <div className="flex border-b border-slate-800 bg-slate-950/40 px-5 pt-2 shrink-0 gap-2">
            <button
              onClick={() => setActiveTab('details')}
              className={`pb-2.5 px-3 text-xs font-bold transition border-b-2 cursor-pointer ${
                activeTab === 'details'
                  ? 'border-rose-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Product Details
            </button>
            <button
              onClick={() => setActiveTab('image')}
              className={`pb-2.5 px-3 text-xs font-bold transition border-b-2 cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'image'
                  ? 'border-rose-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Product Image</span>
              {(currentProductState?.imageUrl || product.imageUrl) && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block ml-1" />
              )}
            </button>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-950/90 border border-rose-800 text-rose-300 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === 'image' && (currentProductState || product) ? (
            <ProductImageUploader
              product={currentProductState || product}
              restaurantId={restaurantId}
              onSuccess={refreshCurrentProduct}
            />
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Product Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  Product Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cheese Garlic Bread"
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 transition"
                />
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">
                  Category <span className="text-rose-400">*</span>
                </label>
                {!isCustomCategory ? (
                  <div className="space-y-1">
                    <select
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === '__new__') {
                          setIsCustomCategory(true);
                        } else {
                          setCategory(e.target.value);
                        }
                      }}
                      className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-hidden focus:border-rose-500 transition"
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="__new__">+ New Custom Category...</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Category Name"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      className="flex-1 bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-hidden focus:border-rose-500 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setIsCustomCategory(false)}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Pricing Section: Regular Dine-in vs Home Delivery */}
              <div className="bg-slate-850/70 p-3 rounded-2xl border border-slate-750 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase font-mono tracking-wider text-slate-300">
                    Pricing & Channel Rates
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">INR (₹)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Regular / Dine-in Price */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-200 block">
                      Regular / Dine-In Price (₹) <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="e.g. 79"
                      className="w-full bg-slate-900/90 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 transition font-mono font-bold"
                    />
                    <p className="text-[10px] text-slate-400 leading-tight">
                      Used for POS Counter Billing & Table QR ordering.
                    </p>
                  </div>

                  {/* Home Delivery Price */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-amber-300 block">
                      Home Delivery Price (₹) <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={homeDeliveryPrice}
                      onChange={(e) => setHomeDeliveryPrice(e.target.value)}
                      placeholder={price ? `Same as regular (₹${price})` : 'e.g. 89'}
                      className="w-full bg-slate-900/90 border border-amber-500/40 rounded-xl px-3.5 py-2 text-xs text-amber-200 placeholder-slate-500 focus:outline-hidden focus:border-amber-400 transition font-mono font-bold"
                    />
                    <p className="text-[10px] text-slate-400 leading-tight">
                      Leave Home Delivery Price empty to use the regular price.
                    </p>
                  </div>
                </div>
              </div>

              {/* Short Code & ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Short Code (Optional)</label>
                  <input
                    type="text"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                    placeholder="e.g. GB or HZ"
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 transition font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300 block">Product ID</label>
                  <input
                    type="text"
                    value={id}
                    disabled={isEditing}
                    onChange={(e) => setId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-400 font-mono disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Appetizing description displayed to customers on QR and Home Delivery menus..."
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 transition resize-none"
                />
              </div>

              {/* Toggles: Veg, POS/General Available & Home Delivery Available */}
              <div className="pt-1 space-y-2">
                <div className="flex flex-wrap items-center gap-5">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isVeg}
                      onChange={(e) => setIsVeg(e.target.checked)}
                      className="accent-emerald-500 rounded cursor-pointer"
                    />
                    <span>Vegetarian (Veg)</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      className="accent-rose-500 rounded cursor-pointer"
                    />
                    <span>Available for Order (POS / In-Store)</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-bold text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={homeDeliveryAvailable}
                      onChange={(e) => setHomeDeliveryAvailable(e.target.checked)}
                      className="accent-amber-500 rounded cursor-pointer"
                    />
                    <span>Available for Home Delivery</span>
                  </label>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        {activeTab === 'details' && (
          <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
            <div>
              {isEditing && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 text-xs font-bold border border-rose-800/80 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-2 shadow-md border border-rose-500 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Product'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
