import React, { useState, useEffect, useMemo } from 'react';
import {
  Utensils,
  Image as ImageIcon,
  UploadCloud,
  FileSpreadsheet,
  Download,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Edit2,
  Trash2,
  Cloud,
  Layers,
  Check,
  RefreshCw,
  Eye,
  SlidersHorizontal,
  Truck,
  ExternalLink,
} from 'lucide-react';
import { Product, ProductImageAuditLog } from '../../types/productTypes';
import {
  subscribeProducts,
  getProductAuditLogs,
  removeProductImage,
} from '../../services/productService';
import { exportProductsToExcel, exportProductsToCSV, downloadProductImportTemplate } from '../../utils/productImportExport';
import { ProductImage } from '../ProductImage';
import { ProductEditModal } from './ProductEditModal';
import { ProductImportModal } from './ProductImportModal';
import { BulkImageUploadModal } from './BulkImageUploadModal';
import { CloudinarySettingsModal } from './CloudinarySettingsModal';

interface MenuManagerTabProps {
  restaurantId?: string;
}

export const MenuManagerTab: React.FC<MenuManagerTabProps> = ({
  restaurantId = 'batchelors_cafe',
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [auditLogs, setAuditLogs] = useState<ProductImageAuditLog[]>([]);
  const [activeSection, setActiveSection] = useState<'products' | 'image_manager' | 'audit_logs'>('image_manager');

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [imageFilter, setImageFilter] = useState<'all' | 'with_image' | 'missing_image'>('all');
  const [vegFilter, setVegFilter] = useState<'all' | 'veg' | 'non_veg'>('all');

  // Modals state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
  const [isBulkImageModalOpen, setIsBulkImageModalOpen] = useState<boolean>(false);
  const [isCloudinaryModalOpen, setIsCloudinaryModalOpen] = useState<boolean>(false);

  // Subscribe to real-time products
  useEffect(() => {
    const unsubscribe = subscribeProducts(restaurantId, (latestProducts) => {
      setProducts(latestProducts);
    });

    setAuditLogs(getProductAuditLogs(restaurantId));

    return () => unsubscribe();
  }, [restaurantId]);

  const refreshLogs = () => {
    setAuditLogs(getProductAuditLogs(restaurantId));
  };

  // Distinct categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [products]);

  // Statistics calculation
  const stats = useMemo(() => {
    const total = products.length;
    const withImages = products.filter((p) => !!p.imageUrl).length;
    const missingImages = total - withImages;
    const coveragePercent = total > 0 ? Math.round((withImages / total) * 100) : 0;
    return { total, withImages, missingImages, coveragePercent };
  }, [products]);

  // Filtered products list
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesCat = p.category.toLowerCase().includes(q);
        const matchesId = p.id.toLowerCase().includes(q);
        const matchesCode = p.shortCode?.toLowerCase().includes(q);
        if (!matchesName && !matchesCat && !matchesId && !matchesCode) return false;
      }

      // Category
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) {
        return false;
      }

      // Image Filter
      if (imageFilter === 'with_image' && !p.imageUrl) return false;
      if (imageFilter === 'missing_image' && !!p.imageUrl) return false;

      // Veg Filter
      if (vegFilter === 'veg' && !p.isVeg) return false;
      if (vegFilter === 'non_veg' && p.isVeg) return false;

      return true;
    });
  }, [products, searchQuery, selectedCategory, imageFilter, vegFilter]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
      {/* Top Header & Quick Actions */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black shadow-inner">
            <Utensils className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-white tracking-tight">Menu & Image Management</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-950/80 border border-rose-800/80 text-rose-300 text-[10px] font-extrabold uppercase font-mono">
                SaaS Isolation Active
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Upload, optimize, and organize menu photos with Cloudinary CDN for POS & QR Ordering
            </p>
          </div>
        </div>

        {/* Global Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setIsBulkImageModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md border border-rose-500/60 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Bulk Upload Images</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Import Excel / CSV</span>
          </button>

          <a
            href="/delivery"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold transition flex items-center gap-1.5 border border-amber-500/40 cursor-pointer"
            title="Preview Home Delivery Customer Ordering Portal"
          >
            <Truck className="w-4 h-4 text-amber-400" />
            <span>Delivery Portal</span>
            <ExternalLink className="w-3 h-3 text-amber-400/80" />
          </a>

          <div className="relative group">
            <button
              onClick={() => exportProductsToExcel(products)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="Export Menu"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>

          <button
            onClick={() => setIsCloudinaryModalOpen(true)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-cyan-400 transition border border-slate-700 cursor-pointer"
            title="Cloudinary CDN Settings"
          >
            <Cloud className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition flex items-center gap-1.5 shadow-md border border-emerald-500 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div
          onClick={() => {
            setImageFilter('all');
            setActiveSection('products');
          }}
          className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase font-mono tracking-wider">Total Products</span>
            <Layers className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white font-mono">{stats.total}</span>
            <span className="text-[11px] text-slate-500 font-mono">items</span>
          </div>
        </div>

        <div
          onClick={() => {
            setImageFilter('with_image');
            setActiveSection('image_manager');
          }}
          className={`border rounded-2xl p-4 transition cursor-pointer group ${
            imageFilter === 'with_image'
              ? 'bg-emerald-950/40 border-emerald-500/80 shadow-lg shadow-emerald-950/40'
              : 'bg-slate-900/80 border-slate-800 hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-400 uppercase font-mono tracking-wider">With Images</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-300 font-mono">{stats.withImages}</span>
            <span className="text-[11px] text-emerald-500/80 font-mono">({stats.coveragePercent}%)</span>
          </div>
        </div>

        <div
          onClick={() => {
            setImageFilter('missing_image');
            setActiveSection('image_manager');
          }}
          className={`border rounded-2xl p-4 transition cursor-pointer group ${
            imageFilter === 'missing_image'
              ? 'bg-amber-950/40 border-amber-500/80 shadow-lg shadow-amber-950/40'
              : 'bg-slate-900/80 border-slate-800 hover:border-amber-800/60'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-400 uppercase font-mono tracking-wider">Missing Images</span>
            <AlertCircle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-300 font-mono">{stats.missingImages}</span>
            <span className="text-[11px] text-amber-500/80 font-mono">needs upload</span>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-cyan-400 uppercase font-mono tracking-wider">CDN Provider</span>
            <Cloud className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-black text-cyan-300 font-mono">Cloudinary</span>
            <span className="text-[10px] text-emerald-400 font-mono font-bold">Auto-f/q</span>
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSection('image_manager')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
              activeSection === 'image_manager'
                ? 'bg-rose-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Image Manager</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[10px] font-mono">
              {stats.withImages}/{stats.total}
            </span>
          </button>

          <button
            onClick={() => setActiveSection('products')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
              activeSection === 'products'
                ? 'bg-rose-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>All Products</span>
          </button>

          <button
            onClick={() => {
              setActiveSection('audit_logs');
              refreshLogs();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer flex items-center gap-2 ${
              activeSection === 'audit_logs'
                ? 'bg-rose-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Audit Logs</span>
          </button>
        </div>

        {/* Quick CSV/Excel Download Template Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={downloadProductImportTemplate}
            className="text-[11px] text-slate-400 hover:text-rose-400 font-bold transition flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Excel Sample Template</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      {activeSection !== 'audit_logs' && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product by name, category, or ID..."
              className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-rose-500 transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
              >
                ×
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Category selector */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-hidden focus:border-rose-500 cursor-pointer"
            >
              <option value="ALL">All Categories ({categories.length})</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {/* Image Status Filter */}
            <div className="flex bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-xs">
              <button
                onClick={() => setImageFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  imageFilter === 'all' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setImageFilter('with_image')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer flex items-center gap-1 ${
                  imageFilter === 'with_image' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-emerald-400'
                }`}
              >
                <Check className="w-3 h-3" />
                <span>With Image</span>
              </button>
              <button
                onClick={() => setImageFilter('missing_image')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  imageFilter === 'missing_image' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-amber-400'
                }`}
              >
                Missing
              </button>
            </div>

            {/* Veg / Non-Veg Filter */}
            <div className="flex bg-slate-950 p-0.5 rounded-xl border border-slate-800 text-xs">
              <button
                onClick={() => setVegFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  vegFilter === 'all' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All Diet
              </button>
              <button
                onClick={() => setVegFilter('veg')}
                className={`px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer text-emerald-400 ${
                  vegFilter === 'veg' ? 'bg-emerald-600 text-white' : 'hover:text-emerald-300'
                }`}
              >
                Veg
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {activeSection === 'image_manager' || activeSection === 'products' ? (
        <div className="space-y-4">
          {/* Products Grid */}
          {filteredProducts.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-white">No products found</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No items match your active filters. Try adjusting search terms or clear your filters.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('ALL');
                  setImageFilter('all');
                  setVegFilter('all');
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => (
                <div
                  key={product.id}
                  className="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col shadow-lg transition group"
                >
                  {/* Image Container with Quick Upload Action */}
                  <div className="relative aspect-4/3 bg-slate-950 overflow-hidden">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      variant="pos"
                    />

                    {/* Status Badges */}
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
                      {product.imageUrl ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-600/80 text-emerald-300 text-[10px] font-bold font-mono flex items-center gap-1 shadow-sm backdrop-blur-xs">
                          <Check className="w-3 h-3" /> Image Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-950/90 border border-amber-600/80 text-amber-300 text-[10px] font-bold font-mono shadow-sm backdrop-blur-xs">
                          No Image
                        </span>
                      )}

                      {product.homeDeliveryAvailable === false && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-950/90 border border-rose-600/80 text-rose-300 text-[9px] font-bold font-mono shadow-sm backdrop-blur-xs">
                          Delivery Off
                        </span>
                      )}
                    </div>

                    {/* Veg / Non-Veg Indicator */}
                    <div className="absolute top-2.5 right-2.5">
                      <span
                        className={`w-4 h-4 rounded-md border flex items-center justify-center bg-slate-950/80 backdrop-blur-xs ${
                          product.isVeg ? 'border-emerald-500' : 'border-rose-500'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            product.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                      </span>
                    </div>

                    {/* Hover Overlay Button to Upload / Change Image */}
                    <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 p-2">
                      <button
                        onClick={() => setEditingProduct(product)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition flex items-center gap-1 shadow-md cursor-pointer"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>{product.imageUrl ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-slate-400 uppercase">
                          {product.category}
                        </span>
                        {product.shortCode && (
                          <span className="text-[10px] font-mono text-slate-500 font-bold">
                            [{product.shortCode}]
                          </span>
                        )}
                      </div>
                      <h4 className="font-extrabold text-sm text-white leading-tight mt-0.5 line-clamp-1">
                        {product.name}
                      </h4>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                      <div className="flex items-baseline gap-2">
                        <div>
                          <span className="text-[10px] text-slate-500 font-mono block leading-none">Dine-in/POS</span>
                          <span className="text-xs font-black text-rose-400 font-mono">
                            ₹{product.price}
                          </span>
                        </div>

                        {product.homeDeliveryPrice !== undefined && product.homeDeliveryPrice !== null && product.homeDeliveryPrice > 0 ? (
                          <div>
                            <span className="text-[10px] text-amber-500/80 font-mono block leading-none">Delivery</span>
                            <span className="text-xs font-black text-amber-300 font-mono">
                              ₹{product.homeDeliveryPrice}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="text-[10px] text-slate-500 font-mono block leading-none">Delivery</span>
                            <span className="text-xs font-bold text-slate-400 font-mono">
                              ₹{product.price}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setEditingProduct(product)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
                          title="Edit Details & Image"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Audit Logs View */
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-white">Product & Image Activity Audit Log</h2>
              <p className="text-xs text-slate-400">
                Track all image uploads, replacements, deletions, and CSV imports
              </p>
            </div>
            <button
              onClick={refreshLogs}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
              title="Refresh Logs"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {auditLogs.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-xs font-mono">
              No recent audit log activities recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 max-h-96 overflow-y-auto">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full ${
                          log.action.includes('UPLOAD') || log.action.includes('IMPORTED')
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                            : log.action.includes('REPLACE') || log.action.includes('UPDATED')
                            ? 'bg-blue-950 text-blue-300 border border-blue-700/60'
                            : 'bg-rose-950 text-rose-300 border border-rose-800'
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="font-bold text-white">{log.productName}</span>
                    </div>
                    {log.details && (
                      <p className="text-[11px] text-slate-400 font-mono">{log.details}</p>
                    )}
                  </div>

                  <span className="text-[10px] text-slate-500 font-mono shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{' '}
                    • {new Date(log.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      {editingProduct && (
        <ProductEditModal
          isOpen={!!editingProduct}
          product={editingProduct}
          categories={categories}
          restaurantId={restaurantId}
          onClose={() => setEditingProduct(null)}
          onSuccess={() => setEditingProduct(null)}
        />
      )}

      {isCreateModalOpen && (
        <ProductEditModal
          isOpen={isCreateModalOpen}
          product={null}
          categories={categories}
          restaurantId={restaurantId}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={() => setIsCreateModalOpen(false)}
        />
      )}

      {isImportModalOpen && (
        <ProductImportModal
          isOpen={isImportModalOpen}
          existingProducts={products}
          restaurantId={restaurantId}
          onClose={() => setIsImportModalOpen(false)}
          onSuccess={() => setIsImportModalOpen(false)}
        />
      )}

      {isBulkImageModalOpen && (
        <BulkImageUploadModal
          isOpen={isBulkImageModalOpen}
          products={products}
          restaurantId={restaurantId}
          onClose={() => setIsBulkImageModalOpen(false)}
          onSuccess={() => setIsBulkImageModalOpen(false)}
        />
      )}

      {isCloudinaryModalOpen && (
        <CloudinarySettingsModal
          isOpen={isCloudinaryModalOpen}
          restaurantId={restaurantId}
          onClose={() => setIsCloudinaryModalOpen(false)}
        />
      )}
    </div>
  );
};
