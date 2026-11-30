import { TableBill } from '../types/billingTypes';
import { getStoredLogo } from './logoStorage';

export type PaperWidth = '58mm' | '80mm';

// ESC/POS Commands
const ESC = 0x1b;
const GS = 0x1d;

const CMD_INIT = new Uint8Array([ESC, 0x40]); // Initialize
const CMD_ALIGN_LEFT = new Uint8Array([ESC, 0x61, 0x00]);
const CMD_ALIGN_CENTER = new Uint8Array([ESC, 0x61, 0x01]);
const CMD_ALIGN_RIGHT = new Uint8Array([ESC, 0x61, 0x02]);

const CMD_TEXT_NORMAL = new Uint8Array([GS, 0x21, 0x00]); // Normal text size
const CMD_TEXT_DOUBLE_HEIGHT = new Uint8Array([GS, 0x21, 0x01]); // Double height
const CMD_TEXT_DOUBLE_WIDTH = new Uint8Array([GS, 0x21, 0x10]); // Double width
const CMD_TEXT_DOUBLE_SIZE = new Uint8Array([GS, 0x21, 0x11]); // Double width & height

const CMD_BOLD_ON = new Uint8Array([ESC, 0x45, 0x01]);
const CMD_BOLD_OFF = new Uint8Array([ESC, 0x45, 0x00]);

const CMD_FEED_3 = new Uint8Array([ESC, 0x64, 0x03]); // Feed 3 lines
const CMD_CUT_FULL = new Uint8Array([GS, 0x56, 0x00]); // Full cut
const CMD_CUT_PARTIAL = new Uint8Array([GS, 0x56, 0x01]); // Partial cut

