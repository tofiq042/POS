import { PaperWidth, encodeDrawerKick } from '../utils/escposEncoder';

export interface ThermalPrinterConfig {
  bridgeUrl: string;
  printerName: string;
  paperWidth: PaperWidth;
  alwaysOpenDrawer: boolean;
  drawerPin: 2 | 5;
}

const STORAGE_KEY = 'batchelors_thermal_printer_config';

const DEFAULT_CONFIG: ThermalPrinterConfig = {
  bridgeUrl: 'http://127.0.0.1:9100',
  printerName: '',
  paperWidth: '80mm',
  alwaysOpenDrawer: true,
  drawerPin: 2,
};

// Get stored printer configuration
export function getPrinterConfig(): ThermalPrinterConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bridgeUrl: parsed.bridgeUrl || DEFAULT_CONFIG.bridgeUrl,
        printerName: parsed.printerName !== undefined ? parsed.printerName : DEFAULT_CONFIG.printerName,
        paperWidth: parsed.paperWidth || DEFAULT_CONFIG.paperWidth,
        alwaysOpenDrawer: parsed.alwaysOpenDrawer !== undefined ? Boolean(parsed.alwaysOpenDrawer) : DEFAULT_CONFIG.alwaysOpenDrawer,
        drawerPin: parsed.drawerPin === 5 ? 5 : 2,
      };
    }
  } catch (err) {
    console.error('Error reading printer config:', err);
  }
  return { ...DEFAULT_CONFIG };
}

// Save printer configuration
export function savePrinterConfig(config: Partial<ThermalPrinterConfig>): ThermalPrinterConfig {
  const current = getPrinterConfig();
  const updated = { ...current, ...config };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  notifyStatusChange();
  return updated;
}

// Status Subscriber logic
export interface PrinterStatus {
  connected: boolean;
  bridgeUrl: string;
  printerName: string;
  checking: boolean;
  lastCheckedAt?: Date;
  error?: string;
}

let cachedStatus: PrinterStatus = {
  connected: false,
  bridgeUrl: DEFAULT_CONFIG.bridgeUrl,
  printerName: '',
  checking: false,
};

type StatusListener = (status: PrinterStatus) => void;
const statusListeners: Set<StatusListener> = new Set();

export function subscribePrinterStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  // Send current cached status
  listener(cachedStatus);
  // Trigger async check
  checkBridgeHealth();
  return () => {
    statusListeners.delete(listener);
  };
}

function notifyStatusChange() {
  const config = getPrinterConfig();
  cachedStatus.bridgeUrl = config.bridgeUrl;
  cachedStatus.printerName = config.printerName;
  statusListeners.forEach((fn) => fn(cachedStatus));
}

/**
 * Checks if the local print bridge at 127.0.0.1:9100 is running
 */
