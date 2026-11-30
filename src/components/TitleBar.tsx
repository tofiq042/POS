import React, { useState, useEffect } from 'react';
import { Coffee, ShieldCheck, FileSpreadsheet, RefreshCw, Printer, LogOut, User as UserIcon, Volume2, VolumeX, Bell, Sliders, Music } from 'lucide-react';
import { formatDisplayDate } from '../utils/dateUtils';
import { subscribePrinterStatus } from '../services/thermalPrinterService';
import { isAudioUnlocked, unlockAudioContext, subscribeAudioStatus, playOrderAlertChime } from '../utils/audioAlert';

interface TitleBarProps {
  currentDate: string;
  isOpeningSaved: boolean;
  isFinalSaved: boolean;
  userEmail?: string | null;
  onSignOut?: () => void;
  onExportExcel: () => void;
  onResetData: () => void;
  onOpenPrinterSettings: () => void;
  onOpenSoundSettings?: () => void;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  currentDate,
  isOpeningSaved,
  isFinalSaved,
  userEmail,
  onSignOut,
  onExportExcel,
  onResetData,
  onOpenPrinterSettings,
  onOpenSoundSettings,
}) => {
  const [printerConnected, setPrinterConnected] = useState<boolean>(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(isAudioUnlocked());

  useEffect(() => {
    const unsub = subscribePrinterStatus((st) => {
      setPrinterConnected(st.connected);
    });
    const unsubAudio = subscribeAudioStatus((unlocked) => {
      setAudioUnlocked(unlocked);
    });
    return () => {
      unsub();
      unsubAudio();
    };
  }, []);

  const handleToggleSound = async () => {
    await unlockAudioContext();
    playOrderAlertChime();
  };

  return (
    <div className="bg-slate-900 text-slate-100 border-b border-slate-800 select-none shadow-sm relative">
      <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Date Context */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-sm">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-white flex items-center gap-2">
              <span>Batchelors Cafe</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold font-mono">
                POS & Daily Ledger
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Session Date: <span className="font-semibold text-rose-300 font-mono">{formatDisplayDate(currentDate)}</span>
            </p>
          </div>
        </div>

        {/* Action Controls & User Account Info */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {userEmail && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/90 border border-slate-700/80 text-xs text-slate-300 font-mono">
              <UserIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate max-w-[180px]" title={userEmail}>
                {userEmail}
              </span>
            </div>
          )}

          {/* Order Alerts Sound Status & Unlock Button */}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition text-xs font-bold border cursor-pointer shadow-2xs ${
              audioUnlocked
                ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border-rose-500/30'
                : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 border-amber-400 animate-pulse'
            }`}
            title={audioUnlocked ? 'Order Alerts Active (Tap to test chime)' : 'Tap to Enable Audio Alerts'}
          >
            {audioUnlocked ? <Volume2 className="w-4 h-4 text-rose-400" /> : <VolumeX className="w-4 h-4 text-amber-400" />}
            <span>{audioUnlocked ? '🔔 Order Alerts ON' : '🔔 Enable Order Alerts'}</span>
            <span
              className={`w-2 h-2 rounded-full ${
                audioUnlocked ? 'bg-rose-400 shadow-rose-400/50 shadow-sm' : 'bg-amber-400 animate-ping'
              }`}
            />
          </button>

          {/* Sound & Notification Settings Button */}
          {onOpenSoundSettings && (
            <button
              type="button"
              onClick={onOpenSoundSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition text-xs font-bold border border-slate-700 cursor-pointer shadow-2xs"
              title="Configure Custom Order Notification Sound & Volume"
            >
              <Music className="w-4 h-4 text-rose-400" />
              <span>Sound Settings</span>
            </button>
          )}

          {/* Thermal Printer Settings Button */}
          <button
            type="button"
            onClick={onOpenPrinterSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 transition text-xs font-bold border border-amber-500/30 cursor-pointer shadow-2xs"
            title="Configure USB or Bluetooth ESC/POS Thermal Printer"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Printer Settings</span>
            <span
              className={`w-2 h-2 rounded-full ${
                printerConnected ? 'bg-emerald-400 shadow-emerald-400/50 shadow-sm' : 'bg-slate-500'
              }`}
            />
          </button>

          {/* Real Export Action */}
          <button
            type="button"
            onClick={onExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 transition text-xs font-semibold border border-emerald-500/30 cursor-pointer shadow-2xs"
            title="Export all data to Excel .XLSX"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>Export XLSX</span>
          </button>

          {/* Day Settlement Lock Status Badge */}
          {isFinalSaved ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/80 text-emerald-300 border border-emerald-700/60 text-xs font-semibold shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Day Closed</span>
            </div>
          ) : isOpeningSaved ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/80 text-amber-300 border border-amber-700/60 text-xs font-semibold shadow-2xs">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>Opening Saved</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700 text-xs font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>Opening Unsaved</span>
            </div>
          )}

          <button
            type="button"
            onClick={onResetData}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition border border-slate-700 cursor-pointer"
            title="Reset Sample Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-800 transition text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="Sign Out of Google Account"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};