// Helper to concatenate multiple Uint8Arrays
function concatArrays(arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((acc, curr) => acc + curr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

// Convert string to bytes (using ASCII / CP437 with Rupee fallback)
function stringToBytes(str: string): Uint8Array {
  // Replace Rupee symbol ₹ with "Rs. " or "Rs " for maximum thermal printer compatibility
  const sanitized = str.replace(/₹/g, 'Rs ');
  const encoder = new TextEncoder();
  return encoder.encode(sanitized + '\n');
}

// Format line helper to pad left/right for receipt columns
function formatTwoColumns(left: string, right: string, width: number): string {
  const maxLeft = width - right.length - 1;
  let trimmedLeft = left;
  if (trimmedLeft.length > maxLeft) {
    trimmedLeft = trimmedLeft.substring(0, maxLeft);
  }
  const spaces = width - trimmedLeft.length - right.length;
  return trimmedLeft + ' '.repeat(Math.max(1, spaces)) + right;
}

function formatThreeColumns(col1: string, col2: string, col3: string, width: number): string {
  // Col2 (qty) fixed 4 chars, col3 (amount) fixed 8 chars
  const col2Fixed = col2.padStart(4, ' ');
  const col3Fixed = col3.padStart(9, ' ');
  const maxCol1 = width - col2Fixed.length - col3Fixed.length;
  let trimmed1 = col1;
  if (trimmed1.length > maxCol1) {
    trimmed1 = trimmed1.substring(0, maxCol1);
  }
  const spaces = width - trimmed1.length - col2Fixed.length - col3Fixed.length;
  return trimmed1 + ' '.repeat(Math.max(1, spaces)) + col2Fixed + col3Fixed;
}

function getDividerLine(width: number): string {
  return '-'.repeat(width);
}

function getDoubleDividerLine(width: number): string {
  return '='.repeat(width);
}

/**
 * Encodes ESC/POS command to pulse open the electronic cash drawer
 * Command: ESC p m t1 t2
 * Hex bytes: 0x1B, 0x70, m (0x00 for pin 2, 0x01 for pin 5), 0x19 (50ms pulse), 0xFA (500ms pulse off)
 */
export function encodeDrawerKick(pin: 2 | 5 = 2): Uint8Array {
  const m = pin === 5 ? 0x01 : 0x00;
  return new Uint8Array([ESC, 0x70, m, 0x19, 0xfa]);
}

/**
 * Encodes a Retail Invoice into ESC/POS commands
 */
export function encodeBillEscpos(
  bill: TableBill,
  paperWidth: PaperWidth = '80mm',
  currentDateStr?: string,
  drawerOptions?: { alwaysOpenDrawer?: boolean; drawerPin?: 2 | 5 }
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const chunks: Uint8Array[] = [];

  const dateFormatted = currentDateStr || new Date().toLocaleDateString('en-GB');
  const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  // 1. Initialize
  chunks.push(CMD_INIT);

  // 2. Header
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_SIZE);
  chunks.push(stringToBytes("BATCHELOR'S CAFE"));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes("SHOP NO. 8, MILLENIUM ARCADE,"));
  chunks.push(stringToBytes("OPP. SVMIT COLLEGE, BHOLAV, BHARUCH"));

  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("--- RETAIL INVOICE ---"));
  chunks.push(CMD_BOLD_OFF);

  // 3. Bill & Customer Info
  chunks.push(CMD_ALIGN_LEFT);
  chunks.push(stringToBytes(`Date : ${dateFormatted}, ${timeFormatted}`));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(`Cust : ${bill.customerName || 'Walk-In Customer'}`));
  chunks.push(CMD_BOLD_OFF);
  const tableLabel = bill.tableId === 0 || bill.orderType === 'TAKEAWAY' ? 'Takeaway' : `Table: ${bill.tableId}`;
  chunks.push(stringToBytes(formatTwoColumns(`Bill No: #${bill.billNo}`, tableLabel, cols)));
  chunks.push(stringToBytes(`Pay Mode: ${bill.payment?.method || 'CASH'}`));

  // 4. Divider & Items Table Header
  chunks.push(stringToBytes(getDividerLine(cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatThreeColumns("Item Name", "Qty", "Amount", cols)));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(getDividerLine(cols)));

  // 5. Item Rows
  if (bill.items.length === 0) {
    chunks.push(CMD_ALIGN_CENTER);
    chunks.push(stringToBytes("[ No items added ]"));
    chunks.push(CMD_ALIGN_LEFT);
  } else {
    for (const item of bill.items) {
      const line = formatThreeColumns(
        item.name,
        item.qty.toString(),
        item.total.toFixed(2),
        cols
      );
      chunks.push(stringToBytes(line));
    }
  }

  // 6. Subtotal & Discounts
  chunks.push(stringToBytes(getDividerLine(cols)));
  chunks.push(stringToBytes(formatTwoColumns(`Sub Total (${totalQty} items)`, `Rs ${bill.subTotal.toFixed(2)}`, cols)));

  if (bill.discount > 0) {
    chunks.push(stringToBytes(formatTwoColumns("(-) Discount", `Rs ${bill.discount.toFixed(2)}`, cols)));
  }

  // 7. Grand Total
  chunks.push(stringToBytes(getDoubleDividerLine(cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_HEIGHT);
  chunks.push(stringToBytes(formatTwoColumns("GRAND TOTAL", `Rs ${bill.grandTotal.toFixed(2)}`, cols)));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(getDoubleDividerLine(cols)));

  // 8. Payment Breakdown
  if (bill.payment?.method === 'CASH' && (bill.payment?.tenderedCash || 0) > 0) {
    chunks.push(stringToBytes(formatTwoColumns("Cash Tendered", `Rs ${(bill.payment.tenderedCash).toFixed(2)}`, cols)));
    if ((bill.payment?.changeGiven || 0) > 0) {
      chunks.push(stringToBytes(formatTwoColumns("Change Returned", `Rs ${(bill.payment.changeGiven).toFixed(2)}`, cols)));
    }
  } else if (bill.payment?.method === 'PART_PAYMENT') {
    chunks.push(stringToBytes(formatTwoColumns("Cash Portion", `Rs ${(bill.payment.cashAmount || 0).toFixed(2)}`, cols)));
    chunks.push(stringToBytes(formatTwoColumns("UPI Portion", `Rs ${(bill.payment.upiAmount || 0).toFixed(2)}`, cols)));
  }

  // 9. Footer & Paper Cut
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(stringToBytes("\nThank You! Visit Again"));
  chunks.push(stringToBytes("E & O.E"));

  chunks.push(CMD_FEED_3);
  chunks.push(CMD_CUT_PARTIAL);

  // 10. Cash Drawer Kick Command (if enabled / cash involved)
  const alwaysOpen = drawerOptions?.alwaysOpenDrawer !== false;
  const payMethod = (bill.payment?.method || '').toUpperCase();
  const hasCash =
    payMethod === 'CASH' ||
    payMethod === 'PART_PAYMENT' ||
    payMethod === 'PART_PAY' ||
    payMethod === 'SPLIT' ||
    (bill.payment?.cashAmount && bill.payment.cashAmount > 0) ||
    ((bill as any).cashAmount && (bill as any).cashAmount > 0);

  if (alwaysOpen || hasCash) {
    const pin = drawerOptions?.drawerPin === 5 ? 5 : 2;
    chunks.push(encodeDrawerKick(pin));
  }

  return concatArrays(chunks);
}