export async function checkBridgeHealth(overrideUrl?: string): Promise<{ reachable: boolean; message: string }> {
  const config = getPrinterConfig();
  const bridgeUrl = (overrideUrl || config.bridgeUrl || DEFAULT_CONFIG.bridgeUrl).replace(/\/+$/, '');

  cachedStatus.checking = true;
  notifyStatusChange();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2000); // 2 second timeout

  try {
    const res = await fetch(`${bridgeUrl}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      cachedStatus.connected = true;
      cachedStatus.checking = false;
      cachedStatus.lastCheckedAt = new Date();
      cachedStatus.error = undefined;
      notifyStatusChange();
      return { reachable: true, message: 'Local print bridge is online and ready.' };
    } else {
      throw new Error(`Bridge returned HTTP status ${res.status}`);
    }
  } catch (err: any) {
    clearTimeout(timeoutId);
    cachedStatus.connected = false;
    cachedStatus.checking = false;
    cachedStatus.lastCheckedAt = new Date();
    cachedStatus.error = err.name === 'AbortError' ? 'Bridge health check timed out (127.0.0.1:9100 unreachable)' : err.message;
    notifyStatusChange();

    return {
      reachable: false,
      message: 'Print bridge not running — start it on this PC, or use browser print instead.',
    };
  }
}

/**
 * Fetches available system printers from the local bridge at GET /printers
 */
export async function fetchAvailablePrinters(overrideUrl?: string): Promise<string[]> {
  const config = getPrinterConfig();
  const bridgeUrl = (overrideUrl || config.bridgeUrl || DEFAULT_CONFIG.bridgeUrl).replace(/\/+$/, '');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`${bridgeUrl}/printers`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return [];
    }

    const data = await res.json();
    if (Array.isArray(data)) {
      return data.map((item) => (typeof item === 'string' ? item : item.name || item.printerName || String(item)));
    } else if (data && Array.isArray(data.printers)) {
      return data.printers.map((item: any) => (typeof item === 'string' ? item : item.name || item.printerName || String(item)));
    }
    return [];
  } catch (err) {
    clearTimeout(timeoutId);
    console.warn('Could not fetch printers from local bridge:', err);
    return [];
  }
}

/**
 * Convert Uint8Array to base64 string
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const CHUNK_SIZE = 1024;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Sends base64-encoded ESC/POS bytes directly to local print bridge POST /print
 */
export async function sendToPrinterBridge(
  escposBytes: Uint8Array,
  overridePrinterName?: string
): Promise<{ success: boolean; error?: string }> {
  const tBridgeStart = performance.now();
  const config = getPrinterConfig();
  const bridgeUrl = config.bridgeUrl.replace(/\/+$/, '');
  const printerName = overridePrinterName !== undefined ? overridePrinterName : config.printerName;

  if (!printerName || printerName.trim() === '') {
    return {
      success: false,
      error: 'No printer name configured in Printer Settings. Please set your Windows printer name.',
    };
  }

  const tEncodeStart = performance.now();
  const base64Data = uint8ArrayToBase64(escposBytes);
  const tEncodeEnd = performance.now();
  console.log(`[Print Timing] Base64 Conversion: ${(tEncodeEnd - tEncodeStart).toFixed(2)}ms (${escposBytes.byteLength} bytes)`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 sec timeout

  try {
    const tPostStart = performance.now();
    const response = await fetch(`${bridgeUrl}/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        printerName: printerName.trim(),
        data: base64Data,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    const tPostEnd = performance.now();
    console.log(`[Print Timing] Bridge HTTP POST /print Network Latency: ${(tPostEnd - tPostStart).toFixed(2)}ms`);

    if (response.ok) {
      cachedStatus.connected = true;
      cachedStatus.lastCheckedAt = new Date();
      cachedStatus.error = undefined;
      notifyStatusChange();
      console.log(`[Print Timing] Total sendToPrinterBridge execution: ${(tPostEnd - tBridgeStart).toFixed(2)}ms`);
      return { success: true };
    } else {
      let errMsg = `Bridge returned status ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson.message || errJson.error) {
          errMsg = errJson.message || errJson.error;
        }
      } catch (e) {}
      return { success: false, error: errMsg };
    }
  } catch (err: any) {
    clearTimeout(timeoutId);
    cachedStatus.connected = false;
    notifyStatusChange();
    const msg = err.name === 'AbortError' ? 'Print job request timed out.' : err.message || 'Failed to communicate with local print bridge.';
    return { success: false, error: msg };
  }
}

/**
 * Sends ONLY the cash drawer kick command to open the connected cash drawer
 */
export async function triggerCashDrawerKick(
  pinOverride?: 2 | 5,
  overridePrinterName?: string
): Promise<{ success: boolean; error?: string }> {
  const config = getPrinterConfig();
  const pin = pinOverride || config.drawerPin || 2;
  const kickBytes = encodeDrawerKick(pin);
  return sendToPrinterBridge(kickBytes, overridePrinterName);
}
