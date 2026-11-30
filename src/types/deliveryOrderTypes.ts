import { Product } from './productTypes';

/**
 * Supported Order Channels / Types in Batchelor's Cafe Architecture
 */
export type OrderChannelType = 'POS' | 'QR_DINE_IN' | 'HOME_DELIVERY' | 'PICKUP';

/**
 * Customer Home Delivery Address Model
 */
export interface DeliveryAddress {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  area: string;
  city: string;
  pincode: string;
}

/**
 * Customer Profile Info for Delivery Orders
 */
export interface DeliveryCustomerInfo {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  savedAddresses?: DeliveryAddress[];
}

/**
 * Item in the Home Delivery Cart
 */
export interface DeliveryCartItem {
  product: Product;
  quantity: number;
  unitPrice: number; // Evaluated home delivery price
  lineTotal: number; // unitPrice * quantity
}

/**
 * Delivery Order Foundation Model (for Phase 1 structure & future Cashfree integration)
 */
export interface HomeDeliveryOrderFoundation {
  orderId: string;
  orderType: 'HOME_DELIVERY';
  restaurantId: string;
  customer?: DeliveryCustomerInfo;
  deliveryAddress?: DeliveryAddress;
  items: {
    productId: string;
    name: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    imageUrl?: string;
    isVeg: boolean;
  }[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryPartner: 'RAPIDO';
  deliveryChargePaidDirectlyToRapido: boolean;
  totalFoodPayment: number;
  paymentMethod: 'ONLINE_PREPAID';
  paymentStatus: 'PENDING_PREPAID' | 'PAID' | 'FAILED';
  orderStatus:
    | 'DRAFT'
    | 'CONFIRMED'
    | 'PREPARING'
    | 'READY_FOR_PICKUP'
    | 'OUT_FOR_DELIVERY'
    | 'DELIVERED'
    | 'CANCELLED';
  specialInstructions?: string;
  createdAt: string;
  updatedAt: string;
}
