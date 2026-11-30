import React, { useState, useEffect } from 'react';
import {
  Printer,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  FileText,
  RefreshCw,
  Sparkles,
  Server,
  Layers,
  Search,
  Key,
  Zap,
} from 'lucide-react';
import {
  getPrinterConfig,
  savePrinterConfig,
  checkBridgeHealth,
  fetchAvailablePrinters,
  sendToPrinterBridge,
  subscribePrinterStatus,
  triggerCashDrawerKick,
  ThermalPrinterConfig,
  PrinterStatus,
} from '../services/thermalPrinterService';
import { encodeTestReceiptEscpos, PaperWidth } from '../utils/escposEncoder';

interface PrinterSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrinterSettingsModal: React.FC<PrinterSettingsModalProps> = ({ isOpen, onClose }) => {
  const [config, setConfig] = useState<ThermalPrinterConfig>(getPrinterConfig());
  const [status, setStatus] = useState<PrinterStatus>({
    connected: false,
    bridgeUrl: 'http://127.0.0.1:9100',
    printerName: '',
    checking: false,
  });

  const [printerNameInput, setPrinterNameInput] = useState<string>(config.printerName || '');
  const [bridgeUrlInput, setBridgeUrlInput] = useState<string>(config.bridgeUrl || 'http://127.0.0.1:9100');
  const [detectedPrinters, setDetectedPrinters] = useState<string[]>([]);
  const [fetchingPrinters, setFetchingPrinters] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const initialConfig = getPrinterConfig();
    setConfig(initialConfig);
    setPrinterNameInput(initialConfig.printerName || '');
    setBridgeUrlInput(initialConfig.bridgeUrl || 'http://127.0.0.1:9100');

    const unsub = subscribePrinterStatus((st) => {
      setStatus(st);
    });

    // Auto-detect printers on modal open
    handleDetectPrinters(initialConfig.bridgeUrl);

    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveSettings = (paperWidthOverride?: PaperWidth) => {
    const paperWidth = paperWidthOverride || config.paperWidth;
    const updated = savePrinterConfig({
      bridgeUrl: bridgeUrlInput.trim() || 'http://127.0.0.1:9100',
      printerName: printerNameInput.trim(),
      paperWidth,
      alwaysOpenDrawer: config.alwaysOpenDrawer,
      drawerPin: config.drawerPin,
    });
    setConfig(updated);
    setFeedback({
      type: 'success',
      message: 'Printer settings saved successfully!',
    });
  };

