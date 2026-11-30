import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Product, ProductImageAuditLog } from '../types/productTypes';
import { MENU_ITEMS } from '../data/menuData';
import { removeUndefinedValues } from './firestoreService';

const PRODUCT_LOCAL_STORAGE_KEY_PREFIX = 'batchelors_cafe_products_';
const AUDIT_LOG_STORAGE_KEY_PREFIX = 'batchelors_cafe_product_audit_';

/**
 * Initialize default initial products from MENU_ITEMS for a restaurant
 */
export function getInitialProductsFromMenuData(restaurantId: string = 'batchelors_cafe'): Product[] {
  return MENU_ITEMS.map((item) => ({
    id: item.id,
    restaurantId,
    name: item.name,
    category: item.category,
    price: Number(item.price) || 0,
    shortCode: item.shortCode,
    description: item.description,
    isVeg: item.isVeg,
    isAvailable: true,
    imageUrl: item.image || undefined,
    imageProvider: item.image ? 'custom_url' : undefined,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
}

/**
 * Merges updated documents into a base master catalog, guaranteeing that NO
 * product is ever deleted or dropped when partial updates/snapshots are received.
 */
export function mergeProductsWithCatalog(
  baseCatalog: Product[],
  incomingDocs: (Product | (Partial<Product> & { id: string }))[]
): Product[] {
  // Map initialized with master baseline products
  const productMap = new Map<string, Product>();

  // 1. Populate base items
  for (const item of baseCatalog) {
    if (item && item.id) {
      productMap.set(item.id, { ...item });
    }
  }

  // 2. Overlay incoming items safely
  for (const incoming of incomingDocs) {
    if (!incoming || !incoming.id) continue;

    const existing = productMap.get(incoming.id);
    if (existing) {
      // Merge properties on top of existing product, preserving untargeted fields
      productMap.set(incoming.id, {
        ...existing,
        ...incoming,
        id: incoming.id,
        restaurantId: incoming.restaurantId || existing.restaurantId,
      } as Product);
    } else {
      // New custom product created by user
      productMap.set(incoming.id, incoming as Product);
    }
  }

  return Array.from(productMap.values());
}

/**
 * Read cached products from localStorage safely merged with default menu
 */
export function getLocalProducts(restaurantId: string = 'batchelors_cafe'): Product[] {
  const masterBase = getInitialProductsFromMenuData(restaurantId);

  if (typeof window === 'undefined') return masterBase;

  try {
    const raw = localStorage.getItem(`${PRODUCT_LOCAL_STORAGE_KEY_PREFIX}${restaurantId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Always merge with master base to ensure all default products are present
        const merged = mergeProductsWithCatalog(masterBase, parsed);
        return merged;
      }
    }
  } catch (e) {
    console.warn('Failed to parse local products from localStorage:', e);
  }

  setLocalProducts(restaurantId, masterBase);
  return masterBase;
}

/**
 * Write products to local cache
 */
export function setLocalProducts(restaurantId: string, products: Product[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      `${PRODUCT_LOCAL_STORAGE_KEY_PREFIX}${restaurantId}`,
      JSON.stringify(products)
    );
  } catch (e) {
    console.warn('Failed to save products to localStorage:', e);
  }
}

/**
 * Fetch products from Firestore with fallback to local cache
 */
export async function getProductsFromFirestore(restaurantId: string = 'batchelors_cafe'): Promise<Product[]> {
  const localBase = getLocalProducts(restaurantId);

  try {
    // 1. First check tenant-scoped subcollection: restaurants/{restaurantId}/products
    const tenantCollRef = collection(db, 'restaurants', restaurantId, 'products');
    const tenantSnap = await getDocs(tenantCollRef);

    const remoteDocs: Product[] = [];
    if (!tenantSnap.empty) {
      tenantSnap.forEach((d) => {
        remoteDocs.push({ ...d.data(), id: d.id, restaurantId } as Product);
      });
    }

    // 2. Also check top-level products collection if tenant subcollection was empty
    if (remoteDocs.length === 0) {
      const globalCollRef = collection(db, 'products');
      const q = query(globalCollRef, where('restaurantId', '==', restaurantId));
      const globalSnap = await getDocs(q);
      if (!globalSnap.empty) {
        globalSnap.forEach((d) => {
          remoteDocs.push({ ...d.data(), id: d.id, restaurantId } as Product);
        });
      }
    }

    if (remoteDocs.length > 0) {
      const merged = mergeProductsWithCatalog(localBase, remoteDocs);
      setLocalProducts(restaurantId, merged);
      return merged;
    }
  } catch (err) {
    console.warn('Error querying products from Firestore, using local catalog:', err);
  }

  return localBase;
}

/**
 * Real-time subscription to products for a restaurant.
 * Guarantees that partial Firestore updates/snapshots MERGE safely with the complete catalog,
 * so updating one product NEVER causes other products to disappear.
 */
export function subscribeProducts(
  restaurantId: string = 'batchelors_cafe',
  onUpdate: (products: Product[]) => void
): () => void {
  // Emit initial full local catalog immediately
  const initial = getLocalProducts(restaurantId);
  onUpdate(initial);

  // Subscribe to tenant-scoped collection: restaurants/{restaurantId}/products
  const tenantCollRef = collection(db, 'restaurants', restaurantId, 'products');

  const unsubscribeTenant = onSnapshot(
    tenantCollRef,
    (snap) => {
      if (!snap.empty) {
        const remoteList: Product[] = [];
        snap.forEach((d) => {
          remoteList.push({ ...d.data(), id: d.id, restaurantId } as Product);
        });
        // Merge remote updates with current local catalog
        const currentLocal = getLocalProducts(restaurantId);
        const merged = mergeProductsWithCatalog(currentLocal, remoteList);
        setLocalProducts(restaurantId, merged);
        onUpdate(merged);
      }
    },
    (err) => {
      console.warn('Tenant products Firestore subscription error:', err);
    }
  );

  return () => {
    unsubscribeTenant();
  };
}

/**
 * Save or update an individual product.
 * Isolated update targeting ONLY the specified product.
 */
export async function saveOrUpdateProduct(product: Product): Promise<void> {
  const restaurantId = product.restaurantId || 'batchelors_cafe';

  const clean = removeUndefinedValues({
    ...product,
    restaurantId,
    updatedAt: new Date().toISOString(),
  }) as Product;

  // 1. Update local cache immediately without touching other products
  const current = getLocalProducts(restaurantId);
  const updatedList = mergeProductsWithCatalog(current, [clean]);
  setLocalProducts(restaurantId, updatedList);

  // 2. Persist to Firestore:
  // Primary multi-tenant path: restaurants/{restaurantId}/products/{productId}
  try {
    const tenantDocRef = doc(db, 'restaurants', restaurantId, 'products', clean.id);
    await setDoc(
      tenantDocRef,
      {
        ...clean,
        updatedAtTimestamp: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.error('Error saving product to tenant Firestore subcollection:', err);
  }

  // 3. Mirror to top-level products collection for backwards compatibility
  try {
    const globalDocRef = doc(db, 'products', clean.id);
    await setDoc(
      globalDocRef,
      {
        ...clean,
        updatedAtTimestamp: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Non-fatal
  }
}

/**
 * Update an existing product's image ONLY.
 * Performs an isolated, surgical update of the target product's imageUrl without altering
 * any other product or other fields of this product.
 */
export async function updateProductImage(
  productId: string,
  restaurantId: string = 'batchelors_cafe',
  imageData: {
    imageUrl: string;
    imagePublicId?: string;
    imageProvider?: 'cloudinary' | 'custom_url';
  }
): Promise<void> {
  const current = getLocalProducts(restaurantId);
  let target = current.find((p) => p.id === productId);

  if (!target) {
    // Fallback: search in initial menu data
    const initial = getInitialProductsFromMenuData(restaurantId);
    target = initial.find((p) => p.id === productId);
  }

  if (!target) {
    throw new Error(`Product "${productId}" not found in catalog.`);
  }

  const updatedProduct: Product = {
    ...target,
    imageUrl: imageData.imageUrl,
    imagePublicId: imageData.imagePublicId,
    imageProvider: imageData.imageProvider || 'cloudinary',
    imageUpdatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Perform isolated atomic update
  await saveOrUpdateProduct(updatedProduct);

  // Record audit log
  await recordProductAuditLog({
    restaurantId,
    userId: 'staff',
    action: target.imageUrl ? 'IMAGE_REPLACED' : 'IMAGE_UPLOADED',
    productId: target.id,
    productName: target.name,
    timestamp: new Date().toISOString(),
    details: `Image updated to ${imageData.imageUrl.slice(0, 50)}...`,
  });
}

/**
 * Remove an existing product's image ONLY.
 * Performs an isolated update of the target product's image fields without modifying
 * any other product.
 */
export async function removeProductImage(
  productId: string,
  restaurantId: string = 'batchelors_cafe'
): Promise<void> {
  const current = getLocalProducts(restaurantId);
  const target = current.find((p) => p.id === productId);
  if (!target) return;

  const updatedProduct: Product = {
    ...target,
    imageUrl: undefined,
    imagePublicId: undefined,
    imageProvider: undefined,
    imageUpdatedAt: undefined,
    updatedAt: new Date().toISOString(),
  };

  await saveOrUpdateProduct(updatedProduct);

  await recordProductAuditLog({
    restaurantId,
    userId: 'staff',
    action: 'IMAGE_REMOVED',
    productId: target.id,
    productName: target.name,
    timestamp: new Date().toISOString(),
    details: `Removed image from ${target.name}`,
  });
}

/**
 * Bulk save or import products safely preserving existing catalog
 */
export async function bulkSaveProducts(
  restaurantId: string = 'batchelors_cafe',
  newProducts: Product[],
  overwriteExistingImages: boolean = false
): Promise<{ created: number; updated: number }> {
  const current = getLocalProducts(restaurantId);
  const currentMap = new Map(current.map((p) => [p.id, p]));

  let created = 0;
  let updated = 0;

  const mergedList: Product[] = [...current];

  for (const item of newProducts) {
    const existing = currentMap.get(item.id);
    if (existing) {
      const finalImageUrl = (!overwriteExistingImages && existing.imageUrl)
        ? existing.imageUrl
        : (item.imageUrl || existing.imageUrl);

      const finalPublicId = (!overwriteExistingImages && existing.imagePublicId)
        ? existing.imagePublicId
        : (item.imagePublicId || existing.imagePublicId);

      const updatedProd: Product = {
        ...existing,
        ...item,
        restaurantId,
        imageUrl: finalImageUrl,
        imagePublicId: finalPublicId,
        updatedAt: new Date().toISOString(),
      };

      const idx = mergedList.findIndex((p) => p.id === item.id);
      if (idx >= 0) mergedList[idx] = updatedProd;
      updated++;

      try {
        const docRef = doc(db, 'restaurants', restaurantId, 'products', item.id);
        await setDoc(docRef, removeUndefinedValues(updatedProd), { merge: true });
      } catch {}
    } else {
      const newProd: Product = { ...item, restaurantId };
      mergedList.push(newProd);
      created++;
      try {
        const docRef = doc(db, 'restaurants', restaurantId, 'products', item.id);
        await setDoc(docRef, removeUndefinedValues(newProd), { merge: true });
      } catch {}
    }
  }

  setLocalProducts(restaurantId, mergedList);

  await recordProductAuditLog({
    restaurantId,
    userId: 'staff',
    action: 'PRODUCT_IMPORTED',
    productId: 'bulk',
    productName: `${newProducts.length} items`,
    timestamp: new Date().toISOString(),
    details: `Imported ${newProducts.length} products (Created: ${created}, Updated: ${updated})`,
  });

  return { created, updated };
}

/**
 * Delete a product safely from catalog and Firestore
 */
export async function deleteProduct(productId: string, restaurantId: string = 'batchelors_cafe'): Promise<void> {
  const current = getLocalProducts(restaurantId);
  const target = current.find((p) => p.id === productId);
  const filtered = current.filter((p) => p.id !== productId);
  setLocalProducts(restaurantId, filtered);

  try {
    const tenantDocRef = doc(db, 'restaurants', restaurantId, 'products', productId);
    await deleteDoc(tenantDocRef);
  } catch (err) {
    console.error('Error deleting product from tenant subcollection:', err);
  }

  try {
    const globalDocRef = doc(db, 'products', productId);
    await deleteDoc(globalDocRef);
  } catch {}

  if (target) {
    await recordProductAuditLog({
      restaurantId,
      userId: 'staff',
      action: 'PRODUCT_DELETED',
      productId: target.id,
      productName: target.name,
      timestamp: new Date().toISOString(),
      details: `Deleted product ${target.name}`,
    });
  }
}

/**
 * Record Product & Image Audit Log
 */
export async function recordProductAuditLog(
  log: Omit<ProductImageAuditLog, 'id'>
): Promise<void> {
  const logWithId: ProductImageAuditLog = {
    ...log,
    id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
  };

  if (typeof window !== 'undefined') {
    try {
      const key = `${AUDIT_LOG_STORAGE_KEY_PREFIX}${log.restaurantId}`;
      const raw = localStorage.getItem(key);
      const list: ProductImageAuditLog[] = raw ? JSON.parse(raw) : [];
      list.unshift(logWithId);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 100)));
    } catch {}
  }

  try {
    const docRef = doc(db, 'product_audit_logs', logWithId.id);
    await setDoc(docRef, removeUndefinedValues(logWithId));
  } catch {}
}

/**
 * Get product audit logs
 */
export function getProductAuditLogs(restaurantId: string = 'batchelors_cafe'): ProductImageAuditLog[] {
  if (typeof window === 'undefined') return [];
  try {
    const key = `${AUDIT_LOG_STORAGE_KEY_PREFIX}${restaurantId}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