/**
 * Encodes a Kitchen Order Ticket (KOT) into ESC/POS commands
 */
export function encodeKotEscpos(
  bill: TableBill,
  paperWidth: PaperWidth = '80mm',
  currentDateStr?: string
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const chunks: Uint8Array[] = [];

  const dateFormatted = currentDateStr || new Date().toLocaleDateString('en-GB');
  const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  // 1. Initialize
  chunks.push(CMD_INIT);

  // 2. Header Block (Clean centered header without logo)
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_SIZE);
  chunks.push(stringToBytes("KITCHEN TICKET"));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(stringToBytes("BATCHELOR'S CAFE"));
  chunks.push(CMD_BOLD_OFF);

  // Full-width dashed divider line after header
  chunks.push(stringToBytes(getDividerLine(cols)));

  // 3. Ticket Order Info Block
  chunks.push(CMD_ALIGN_LEFT);
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_HEIGHT);
  const kotHeaderLabel = bill.tableId === 0 || bill.orderType === 'TAKEAWAY' ? 'TAKEAWAY' : `TABLE ${bill.tableId}`;
  chunks.push(stringToBytes(formatTwoColumns(kotHeaderLabel, `TOKEN #${bill.tokenNo}`, cols)));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(`Date : ${dateFormatted}, ${timeFormatted}`));
  chunks.push(stringToBytes(`Server: ${bill.cashierName || 'biller'}`));
  chunks.push(stringToBytes(`Customer: ${bill.customerName || 'Dine-In'}`));

  // Full-width dashed divider line after order info
  chunks.push(stringToBytes(getDividerLine(cols)));

  // 4. Items Table Header (Item Name Left, Qty Right)
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("ITEM NAME", "QTY", cols)));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(getDividerLine(cols)));

  // 5. Items Rows (Regular font weight for item names matching Zomato reference)
  if (bill.items.length === 0) {
    chunks.push(CMD_ALIGN_CENTER);
    chunks.push(stringToBytes("[ NO ITEMS IN KOT ]"));
    chunks.push(CMD_ALIGN_LEFT);
  } else {
    for (const item of bill.items) {
      chunks.push(stringToBytes(formatTwoColumns(item.name, item.qty.toString(), cols)));

      if (item.note) {
        chunks.push(stringToBytes(`  * Note: ${item.note}`));
      }
    }
  }

  // 6. Item Summary
  chunks.push(stringToBytes(getDividerLine(cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("TOTAL ITEMS QTY", totalQty.toString(), cols)));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(getDividerLine(cols)));

  // 7. Footer & Paper Cut
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(stringToBytes("--- END OF KOT ---"));
  chunks.push(stringToBytes(getDividerLine(cols)));

  chunks.push(CMD_FEED_3);
  chunks.push(CMD_CUT_PARTIAL);

  return concatArrays(chunks);
}

export interface DayEndSummaryData {
  dateStr: string;
  openingCash: number;
  openingUpi: number;
  totalOpening: number;
  salesCash: number;
  salesUpi: number;
  totalSales: number;
  expensesCash: number;
  expensesUpi: number;
  totalExpenses: number;
  closingCash: number;
  closingUpi: number;
  totalClosing: number;
  netProfit: number;
  notes?: string;
}

/**
 * Encodes a Day End Financial Summary receipt into ESC/POS commands
 */
