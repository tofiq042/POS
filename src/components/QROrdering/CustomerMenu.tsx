import React, { useState, useMemo, useEffect } from 'react';
import { MENU_ITEMS, CATEGORIES, MenuItem, getItemImage } from '../../data/menuData';
import { ProductImage } from '../ProductImage';
import { subscribeProducts } from '../../services/productService';
import { Product } from '../../types/productTypes';
import { Search, Plus, Minus, Leaf, Coffee, ShoppingBag } from 'lucide-react';

interface CustomerMenuProps {
  cartItems: Record<string, number>; // productId -> quantity
  onUpdateQuantity: (productId: string, newQty: number) => void;
  tableId: number;
}

export const CustomerMenu: React.FC<CustomerMenuProps> = ({
  cartItems,
  onUpdateQuantity,
  tableId,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [vegOnlyFilter, setVegOnlyFilter] = useState<boolean>(false);

  // Dynamic products subscription
  const [menuProducts, setMenuProducts] = useState<Product[]>([]);
  useEffect(() => {
    const unsub = subscribeProducts('batchelors_cafe', (prods) => {
      setMenuProducts(prods);
    });
    return () => unsub();
  }, []);

  const activeMenuItems: (MenuItem | Product)[] = menuProducts.length > 0 ? menuProducts : MENU_ITEMS;

  // Filter items
  const filteredItems = useMemo(() => {
    return activeMenuItems.filter((item) => {
      // Category filter
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) {
        return false;
      }

      // Veg filter
      if (vegOnlyFilter && !item.isVeg) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = item.name.toLowerCase().includes(q);
        const matchDesc = item.description?.toLowerCase().includes(q) || false;
        const matchCat = item.category.toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchCat) {
          return false;
        }
      }

      return true;
    });
  }, [activeMenuItems, selectedCategory, searchQuery, vegOnlyFilter]);

  return (
    <div className="pb-28 max-w-lg mx-auto bg-slate-50 min-h-screen text-slate-900 font-sans">
      {/* Top Mobile Header */}
      <header className="sticky top-0 z-20 bg-slate-900 text-white shadow-md">
        <div className="px-4 py-3.5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-black text-base tracking-tight leading-tight">
                Batchelor's Cafe
              </h1>
              <p className="text-[10px] text-rose-400 font-mono font-bold uppercase tracking-wider">
                Digital Ordering Menu
              </p>
            </div>
          </div>

          <div className="px-3 py-1.5 rounded-full bg-rose-600/20 text-rose-300 border border-rose-500/40 font-mono font-extrabold text-xs flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
            <span>TABLE {tableId}</span>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-3 bg-slate-900 border-b border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search burgers, cold coffee, pizza..."
              className="w-full pl-10 pr-4 py-2 bg-slate-800 text-slate-100 placeholder-slate-400 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 border border-slate-700"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-200"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Category Pill Bar */}
        <div className="px-3 py-2.5 overflow-x-auto flex items-center gap-2 no-scrollbar bg-slate-900/95 backdrop-blur-md">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition cursor-pointer border ${
              selectedCategory === 'ALL'
                ? 'bg-rose-600 text-white border-rose-500 shadow-xs'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
          >
            All Items ({MENU_ITEMS.length})
          </button>

          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            const count = MENU_ITEMS.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition cursor-pointer border ${
                  isSelected
                    ? 'bg-rose-600 text-white border-rose-500 shadow-xs'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Menu Grid / List */}
      <main className="p-3.5 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12 px-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-700">No items found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search query or selecting a different category.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
              }}
              className="mt-3 px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs cursor-pointer shadow-xs"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredItems.map((item) => {
            const qty = cartItems[item.id] || 0;
            const imageUrl = ('imageUrl' in item && item.imageUrl) || ('image' in item && item.image) || getItemImage(item);

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl p-3.5 border transition-all flex gap-3.5 items-center shadow-2xs ${
                  qty > 0 ? 'border-rose-300 bg-rose-50/20 ring-1 ring-rose-300/50' : 'border-slate-200'
                }`}
              >
                {/* Product Image */}
                <div className="relative w-22 h-22 rounded-xl overflow-hidden shrink-0 bg-slate-100 border border-slate-200/80">
                  <ProductImage
                    src={imageUrl}
                    alt={item.name}
                    category={item.category}
                    variant="qr_menu"
                  />
                  {item.isVeg && (
                    <span className="absolute top-1.5 left-1.5 bg-white/90 p-0.5 rounded border border-emerald-600 z-10">
                      <span className="block w-2 h-2 rounded-full bg-emerald-600" />
                    </span>
                  )}
                </div>

                {/* Product Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-1">
                    <h3 className="font-bold text-sm text-slate-900 leading-tight">
                      {item.name}
                    </h3>
                  </div>

                  {item.description && (
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-slate-900 font-mono">
                      ₹{item.price}
                    </span>

                    {/* Quantity Selector Button */}
                    {qty === 0 ? (
                      <button
                        onClick={() => onUpdateQuantity(item.id, 1)}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-extrabold text-xs transition cursor-pointer shadow-xs flex items-center gap-1 uppercase tracking-wider"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-rose-600 text-white rounded-xl p-1 shadow-xs border border-rose-500">
                        <button
                          onClick={() => onUpdateQuantity(item.id, qty - 1)}
                          className="w-6 h-6 rounded-lg bg-rose-700 hover:bg-rose-800 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-black text-xs min-w-[16px] text-center">
                          {qty}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(item.id, qty + 1)}
                          className="w-6 h-6 rounded-lg bg-rose-700 hover:bg-rose-800 text-white flex items-center justify-center transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
};
