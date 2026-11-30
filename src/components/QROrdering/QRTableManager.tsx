import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Download,
  ExternalLink,
  Printer,
  Check,
  Copy,
  Globe,
  Settings,
  ShieldCheck,
  AlertTriangle,
  Music,
} from 'lucide-react';
import {
  getPublicAppOrigin,
  getCustomerOrderUrl,
  isValidProductionUrl,
  isDisallowedOrigin,
  PRODUCTION_QR_ORIGIN,
  FIREBASE_HOSTING_URL,
} from '../../utils/urlUtils';

interface QRTableManagerProps {
  onOpenSoundSettings?: () => void;
}

export const QRTableManager: React.FC<QRTableManagerProps> = ({
  onOpenSoundSettings,
}) => {
  const [qrCodeDataUrls, setQrCodeDataUrls] = useState<Record<number, string>>({});
  const [copiedTableId, setCopiedTableId] = useState<number | null>(null);
  const [configuredOrigin, setConfiguredOrigin] = useState<string>(getPublicAppOrigin());
  const [customInputOrigin, setCustomInputOrigin] = useState<string>('');
  const [isEditingOrigin, setIsEditingOrigin] = useState<boolean>(false);

  const activeOrigin = configuredOrigin || customInputOrigin || getPublicAppOrigin() || PRODUCTION_QR_ORIGIN;
  const isOriginValid = isValidProductionUrl(activeOrigin);
  const hasDisallowedDomain = isDisallowedOrigin(activeOrigin);

  // Generate QR code data URLs whenever activeOrigin changes
  useEffect(() => {
    const generateQRCodes = async () => {
      // If domain is explicitly disallowed, do not generate QR with broken/internal domain
      if (hasDisallowedDomain && !isOriginValid) {
        setQrCodeDataUrls({});
        return;
      }

      const urls: Record<number, string> = {};
      for (let tableId = 1; tableId <= 6; tableId++) {
        const orderUrl = getCustomerOrderUrl(tableId, activeOrigin);
        try {
          const dataUrl = await QRCode.toDataURL(orderUrl, {
            width: 320,
            margin: 2,
            color: {
              dark: '#0f172a', // Slate 900
              light: '#ffffff',
            },
          });
          urls[tableId] = dataUrl;
        } catch (err) {
          console.error(`Failed to generate QR for Table ${tableId}:`, err);
        }
      }
      setQrCodeDataUrls(urls);
    };

    generateQRCodes();
  }, [activeOrigin, hasDisallowedDomain, isOriginValid]);

  // Download QR Code PNG image
  const handleDownloadQR = (tableId: number) => {
    const dataUrl = qrCodeDataUrls[tableId];
    if (!dataUrl) return;

    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Batchelors_Cafe_Table_${tableId}_QR.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Copy URL to clipboard
  const handleCopyUrl = (tableId: number) => {
    const orderUrl = getCustomerOrderUrl(tableId, activeOrigin);
    navigator.clipboard.writeText(orderUrl);
    setCopiedTableId(tableId);
    setTimeout(() => setCopiedTableId(null), 2000);
  };

  // Save custom origin override
  const handleSaveCustomOrigin = () => {
    const trimmed = customInputOrigin.trim().replace(/\/+$/, '');
    if (trimmed && isValidProductionUrl(trimmed)) {
      setConfiguredOrigin(trimmed);
      setIsEditingOrigin(false);
    } else if (!trimmed) {
      setConfiguredOrigin(getPublicAppOrigin());
      setIsEditingOrigin(false);
    } else {
      alert('Please enter a valid https:// public domain (e.g. https://qr-order-c7e95.web.app or custom domain)');
    }
  };

  // Print all QR codes sheet
  const handlePrintAllQRs = () => {
    if (!isOriginValid) {
      const proceed = confirm(
        'Warning: The public domain is not valid or uses a disallowed endpoint. Do you still want to print?'
      );
      if (!proceed) return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Pop-up blocked! Please allow pop-ups to print QR sheets.');
      return;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Batchelor's Cafe - Table QR Codes</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 20px; text-align: center; color: #0f172a; }
            h1 { margin-bottom: 5px; font-size: 24px; text-transform: uppercase; }
            p { margin-top: 0; color: #64748b; font-size: 14px; }
            .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; max-width: 800px; margin: 0 auto; page-break-inside: avoid; }
            .card { border: 2px solid #cbd5e1; border-radius: 16px; padding: 20px; background: #f8fafc; text-align: center; }
            .table-badge { background: #e11d48; color: white; padding: 6px 16px; border-radius: 999px; font-weight: 900; font-size: 18px; display: inline-block; margin-bottom: 12px; }
            .qr-img { width: 180px; height: 180px; margin: 0 auto; display: block; border: 1px solid #e2e8f0; border-radius: 12px; }
            .instruction { font-size: 12px; font-weight: bold; margin-top: 10px; color: #334155; }
            .url { font-size: 10px; color: #94a3b8; font-family: monospace; margin-top: 4px; word-break: break-all; }
            @media print {
              .grid { gap: 15px; }
              .card { page-break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          <h1>Batchelor's Cafe</h1>
          <p>Scan to Order • Tables 1 to 6</p>
          <div class="grid">
            ${[1, 2, 3, 4, 5, 6]
              .map(
                (tId) => `
              <div class="card">
                <div class="table-badge">TABLE ${tId}</div>
                <img class="qr-img" src="${qrCodeDataUrls[tId] || ''}" alt="Table ${tId} QR" />
                <div class="instruction">SCAN WITH CAMERA TO ORDER</div>
                <div class="url">${getCustomerOrderUrl(tId, activeOrigin)}</div>
              </div>
            `
              )
              .join('')}
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 bg-slate-50 text-slate-900 font-sans">
      {/* Top Header */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-black shadow-md shrink-0">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">QR Code Table Manager</h1>
            <p className="text-xs text-rose-400 font-mono font-extrabold uppercase tracking-wider">
              Batchelor's Cafe • 6 Table Self-Ordering QR System
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {onOpenSoundSettings && (
            <button
              onClick={onOpenSoundSettings}
              className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 font-bold text-xs transition cursor-pointer shadow-sm flex items-center gap-2 border border-slate-700"
              title="Configure Order Notification Sound Chime"
            >
              <Music className="w-4 h-4 text-rose-400" />
              <span>Order Sound Settings</span>
            </button>
          )}

          <button
            onClick={handlePrintAllQRs}
            className="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-extrabold text-xs transition cursor-pointer shadow-md flex items-center gap-2 border border-rose-500 uppercase tracking-wider"
          >
            <Printer className="w-4 h-4" />
            <span>PRINT ALL QR CODES</span>
          </button>
        </div>
      </div>

      {/* Public Domain Status Bar */}
      {isOriginValid ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-emerald-900 text-[11px] uppercase tracking-wider block font-mono">
                CUSTOMER QR URL
              </span>
              <span className="font-black text-emerald-950 font-mono text-sm block">
                {activeOrigin}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-200 text-emerald-900 font-extrabold text-[11px] uppercase tracking-wider">
              Ready for Mobile Scanning
            </span>
            <button
              onClick={() => {
                setCustomInputOrigin(activeOrigin);
                setIsEditingOrigin(!isEditingOrigin);
              }}
              className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
              title="Edit domain"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-sm flex items-start gap-3 text-xs">
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1 flex-1">
            <h4 className="font-black text-amber-950 text-sm">Disallowed or Invalid Domain Detected</h4>
            <p className="text-amber-800">
              The current origin is not a valid production URL. Falling back to default Firebase Hosting origin:
              <strong className="block font-mono text-xs mt-1 text-slate-900">{PRODUCTION_QR_ORIGIN}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Origin Edit Mode Drawer */}
      {isEditingOrigin && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700">Override Public Domain:</span>
          <input
            type="url"
            placeholder="https://qr-order-c7e95.web.app or custom domain"
            value={customInputOrigin}
            onChange={(e) => setCustomInputOrigin(e.target.value)}
            className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
          />
          <button
            onClick={handleSaveCustomOrigin}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
          >
            Save
          </button>
          <button
            onClick={() => setIsEditingOrigin(false)}
            className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Grid of 6 Tables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3, 4, 5, 6].map((tableId) => {
          const dataUrl = qrCodeDataUrls[tableId];
          const tableUrl = getCustomerOrderUrl(tableId, activeOrigin);
          const isCopied = copiedTableId === tableId;

          return (
            <div
              key={tableId}
              className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between hover:shadow-md transition"
            >
              {/* Header Badge */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-rose-600" />
                  <h3 className="font-black text-base text-slate-900 font-mono">
                    TABLE {tableId}
                  </h3>
                </div>

                <span className="text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  FIREBASE HOSTING READY
                </span>
              </div>

              {/* QR Image Preview */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2">
                {dataUrl ? (
                  <img
                    src={dataUrl}
                    alt={`Table ${tableId} QR Code`}
                    className="w-44 h-44 rounded-xl border border-slate-200 shadow-2xs"
                  />
                ) : (
                  <div className="w-44 h-44 rounded-xl bg-slate-200 animate-pulse flex items-center justify-center text-slate-400 text-xs font-mono">
                    Generating...
                  </div>
                )}

                <p className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wider font-mono pt-1">
                  Scan to order at Table {tableId}
                </p>
                <span className="text-[10px] font-mono text-slate-500 font-semibold truncate max-w-full block px-2">
                  {tableUrl}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  onClick={() => handleDownloadQR(tableId)}
                  disabled={!dataUrl}
                  className="py-2.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs uppercase tracking-wider"
                  title="Download PNG"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Save</span>
                </button>

                <button
                  onClick={() => handleCopyUrl(tableId)}
                  className="py-2.5 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1 border border-slate-200 uppercase tracking-wider"
                  title="Copy Order URL"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-600" />
                  )}
                  <span className="text-[11px]">Copy</span>
                </button>

                <a
                  href={tableUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-1 uppercase tracking-wider text-center"
                  title="Test customer page"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="text-[11px]">Test</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
