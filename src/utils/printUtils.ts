import { TableBill } from '../types/billingTypes';
import { getStoredLogo } from './logoStorage';
import {
  getPrinterConfig,
  checkBridgeHealth,
  sendToPrinterBridge,
} from '../services/thermalPrinterService';
import {
  encodeBillEscpos,
  encodeKotEscpos,
  encodeDayEndSummaryEscpos,
  DayEndSummaryData,
} from './escposEncoder';

export type { DayEndSummaryData };

/**
 * Prints a Retail Invoice.
 * Sends directly to Local Print Bridge (http://127.0.0.1:9100) via ESC/POS.
 * If bridge is unreachable or fails, falls back to the browser print dialog.
 */
export async function printThermalInvoice(
  bill: TableBill,
  currentDateStr?: string
): Promise<{ success: boolean; method: 'escpos' | 'browser'; message?: string }> {
  const tStart = performance.now();
  const config = getPrinterConfig();

  // 1. Try ESC/POS Thermal Printing directly via Local Print Bridge
  const tEncodeStart = performance.now();
  const escposBytes = encodeBillEscpos(bill, config.paperWidth, currentDateStr, {
    alwaysOpenDrawer: config.alwaysOpenDrawer,
    drawerPin: config.drawerPin,
  });
  const tEncodeEnd = performance.now();
  console.log(`[Print Timing] ESC/POS Invoice Encoding: ${(tEncodeEnd - tEncodeStart).toFixed(2)}ms`);

  const res = await sendToPrinterBridge(escposBytes);

  if (res.success) {
    const tTotal = performance.now() - tStart;
    console.log(`[Print Timing] Total printThermalInvoice Duration: ${tTotal.toFixed(2)}ms`);
    return { success: true, method: 'escpos', message: `Invoice sent to Thermal Printer (${config.printerName || 'Default'})` };
  } else {
    console.warn('Bridge printing failed, falling back to browser print dialog:', res.error);
  }

  // 2. Fallback to Browser Print Dialog if bridge is unreachable or write failed
  const logoUrl = getStoredLogo();
  const dateFormatted = currentDateStr || new Date().toLocaleDateString('en-GB');
  const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  const itemsHtml =
    bill.items.length === 0
      ? `<tr><td colspan="3" style="text-align:center; padding: 8px 0; color: #666; font-style: italic;">[ No items added ]</td></tr>`
      : bill.items
          .map(
            (item) => `
        <tr>
          <td style="text-align:left; font-weight:900; padding: 2px 0; font-size: 11px;">${item.name}</td>
          <td style="text-align:center; font-weight:900; padding: 2px 0; font-size: 11px;">${item.qty}</td>
          <td style="text-align:right; font-weight:900; padding: 2px 0; font-size: 11px;">${item.total.toFixed(2)}</td>
        </tr>
      `
          )
          .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Invoice #${bill.billNo} - Batchelors Cafe</title>
        <style>
          @page { size: 80mm auto; margin: 5mm 3mm; }
          body {
            font-family: 'Courier New', Courier, monospace, sans-serif;
            width: 74mm;
            margin: 0 auto;
            padding: 2mm 0;
            line-height: 1.6;
            color: #000;
            font-size: 13px;
            font-weight: 700;
            background: #fff;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .bold { font-weight: 900; }
          .dashed { border-bottom: 2px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; margin: 4px 0; }
          th, td { padding: 3px 0; font-size: 13px; }
          th { border-bottom: 2px solid #000; font-weight: 900; text-align: left; }
          img.logo-img { max-height: 55px; max-width: 180px; object-fit: contain; margin: 0 auto 4px auto; display: block; }
          .flex-between { display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="text-center">
          ${logoUrl ? `<img src="${logoUrl}" class="logo-img" alt="Logo" />` : ''}
          <div style="font-size: 16px; font-weight: 900; text-transform: uppercase; line-height: 1.3;">BATCHELOR'S CAFE</div>
          <div style="font-size: 11px; font-weight: 700; line-height: 1.3; margin-top: 2px;">
            SHOP NO. 8, MILLENIUM ARCADE, OPP. SVMIT COLLEGE,<br />
            BHOLAV, BHARUCH, GUJARAT, PIN: 392001
          </div>
          <div style="font-size: 14px; font-weight: 900; text-transform: uppercase; margin-top: 5px;">Retail Invoice</div>
        </div>

        <div style="margin-top: 6px; font-size: 11px;">
          <div>Date : ${dateFormatted}, ${timeFormatted}</div>
          <div style="font-size: 12px; font-weight: 900; margin-top: 2px;">${bill.customerName || 'Walk-In Customer'}</div>
          <div>Bill No: #${bill.billNo}</div>
          <div>Payment Mode: ${bill.payment?.method || 'Cash'}</div>
          <div>DR Ref : Table ${bill.tableId}</div>
        </div>

        <div class="dashed"></div>

        <table>
          <thead>
            <tr>
              <th style="text-align:left;">Item</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Amt</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="dashed"></div>

        <div style="font-size: 11px;">
          <div class="flex-between">
            <span>Sub Total</span>
            <span style="width: 30px; text-align: center;">${totalQty}</span>
            <span>${bill.subTotal.toFixed(2)}</span>
          </div>
          ${
            bill.discount > 0
              ? `
            <div class="flex-between" style="margin-top: 2px; color: #000;">
              <span>(-) Discount</span>
              <span>${bill.discount.toFixed(2)}</span>
            </div>
          `
              : ''
          }
        </div>

        <div class="dashed"></div>

        <div class="flex-between" style="font-size: 13px; font-weight: 900;">
          <span>TOTAL</span>
          <span>Rs ${bill.grandTotal.toFixed(2)}</span>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 11px; margin-top: 4px;">
          <div class="flex-between">
            <span>${
              bill.payment?.method === 'UPI'
                ? 'UPI :'
                : bill.payment?.method === 'PART_PAYMENT'
                ? 'Part Payment :'
                : 'Cash :'
            }</span>
            <span>Rs ${bill.grandTotal.toFixed(2)}</span>
          </div>
          ${
            bill.payment?.method === 'CASH' && (bill.payment?.tenderedCash || 0) > 0
              ? `
            <div class="flex-between">
              <span>Cash tendered:</span>
              <span>Rs ${bill.payment.tenderedCash.toFixed(2)}</span>
            </div>
          `
              : ''
          }
          ${
            bill.payment?.method === 'PART_PAYMENT'
              ? `
            <div class="flex-between">
              <span>Cash Portion:</span>
              <span>Rs ${(bill.payment.cashAmount || 0).toFixed(2)}</span>
            </div>
            <div class="flex-between">
              <span>UPI Portion:</span>
              <span>Rs ${(bill.payment.upiAmount || 0).toFixed(2)}</span>
            </div>
          `
              : ''
          }
        </div>

        <div class="text-right" style="font-size: 10px; font-weight: 900; margin-top: 14px;">
          E & O.E
        </div>
      </body>
    </html>
  `;

  const win = window.open('', '', 'width=420,height=650');
  if (win) {
    win.document.write(htmlContent);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  }

  return { success: false, method: 'browser', message: 'Print bridge not running — opened browser print fallback.' };
}

/**
 * Prints a Kitchen Order Ticket (KOT).
 * Sends directly to Local Print Bridge via ESC/POS.
 * If bridge is unreachable or fails, falls back to the browser print dialog.
 */
export async function printThermalKot(
  bill: TableBill,
  currentDateStr?: string
): Promise<{ success: boolean; method: 'escpos' | 'browser'; message?: string }> {
  const tStart = performance.now();
  const config = getPrinterConfig();

  // 1. Try ESC/POS Thermal Printing directly via Local Print Bridge
  const tEncodeStart = performance.now();
  const escposBytes = encodeKotEscpos(bill, config.paperWidth, currentDateStr);
  const tEncodeEnd = performance.now();
  console.log(`[Print Timing] ESC/POS KOT Encoding: ${(tEncodeEnd - tEncodeStart).toFixed(2)}ms`);

  const res = await sendToPrinterBridge(escposBytes);

  if (res.success) {
    const tTotal = performance.now() - tStart;
    console.log(`[Print Timing] Total printThermalKot Duration: ${tTotal.toFixed(2)}ms`);
    return { success: true, method: 'escpos', message: `KOT sent to Thermal Printer (${config.printerName || 'Default'})` };
  } else {
    console.warn('Bridge KOT printing failed, falling back to browser print dialog:', res.error);
  }

  // 2. Fallback to Browser Print Dialog if bridge is unreachable or write failed
  const dateFormatted = currentDateStr || new Date().toLocaleDateString('en-GB');
  const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });

  const totalQty = bill.items.reduce((sum, item) => sum + item.qty, 0);

  const itemsHtml =
    bill.items.length === 0
      ? `<tr><td colspan="2" style="text-align:center; padding: 8px 0; color:#666;">[ No items in KOT ]</td></tr>`
      : bill.items
          .map(
            (item) => `
        <tr>
          <td style="text-align:left; font-weight:400; font-size:12px; padding: 3px 0;">
            ${item.name}
            ${item.note ? `<br/><span style="font-size:10px; font-style:italic; color:#555;">* Note: ${item.note}</span>` : ''}
          </td>
          <td style="text-align:right; font-weight:700; font-size:13px; padding: 3px 0;">${item.qty}</td>
        </tr>
      `
          )
          .join('');

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>KOT #${bill.tokenNo} - Table ${bill.tableId}</title>
        <style>
          @page { size: 80mm auto; margin: 5mm 3mm; }
          body {
            font-family: 'Courier New', Courier, monospace, sans-serif;
            width: 74mm;
            margin: 0 auto;
            padding: 2mm 0;
            line-height: 1.5;
            color: #000;
            font-size: 13px;
            font-weight: 700;
            background: #fff;
          }
          .text-center { text-align: center; }
          .bold { font-weight: 900; }
          .dashed { border-bottom: 2px dashed #000; margin: 6px 0; }
          table { width: 100%; border-collapse: collapse; margin: 4px 0; }
          th, td { padding: 3px 0; font-size: 12px; }
          th { border-bottom: 2px solid #000; font-weight: 900; }
          .flex-between { display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="text-center">
          <div style="font-size: 18px; font-weight: 900; text-transform: uppercase; line-height: 1.2;">KITCHEN TICKET</div>
          <div style="font-size: 13px; font-weight: 900; text-transform: uppercase; margin-top: 2px;">BATCHELOR'S CAFE</div>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 11px; font-weight: 900;">
          <div class="flex-between" style="font-size: 14px;">
            <span>TABLE ${bill.tableId}</span>
            <span>TOKEN #${bill.tokenNo}</span>
          </div>
          <div style="margin-top: 3px;">Date : ${dateFormatted}, ${timeFormatted}</div>
          <div>Server: ${bill.cashierName || 'biller'}</div>
          <div>Customer: ${bill.customerName || 'Dine-In'}</div>
        </div>

        <div class="dashed"></div>

        <table>
          <thead>
            <tr style="font-weight: 900;">
              <th style="text-align:left;">ITEM NAME</th>
              <th style="text-align:right; width:50px;">QTY</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div class="dashed"></div>

        <div class="flex-between" style="font-size: 12px; font-weight: 900;">
          <span>TOTAL ITEMS QTY</span>
          <span>${totalQty}</span>
        </div>

        <div class="dashed"></div>

        <div class="text-center" style="font-size: 11px; font-weight: 900; margin-top: 8px;">
          --- END OF KOT ---
        </div>
      </body>
    </html>
  `;

  const win = window.open('', '', 'width=420,height=550');
  if (win) {
    win.document.write(htmlContent);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  }

  return { success: false, method: 'browser', message: 'Print bridge not running — opened browser print fallback.' };
}

/**
 * Prints a Day End Summary receipt.
 * Sends directly to Local Print Bridge via ESC/POS.
 * If bridge is unreachable or fails, falls back to the browser print dialog.
 */
export async function printDayEndSummary(
  data: DayEndSummaryData
): Promise<{ success: boolean; method: 'escpos' | 'browser'; message?: string }> {
  const tStart = performance.now();
  const config = getPrinterConfig();

  // 1. Try ESC/POS Thermal Printing directly via Local Print Bridge
  const tEncodeStart = performance.now();
  const escposBytes = encodeDayEndSummaryEscpos(data, config.paperWidth);
  const tEncodeEnd = performance.now();
  console.log(`[Print Timing] ESC/POS Day-End Encoding: ${(tEncodeEnd - tEncodeStart).toFixed(2)}ms`);

  const res = await sendToPrinterBridge(escposBytes);

  if (res.success) {
    const tTotal = performance.now() - tStart;
    console.log(`[Print Timing] Total printDayEndSummary Duration: ${tTotal.toFixed(2)}ms`);
    return { success: true, method: 'escpos', message: `Day-End Summary sent to Thermal Printer (${config.printerName || 'Default'})` };
  } else {
    console.warn('Bridge Day-End printing failed, falling back to browser print dialog:', res.error);
  }

  // 2. Fallback to Browser Print Dialog if bridge is unreachable or write failed
  const printTimestamp = `${new Date().toLocaleDateString('en-GB')}, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`;

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Day-End Summary - ${data.dateStr}</title>
        <style>
          @page { size: 80mm auto; margin: 5mm 3mm; }
          body {
            font-family: 'Courier New', Courier, monospace, sans-serif;
            width: 74mm;
            margin: 0 auto;
            padding: 2mm 0;
            line-height: 1.5;
            color: #000;
            font-size: 12px;
            font-weight: 700;
            background: #fff;
          }
          .text-center { text-align: center; }
          .bold { font-weight: 900; }
          .dashed { border-bottom: 2px dashed #000; margin: 6px 0; }
          .flex-between { display: flex; justify-content: space-between; }
        </style>
      </head>
      <body>
        <div class="text-center">
          <div style="font-size: 16px; font-weight: 900; text-transform: uppercase;">BATCHELOR'S CAFE</div>
          <div style="font-size: 13px; font-weight: 900; text-transform: uppercase; margin-top: 2px;">DAY-END SUMMARY</div>
          <div style="font-size: 12px; font-weight: 700;">Date: ${data.dateStr}</div>
        </div>

        <div class="dashed"></div>

        <div style="font-weight: 900; font-size: 12px;">[ OPENING BALANCE ]</div>
        <div class="flex-between"><span>Cash Opening</span><span>Rs ${data.openingCash.toFixed(2)}</span></div>
        <div class="flex-between"><span>UPI Opening</span><span>Rs ${data.openingUpi.toFixed(2)}</span></div>
        <div class="flex-between" style="font-weight: 900;"><span>TOTAL OPENING</span><span>Rs ${data.totalOpening.toFixed(2)}</span></div>

        <div class="dashed"></div>

        <div style="font-weight: 900; font-size: 12px;">[ TODAY'S SALES ]</div>
        <div class="flex-between"><span>Cash Sales</span><span>Rs ${data.salesCash.toFixed(2)}</span></div>
        <div class="flex-between"><span>UPI/QR Sales</span><span>Rs ${data.salesUpi.toFixed(2)}</span></div>
        <div class="flex-between" style="font-weight: 900;"><span>TOTAL GROSS SALES</span><span>Rs ${data.totalSales.toFixed(2)}</span></div>

        <div class="dashed"></div>

        <div style="font-weight: 900; font-size: 12px;">[ TODAY'S EXPENSES ]</div>
        <div class="flex-between"><span>Cash Expenses</span><span>Rs ${data.expensesCash.toFixed(2)}</span></div>
        <div class="flex-between"><span>UPI Expenses</span><span>Rs ${data.expensesUpi.toFixed(2)}</span></div>
        <div class="flex-between" style="font-weight: 900;"><span>TOTAL EXPENSES</span><span>Rs ${data.totalExpenses.toFixed(2)}</span></div>

        <div class="dashed"></div>

        <div style="font-weight: 900; font-size: 12px;">[ CLOSING BALANCE ]</div>
        <div class="flex-between"><span>Closing Cash (Drawer)</span><span>Rs ${data.closingCash.toFixed(2)}</span></div>
        <div class="flex-between"><span>Closing UPI Account</span><span>Rs ${data.closingUpi.toFixed(2)}</span></div>
        <div class="flex-between" style="font-weight: 900; font-size: 13px;"><span>NET CLOSING TOTAL</span><span>Rs ${data.totalClosing.toFixed(2)}</span></div>

        <div class="dashed"></div>

        <div class="flex-between" style="font-weight: 900;"><span>Net Operating Profit</span><span>Rs ${data.netProfit.toFixed(2)}</span></div>

        ${data.notes ? `<div class="dashed"></div><div style="font-size: 11px;">Notes: ${data.notes}</div>` : ''}

        <div class="dashed"></div>

        <div class="text-center" style="font-size: 11px; font-weight: 900; margin-top: 8px;">
          --- END OF DAY-END SUMMARY ---
          <div style="font-size: 10px; font-weight: 500; margin-top: 4px;">Printed at: ${printTimestamp}</div>
        </div>
      </body>
    </html>
  `;

  const win = window.open('', '', 'width=420,height=600');
  if (win) {
    win.document.write(htmlContent);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  }

  return { success: false, method: 'browser', message: 'Print bridge not running — opened browser print fallback.' };
}