  const handleCheckConnection = async () => {
    setLoading(true);
    setFeedback(null);
    const res = await checkBridgeHealth(bridgeUrlInput.trim());
    setLoading(false);

    if (res.reachable) {
      setFeedback({ type: 'success', message: res.message });
      handleDetectPrinters(bridgeUrlInput.trim());
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  const handleDetectPrinters = async (urlToUse?: string) => {
    setFetchingPrinters(true);
    const printers = await fetchAvailablePrinters(urlToUse || bridgeUrlInput.trim());
    setFetchingPrinters(false);
    setDetectedPrinters(printers);

    if (printers.length > 0 && !printerNameInput) {
      setPrinterNameInput(printers[0]);
    }
  };

  const handleTestPrint = async () => {
    setLoading(true);
    setFeedback(null);

    // Ensure current inputs are saved first
    savePrinterConfig({
      bridgeUrl: bridgeUrlInput.trim() || 'http://127.0.0.1:9100',
      printerName: printerNameInput.trim(),
      paperWidth: config.paperWidth,
      alwaysOpenDrawer: config.alwaysOpenDrawer,
      drawerPin: config.drawerPin,
    });

    const testData = encodeTestReceiptEscpos(config.paperWidth);
    const res = await sendToPrinterBridge(testData, printerNameInput.trim());
    setLoading(false);

    if (res.success) {
      setFeedback({
        type: 'success',
        message: `⚡ Test receipt sent via bridge to "${printerNameInput.trim() || 'Default Printer'}"!`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Print bridge offline. Ensure bridge service is running at 127.0.0.1:9100.',
      });
    }
  };

  const handleOpenDrawerTest = async () => {
    setLoading(true);
    setFeedback(null);

    savePrinterConfig({
      bridgeUrl: bridgeUrlInput.trim() || 'http://127.0.0.1:9100',
      printerName: printerNameInput.trim(),
      alwaysOpenDrawer: config.alwaysOpenDrawer,
      drawerPin: config.drawerPin,
    });

    const res = await triggerCashDrawerKick(config.drawerPin, printerNameInput.trim());
    setLoading(false);

    if (res.success) {
      setFeedback({
        type: 'success',
        message: `⚡ Cash drawer kick command sent (Pin ${config.drawerPin}) to "${printerNameInput.trim() || 'Default Printer'}"!`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Failed to send cash drawer command to print bridge.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-700/80 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-100 flex items-center gap-2">
                Thermal Printer Settings (Local Bridge)
              </h3>
              <p className="text-xs text-slate-400 font-medium">
                Connects to local print bridge at 127.0.0.1:9100 for Windows thermal printing
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-5 overflow-y-auto max-h-[78vh]">
          
          {/* Connection Status Banner */}
          <div
            className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
              status.connected
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {status.connected ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="w-6 h-6 text-amber-400 shrink-0" />
              )}
              <div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Print Bridge Connection
                </div>
                <div className="text-sm font-extrabold text-white flex items-center gap-2 mt-0.5">
                  {status.connected ? (
                    <>
                      <span>Bridge Online (127.0.0.1:9100)</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Connected
                      </span>
                    </>
                  ) : (
                    <span>Bridge Offline / Not Reachable</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckConnection}
              disabled={loading || status.checking}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs border border-slate-700 transition cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${status.checking ? 'animate-spin' : ''}`} />
              <span>{status.checking ? 'Checking...' : 'Re-Check'}</span>
            </button>
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                  : feedback.type === 'error'
                  ? 'bg-rose-950/60 border-rose-700 text-rose-200'
                  : 'bg-indigo-950/60 border-indigo-700 text-indigo-200'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Local Bridge Config Section */}
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/70 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Server className="w-4 h-4 text-amber-400" />
                <span>Printer Setup (Local Bridge)</span>
              </label>

              <button
                type="button"
                onClick={() => handleDetectPrinters()}
                disabled={fetchingPrinters}
                className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                <Search className={`w-3 h-3 ${fetchingPrinters ? 'animate-spin' : ''}`} />
                <span>{fetchingPrinters ? 'Scanning...' : 'Detect Installed Printers'}</span>
              </button>
            </div>

            {/* Target Printer Name */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300">
                Exact Windows Printer Name
              </label>
              <input
                type="text"
                value={printerNameInput}
                onChange={(e) => setPrinterNameInput(e.target.value)}
                placeholder="e.g. POS-80 or EPSON TM-T20III"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 font-mono"
              />
              <p className="text-[10px] text-slate-400">
                Must match the exact printer name registered in Windows Control Panel / Settings.
              </p>
            </div>

            {/* Detected Printers Quick Picker Chips */}
            {detectedPrinters.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Detected Printers from Bridge:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detectedPrinters.map((pName) => (
                    <button
                      key={pName}
                      type="button"
                      onClick={() => setPrinterNameInput(pName)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        printerNameInput === pName
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                      }`}
                    >
                      {pName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Local Bridge Host URL */}
            <div className="space-y-1.5 pt-1 border-t border-slate-700/50">
              <label className="text-[11px] font-semibold text-slate-300">
                Local Bridge Server URL
              </label>
              <input
                type="text"
                value={bridgeUrlInput}
                onChange={(e) => setBridgeUrlInput(e.target.value)}
                placeholder="http://127.0.0.1:9100"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-300 placeholder-slate-500 focus:outline-none focus:border-amber-500 font-mono"
              />
            </div>
          </div>

          {/* Paper Size Setting */}
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/70 space-y-2.5">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Thermal Paper Width</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const updated = { ...config, paperWidth: '80mm' as PaperWidth };
                  setConfig(updated);
                  savePrinterConfig(updated);
                }}
                className={`p-3 rounded-xl border font-bold text-xs transition cursor-pointer flex flex-col items-center gap-1 ${
                  config.paperWidth === '80mm'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-extrabold'
                    : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="text-sm">80mm Standard</span>
                <span className="text-[10px] text-slate-400 font-normal">48 Characters per Line</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const updated = { ...config, paperWidth: '58mm' as PaperWidth };
                  setConfig(updated);
                  savePrinterConfig(updated);
                }}
                className={`p-3 rounded-xl border font-bold text-xs transition cursor-pointer flex flex-col items-center gap-1 ${
                  config.paperWidth === '58mm'
                    ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-extrabold'
                    : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="text-sm">58mm Compact</span>
                <span className="text-[10px] text-slate-400 font-normal">32 Characters per Line</span>
              </button>
            </div>
          </div>

          {/* Electronic Cash Drawer Setting */}
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-4 h-4 text-amber-400" />
                <span>Electronic Cash Drawer (ESC/POS Kick)</span>
              </label>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={() => {
                  const updated = { ...config, alwaysOpenDrawer: !config.alwaysOpenDrawer };
                  setConfig(updated);
                  savePrinterConfig(updated);
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  config.alwaysOpenDrawer ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    config.alwaysOpenDrawer ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              When enabled, sends the ESC/POS pulse command (<span className="font-mono text-amber-300">ESC p m t1 t2</span>) to kick open the connected cash drawer upon printing bills.
            </p>

            {/* Pin Selector */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-semibold text-slate-300 block">
                Cash Drawer Pin (DK Port)
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...config, drawerPin: 2 as (2 | 5) };
                    setConfig(updated);
                    savePrinterConfig(updated);
                  }}
                  className={`py-2 px-3 rounded-lg border font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    config.drawerPin === 2
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>Pin 2 (Standard Default)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const updated = { ...config, drawerPin: 5 as (2 | 5) };
                    setConfig(updated);
                    savePrinterConfig(updated);
                  }}
                  className={`py-2 px-3 rounded-lg border font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    config.drawerPin === 5
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-slate-900/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>Pin 5 (Alternate)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => handleSaveSettings()}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs border border-slate-700 transition cursor-pointer flex items-center justify-center gap-2 shadow-sm"
            >
              <span>Save Printer & Drawer Settings</span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {/* Test Print Action */}
              <button
                type="button"
                onClick={handleTestPrint}
                disabled={loading}
                className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Test Receipt</span>
              </button>

              {/* Open Cash Drawer Direct Kick Action */}
              <button
                type="button"
                onClick={handleOpenDrawerTest}
                disabled={loading}
                className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50"
              >
                <Zap className="w-4 h-4 shrink-0 text-emerald-200" />
                <span>Open Cash Drawer</span>
              </button>
            </div>
          </div>

          {/* How local bridge works notes */}
          <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1.5 leading-relaxed">
            <div className="font-bold text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>How Local Print Bridge Works</span>
            </div>
            <p>
              1. Run the local print bridge executable on this PC (listening at <span className="font-mono text-slate-200">http://127.0.0.1:9100</span>).
            </p>
            <p>
              2. The web app sends raw ESC/POS binary data as base64 directly to the bridge endpoint (<span className="font-mono text-slate-200">POST /print</span>).
            </p>
            <p>
              3. The bridge routes print jobs straight to your Windows printer driver — bypassing WebUSB and browser restriction prompts completely!
            </p>
            <p>
              4. If the bridge is offline, <span className="font-bold text-slate-200">Print Invoice (F2)</span> or <span className="font-bold text-slate-200">Print KOT (F6)</span> automatically falls back to standard browser print so billing is never blocked.
            </p>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
          >
            Close Settings
          </button>
        </div>

      </div>
    </div>
  );
};
