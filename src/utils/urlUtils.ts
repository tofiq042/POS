/**
 * URL Utilities for Batchelor's Cafe QR Ordering System
 * Designed for public accessibility via Firebase Hosting.
 */

// Confirmed Firebase Hosting Production URL for Batchelor's Cafe QR Ordering
export const FIREBASE_HOSTING_URL = 'https://qr-order-c7e95.web.app';
export const PRODUCTION_QR_ORIGIN = 'https://qr-order-c7e95.web.app';

/**
 * Checks if a given URL or origin contains disallowed internal or legacy endpoints.
 */
export function isDisallowedOrigin(url: string): boolean {
  if (!url || typeof url !== 'string') return true;
  const lower = url.toLowerCase().trim();
  return (
    lower === '' ||
    lower.startsWith('my_') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0') ||
    lower.includes('ais-dev-') ||
    lower.includes('ais-pre-') ||
    lower.includes('.run.app') ||
    lower.includes('molten-caster-4t8c4.web.app') ||
    lower.includes('molten-caster-4t8c4.firebaseapp.com') ||
    lower.includes('vercel.app')
  );
}

/**
 * Validates whether a given URL is a valid, configured production public domain.
 */
export function isValidProductionUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return false;
  return !isDisallowedOrigin(trimmed);
}

/**
 * Resolves the public, unauthenticated base URL for Customer QR ordering.
 * 
 * Hierarchy:
 * 1. Explicit VITE_PUBLIC_APP_URL / VITE_APP_URL environment variable (if valid and not disallowed).
 * 2. Window location origin IF it is a genuine Firebase Hosting domain (*.web.app / *.firebaseapp.com) or custom domain and NOT disallowed.
 * 3. Fallback to production Firebase Hosting URL (https://qr-order-c7e95.web.app).
 */
export function getPublicAppOrigin(): string {
  // 1. Check if an explicit environment variable exists
  const metaEnv = (typeof import.meta !== 'undefined' && (import.meta as any).env) || {};
  const envUrl = (
    metaEnv.VITE_PUBLIC_APP_URL ||
    metaEnv.VITE_APP_URL ||
    metaEnv.APP_URL ||
    ''
  ).trim();

  if (isValidProductionUrl(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }

  // 2. Derive from window.location.origin if it is a genuine production Firebase Hosting domain or custom domain
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin;
    if (isValidProductionUrl(origin)) {
      return origin.replace(/\/+$/, '');
    }
  }

  // 3. Fallback to confirmed production Firebase Hosting URL
  return PRODUCTION_QR_ORIGIN;
}

/**
 * Generates the full customer ordering URL for a specific table (1 to 6).
 */
export function getCustomerOrderUrl(tableId: number, customOrigin?: string): string {
  const base = customOrigin && customOrigin.trim() && isValidProductionUrl(customOrigin)
    ? customOrigin.trim().replace(/\/+$/, '')
    : getPublicAppOrigin();

  return `${base}/order?table=${tableId}`;
}

/**
 * Diagnostic logger for route and QR debugging
 */
export function logRouteDiagnostics(context: string, data: Record<string, any>) {
  if (process.env.NODE_ENV !== 'production' || typeof window !== 'undefined') {
    console.info(`[BatchelorsCafe Route Diagnostics - ${context}]`, {
      pathname: typeof window !== 'undefined' ? window.location.pathname : '',
      search: typeof window !== 'undefined' ? window.location.search : '',
      hash: typeof window !== 'undefined' ? window.location.hash : '',
      publicOrigin: getPublicAppOrigin(),
      ...data,
    });
  }
}