export function encodeDayEndSummaryEscpos(
  data: DayEndSummaryData,
  paperWidth: PaperWidth = '80mm'
): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const chunks: Uint8Array[] = [];
  const printTimestamp = `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`;

  // 1. Initialize
  chunks.push(CMD_INIT);

  // 2. Header
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_SIZE);
  chunks.push(stringToBytes("BATCHELOR'S CAFE"));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(stringToBytes("DAY-END SUMMARY"));
  chunks.push(stringToBytes(`Date: ${data.dateStr}`));
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDividerLine(cols)));

  // 3. Opening Balance Section
  chunks.push(CMD_ALIGN_LEFT);
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("[ OPENING BALANCE ]"));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(formatTwoColumns("Cash Opening", `Rs ${data.openingCash.toFixed(2)}`, cols)));
  chunks.push(stringToBytes(formatTwoColumns("UPI Opening", `Rs ${data.openingUpi.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("TOTAL OPENING", `Rs ${data.totalOpening.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDividerLine(cols)));

  // 4. Today's Sales Section
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("[ TODAY'S SALES ]"));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(formatTwoColumns("Cash Sales", `Rs ${data.salesCash.toFixed(2)}`, cols)));
  chunks.push(stringToBytes(formatTwoColumns("UPI/QR Sales", `Rs ${data.salesUpi.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("TOTAL GROSS SALES", `Rs ${data.totalSales.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDividerLine(cols)));

  // 5. Today's Expenses Section
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("[ TODAY'S EXPENSES ]"));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(formatTwoColumns("Cash Expenses", `Rs ${data.expensesCash.toFixed(2)}`, cols)));
  chunks.push(stringToBytes(formatTwoColumns("UPI Expenses", `Rs ${data.expensesUpi.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("TOTAL EXPENSES", `Rs ${data.totalExpenses.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDividerLine(cols)));

  // 6. Closing Balance Section
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("[ CLOSING BALANCE ]"));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes(formatTwoColumns("Closing Cash (Drawer)", `Rs ${data.closingCash.toFixed(2)}`, cols)));
  chunks.push(stringToBytes(formatTwoColumns("Closing UPI Account", `Rs ${data.closingUpi.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_HEIGHT);
  chunks.push(stringToBytes(formatTwoColumns("NET CLOSING TOTAL", `Rs ${data.totalClosing.toFixed(2)}`, cols)));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDividerLine(cols)));
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes(formatTwoColumns("Net Operating Profit", `Rs ${data.netProfit.toFixed(2)}`, cols)));
  chunks.push(CMD_BOLD_OFF);

  if (data.notes) {
    chunks.push(stringToBytes(getDividerLine(cols)));
    chunks.push(stringToBytes(`Notes: ${data.notes}`));
  }

  // 7. Footer
  chunks.push(stringToBytes(getDividerLine(cols)));
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(stringToBytes("--- END OF DAY-END SUMMARY ---"));
  chunks.push(stringToBytes(`Printed at: ${printTimestamp}`));
  chunks.push(stringToBytes(getDividerLine(cols)));

  chunks.push(CMD_FEED_3);
  chunks.push(CMD_CUT_PARTIAL);

  return concatArrays(chunks);
}

/**
 * Encodes a Test Receipt for testing thermal printer connectivity
 */
export function encodeTestReceiptEscpos(paperWidth: PaperWidth = '80mm'): Uint8Array {
  const cols = paperWidth === '58mm' ? 32 : 48;
  const chunks: Uint8Array[] = [];

  chunks.push(CMD_INIT);
  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(CMD_BOLD_ON);
  chunks.push(CMD_TEXT_DOUBLE_SIZE);
  chunks.push(stringToBytes("BATCHELOR'S CAFE"));
  chunks.push(CMD_TEXT_NORMAL);
  chunks.push(stringToBytes("Thermal Printer Test"));
  chunks.push(CMD_BOLD_OFF);

  chunks.push(stringToBytes(getDoubleDividerLine(cols)));
  chunks.push(CMD_ALIGN_LEFT);
  chunks.push(stringToBytes(`Paper Width: ${paperWidth}`));
  chunks.push(stringToBytes(`Date: ${new Date().toLocaleString('en-IN')}`));
  chunks.push(stringToBytes(`Status: USB/Bluetooth ESC/POS OK`));
  chunks.push(stringToBytes(getDividerLine(cols)));

  chunks.push(CMD_ALIGN_CENTER);
  chunks.push(CMD_BOLD_ON);
  chunks.push(stringToBytes("✅ CONNECTION SUCCESSFUL"));
  chunks.push(CMD_BOLD_OFF);
  chunks.push(stringToBytes("Your receipt printer is ready for billing!"));

  chunks.push(CMD_FEED_3);
  chunks.push(CMD_CUT_PARTIAL);

  return concatArrays(chunks);
}
