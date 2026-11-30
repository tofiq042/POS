import { Product } from '../types/productTypes';
import { MenuItem } from '../data/menuData';
import { DeliveryCartItem } from '../types/deliveryOrderTypes';

/**
 * Centralized Home Delivery Price Resolution Helper.
 * 
 * Rules:
 * 1. If valid numeric homeDeliveryPrice exists and is > 0, return homeDeliveryPrice.
 * 2. Otherwise, fall back cleanly to standard price.
 * 3. Never mutates or alters the regular POS/QR dine-in price.
 */
export function getHomeDeliveryPrice(
  product: Product | MenuItem | { price: number; homeDeliveryPrice?: number | null }
): number {
  if (!product) return 0;

  if (
    'homeDeliveryPrice' in product &&
    typeof product.homeDeliveryPrice === 'number' &&
    !isNaN(product.homeDeliveryPrice) &&
    product.homeDeliveryPrice > 0
  ) {
    return Math.round(product.homeDeliveryPrice * 100) / 100;
  }

  return typeof product.price === 'number' && !isNaN(product.price) ? product.price : 0;
}

/**
 * Checks whether a product should be visible and orderable in the Home Delivery portal.
 * 
 * Rules:
 * 1. Must be available in general (isAvailable !== false).
 * 2. Must not be disabled for home delivery (homeDeliveryAvailable !== false).
 * 3. Existing products with undefined homeDeliveryAvailable remain visible by default (backward compatible).
 */
export function isProductAvailableForHomeDelivery(
  product: Product | MenuItem | { isAvailable?: boolean; homeDeliveryAvailable?: boolean }
): boolean {
  if (!product) return false;

  // Check general cafe item availability
  if ('isAvailable' in product && product.isAvailable === false) {
    return false;
  }

  // Check channel-specific home delivery toggle
  if ('homeDeliveryAvailable' in product && product.homeDeliveryAvailable === false) {
    return false;
  }

  return true;
}

/**
 * Calculates delivery cart totals according to the prepaid Rapido model.
 * 
 * Notice:
 * - Delivery fee is arranged and collected separately by the Rapido partner directly.
 * - Batchelor's Cafe does NOT charge delivery fee on the food bill.
 */
export function calculateDeliveryCartTotals(items: DeliveryCartItem[]): {
  subtotal: number;
  discountAmount: number;
  deliveryChargeNote: string;
  totalFoodPayment: number;
  totalItemCount: number;
} {
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const totalItemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const discountAmount = 0; // Offers foundation placeholder for Phase 1
  const totalFoodPayment = Math.max(0, subtotal - discountAmount);

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount,
    deliveryChargeNote: 'Paid directly to Rapido delivery partner',
    totalFoodPayment: Math.round(totalFoodPayment * 100) / 100,
    totalItemCount,
  };
}
