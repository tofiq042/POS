export interface Product {
  id: string; // e.g. 'm1', 'P001'
  restaurantId: string; // e.g. 'batchelors_cafe'
  name: string;
  category: string;
  price: number;
  homeDeliveryPrice?: number; // Optional separate home delivery price
  homeDeliveryAvailable?: boolean; // Channel-specific delivery availability (defaults to true)
  shortCode?: string;
  description?: string;
  isVeg: boolean;
  isAvailable: boolean;

  // Cloudinary / Image metadata
  imageUrl?: string;
  imagePublicId?: string;
  imageProvider?: 'cloudinary' | 'custom_url';
  imageUpdatedAt?: string;

  createdAt?: string;
  updatedAt?: string;
}

export interface ProductImageAuditLog {
  id: string;
  restaurantId: string;
  userId: string;
  action: 'IMAGE_UPLOADED' | 'IMAGE_REPLACED' | 'IMAGE_REMOVED' | 'PRODUCT_IMPORTED' | 'PRODUCT_UPDATED' | 'PRODUCT_CREATED' | 'PRODUCT_DELETED';
  productId: string;
  productName: string;
  timestamp: string;
  details?: string;
}

export interface CloudinaryConfig {
  cloudName: string;
  uploadPreset: string;
  apiKey?: string;
}

export interface BulkImageMatchItem {
  file: File;
  fileName: string;
  fileSize: number;
  dataUrl: string;
  matchedProductId: string | null;
  matchedProductName: string | null;
  matchType: 'exact_id' | 'exact_name' | 'slug_match' | 'manual' | 'unmatched';
  uploadStatus: 'idle' | 'uploading' | 'success' | 'error';
  errorMessage?: string;
}

export interface ProductImportRow {
  rowNumber: number;
  productId: string;
  productName: string;
  category: string;
  price: number;
  isVeg: boolean;
  isAvailable: boolean;
  description?: string;
  imageUrl?: string;
  isValid: boolean;
  errors: string[];
  warnings: string[];
  actionType: 'create' | 'update' | 'skip';
}

export interface ProductImportValidationSummary {
  totalRows: number;
  validRows: ProductImportRow[];
  invalidRows: ProductImportRow[];
  createCount: number;
  updateCount: number;
  missingImageCount: number;
}
