import React, { useState, useRef, useEffect } from 'react';
import { MENU_ITEMS, CATEGORIES, MenuItem } from '../data/menuData';
import { Search, Plus, Coffee, Tag, Sparkles, Filter } from 'lucide-react';

interface ItemSearchProps {
  onAddItem: (item: MenuItem, qty: number) => void;
}

export const ItemSearch: React.FC<ItemSearchProps> = ({ onAddItem }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus search input immediately when component renders / table opens
  useEffect(() => {
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  const formatINR = (val: number) => `₹${val.toLocaleString('en-IN')}`;

  const filteredItems = MENU_ITEMS.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (item.shortCode && item.shortCode.toLowerCase().includes(searchTerm.toLowerCase())) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/90 space-y-3">
      {/* Top Search Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search menu items or short codes (e.g. HZ, Burger, Maggie)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-slate-300 rounded-xl pl-9 pr-8 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 shadow-2xs"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Category Pills Slider */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
          }`}
        >
          All Items ({MENU_ITEMS.length})
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg font-bold shrink-0 transition cursor-pointer ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Item Results Grid */}
      <div className="max-h-[320px] overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
        {filteredItems.length === 0 ? (
          <div className="col-span-full py-8 text-center text-slate-400">
            No menu items found matching "{searchTerm}"
          </div>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onAddItem(item, 1)}
              className="bg-white p-2.5 rounded-xl border border-slate-200/90 hover:border-indigo-400 hover:shadow-sm transition cursor-pointer flex items-center justify-between gap-2 group"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs border border-emerald-600 flex items-center justify-center shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  </span>
                  <span className="font-extrabold text-slate-900 truncate block group-hover:text-indigo-600 transition">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-slate-400">
                  {item.shortCode && (
                    <span className="bg-slate-100 font-mono text-slate-600 px-1.5 py-0.2 rounded border border-slate-200 font-bold">
                      {item.shortCode}
                    </span>
                  )}
                  <span>{item.category}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono font-black text-slate-900 text-sm">
                  {formatINR(item.price)}
                </span>
                <button
                  type="button"
                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 group-hover:bg-indigo-600 group-hover:text-white transition cursor-pointer"
                  title="Add item to bill"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
