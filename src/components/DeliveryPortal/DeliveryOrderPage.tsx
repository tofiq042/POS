import React, { useState, useMemo, useEffect } from 'react';
import { MENU_ITEMS, CATEGORIES, MenuItem } from '../../data/menuData';
import { ProductImage } from '../ProductImage';
import { subscribeProducts } from '../../services/productService';
import { Product } from '../../types/productTypes';
import {
  getHomeDeliveryPrice,
  isProductAvailableForHomeDelivery,
  calculateDeliveryCartTotals,
} from '../../utils/deliveryPricing';
import { DeliveryCartModal } from './DeliveryCartModal';
import {
  Search,
  Plus,
  Minus,
  ShoppingBag,
  Coffee,
  Sparkles,
  Truck,
  Leaf,
  ShieldCheck,
  ChevronRight,
  Info,
  Clock,
  MapPin,
} from 'lucide-react';

export const DeliveryOrderPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [vegOnlyFilter, setVegOnlyFilter] = useState<boolean>(false);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);

  // Home Delivery Cart State (Independent from Table QR / POS)
  const [cartItems, setCartItems] = useState<Record<string, number>>({});

  // Dynamic products subscription
  const [menuProducts, setMenuProducts] = useState<Product[]>([]);

  useEffect(() => {
    const unsub = subscribeProducts('batchelors_cafe', (prods) => {
      setMenuProducts(prods);
    });
    return () => unsub();
  }, []);

  // Standardize products map & list
  const activeProductList: Product[] = useMemo(() => {
    if (menuProducts.length > 0) {
      return menuProducts;
    }
    // Fallback mapping from base menu data
    return MENU_ITEMS.map((m) => ({
      id: m.id,
      restaurantId: 'batchelors_cafe',
      name: m.name,
      category: m.category,
      price: m.price,
      shortCode: m.shortCode,
      description: m.description,
      isVeg: m.isVeg,
      isAvailable: true,
      homeDeliveryAvailable: true,
    }));
  }, [menuProducts]);

  const productsMap = useMemo(() => {
    const map = new Map<string, Product>();
    activeProductList.forEach((p) => map.set(p.id, p));
    return map;
  }, [activeProductList]);

  // Distinct Categories
  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    activeProductList.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [activeProductList]);

  // Filter items for Home Delivery
  const filteredProducts = useMemo(() => {
    return activeProductList.filter((product) => {
      // 1. Home Delivery Availability Check
      if (!isProductAvailableForHomeDelivery(product)) {
        return false;
      }

      // 2. Category Filter
      if (selectedCategory !== 'ALL' && product.category !== selectedCategory) {
        return false;
      }

      // 3. Diet Filter
      if (vegOnlyFilter && !product.isVeg) {
        return false;
      }

      // 4. Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = product.name.toLowerCase().includes(q);
        const matchDesc = product.description?.toLowerCase().includes(q) || false;
        const matchCat = product.category.toLowerCase().includes(q);
        if (!matchName && !matchDesc && !matchCat) {
          return false;
        }
      }

      return true;
    });
  }, [activeProductList, selectedCategory, vegOnlyFilter, searchQuery]);

  // Cart operations
  const handleUpdateQuantity = (productId: string, newQty: number) => {
    setCartItems((prev) => {
      const copy = { ...prev };
      if (newQty <= 0) {
        delete copy[productId];
      } else {
        copy[productId] = newQty;
      }
      return copy;
    });
  };

  const handleClearCart = () => {
    setCartItems({});
  };

  // Compute Active Cart Totals for sticky floating bar
  const cartItemList = useMemo(() => {
    return Object.entries(cartItems)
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
  }, [cartItems, productsMap]);

  const cartTotals = useMemo(() => {
    return calculateDeliveryCartTotals(cartItemList);
  }, [cartItemList]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans pb-32 selection:bg-amber-500 selection:text-slate-950">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 shadow-xl">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20 shrink-0">
              <Coffee className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-base sm:text-lg tracking-tight text-white leading-tight">
                  BATCHELOR'S CAFE
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-extrabold uppercase font-mono tracking-wider">
                  Home Delivery
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">
                Freshly Brewed & Prepared in Bharuch
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCartModalOpen(true)}
              className="relative p-2.5 rounded-2xl bg-slate-800 hover:bg-slate-750 text-white border border-slate-700 transition cursor-pointer flex items-center gap-2"
              aria-label="View Cart"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              {cartTotals.totalItemCount > 0 && (
                <span className="bg-amber-500 text-slate-950 font-black text-[11px] font-mono px-1.5 py-0.2 rounded-full">
                  {cartTotals.totalItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Search & Diet Filter Bar */}
        <div className="max-w-4xl mx-auto px-4 pb-3 pt-1 space-y-2.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search coffee, garlic bread, pizza, burger..."
                className="w-full pl-10 pr-4 py-2 bg-slate-950/80 text-white placeholder-slate-500 rounded-xl text-xs font-medium focus:outline-hidden focus:ring-2 focus:ring-amber-500 border border-slate-800"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={() => setVegOnlyFilter(!vegOnlyFilter)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 border cursor-pointer ${
                vegOnlyFilter
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300 shadow-xs'
                  : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Leaf className="w-3.5 h-3.5 text-emerald-400" />
              <span>Veg Only</span>
            </button>
          </div>

          {/* Category Chips Horizontal Scroll */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
            {categoriesList.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20 font-black'
                    : 'bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-4xl mx-auto px-4 pt-4 space-y-4">
        {/* Prominent Rapido Delivery Model Notice */}
        <section className="bg-amber-950/40 border border-amber-500/30 rounded-3xl p-4 sm:p-5 shadow-lg space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              <Truck className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black text-amber-300 uppercase tracking-wider">
                DELIVERY INFORMATION
              </h2>
              <span className="text-[11px] text-amber-200/80 font-mono">
                Rapido Delivery Partner Model • Bharuch
              </span>
            </div>
          </div>

          <div className="text-xs text-amber-100/90 leading-relaxed space-y-1 pt-1 font-medium">
            <p>• Food orders are prepaid.</p>
            <p>• Delivery is arranged separately through <strong>Rapido</strong>.</p>
            <p>
              • Delivery charges are <strong>NOT included in your food bill</strong> and must be paid directly to the delivery partner.
            </p>
          </div>
        </section>

        {/* Section Heading with Count */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-white uppercase tracking-wider font-mono">
              {selectedCategory === 'ALL' ? 'Full Delivery Menu' : selectedCategory}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              ({filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'})
            </span>
          </div>

          <span className="text-[10px] text-emerald-400 font-bold font-mono uppercase flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Prepaid Only</span>
          </span>
        </div>

        {/* Products Grid */}
        {filteredProducts.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-white">No items found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              No menu items match your search or filter criteria. Try adjusting your search query.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setVegOnlyFilter(false);
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredProducts.map((product) => {
              const deliveryPrice = getHomeDeliveryPrice(product);
              const currentQty = cartItems[product.id] || 0;

              return (
                <div
                  key={product.id}
                  className="bg-slate-900/90 border border-slate-800 hover:border-slate-700 rounded-2xl overflow-hidden flex flex-col justify-between shadow-md transition group"
                >
                  {/* Top Image Container */}
                  <div className="relative aspect-16/10 bg-slate-950 overflow-hidden">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      category={product.category}
                      variant="qr_menu"
                    />

                    {/* Veg Badge */}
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

                    {/* Category Label */}
                    <div className="absolute bottom-2 left-2">
                      <span className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-700/80 text-slate-300 text-[10px] font-mono uppercase tracking-wider backdrop-blur-xs">
                        {product.category}
                      </span>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-black text-sm text-white leading-tight">
                        {product.name}
                      </h3>
                      {product.description && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                    </div>

                    {/* Pricing & Add to Cart Controls */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <div>
                        <span className="text-[10px] font-mono text-slate-400 block leading-none">
                          Home Delivery
                        </span>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-base font-black text-amber-400 font-mono">
                            ₹{deliveryPrice}
                          </span>
                          {product.homeDeliveryPrice && product.homeDeliveryPrice !== product.price && (
                            <span className="text-[10px] text-slate-500 line-through font-mono">
                              ₹{product.price}
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        {currentQty === 0 ? (
                          <button
                            onClick={() => handleUpdateQuantity(product.id, 1)}
                            className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center gap-1 shadow-sm"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>ADD</span>
                          </button>
                        ) : (
                          <div className="flex items-center bg-slate-950 border border-amber-500/60 rounded-xl p-0.5">
                            <button
                              onClick={() => handleUpdateQuantity(product.id, currentQty - 1)}
                              className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition cursor-pointer"
                              title="Decrease"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-mono font-black text-amber-300">
                              {currentQty}
                            </span>
                            <button
                              onClick={() => handleUpdateQuantity(product.id, currentQty + 1)}
                              className="w-6 h-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center font-bold transition cursor-pointer"
                              title="Increase"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Sticky Bottom Cart Bar */}
      {cartTotals.totalItemCount > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-40 p-3 sm:p-4 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent pointer-events-none">
          <div className="max-w-md mx-auto pointer-events-auto">
            <div
              onClick={() => setIsCartModalOpen(true)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-2xl p-3 sm:p-3.5 shadow-2xl flex items-center justify-between cursor-pointer transition transform active:scale-98"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center font-black text-xs font-mono">
                  {cartTotals.totalItemCount}
                </div>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider block leading-none">
                    {cartTotals.totalItemCount === 1 ? '1 Item in Cart' : `${cartTotals.totalItemCount} Items in Cart`}
                  </span>
                  <span className="text-sm font-black font-mono">
                    ₹{cartTotals.totalFoodPayment}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 text-xs font-black uppercase tracking-wider bg-slate-950/10 px-3 py-1.5 rounded-xl">
                <span>View Cart</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Delivery Cart Modal */}
      <DeliveryCartModal
        isOpen={isCartModalOpen}
        onClose={() => setIsCartModalOpen(false)}
        cartItems={cartItems}
        productsMap={productsMap}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={handleClearCart}
      />
    </div>
  );
};
