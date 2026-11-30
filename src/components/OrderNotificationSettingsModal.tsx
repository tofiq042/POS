import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Square,
  UploadCloud,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertCircle,
  X,
  Music,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  getLocalSoundSettings,
  saveSoundSettingsToFirestore,
  readAudioFileAsDataUrl,
} from '../services/soundSettingsService';
import {
  OrderNotificationSoundSettings,
  DEFAULT_SOUND_SETTINGS,
} from '../types/soundSettingsTypes';
import { playOrderAlertPreview } from '../utils/audioAlert';

interface OrderNotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantId?: string;
}

export const OrderNotificationSettingsModal: React.FC<OrderNotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  restaurantId = 'batchelors_cafe',
}) => {
  const [settings, setSettings] = useState<OrderNotificationSoundSettings>(() =>
    getLocalSoundSettings(restaurantId)
  );

  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activePreviewAudioRef = useRef<HTMLAudioElement | null>(null);

  // Sync settings on mount / open
  useEffect(() => {
    if (isOpen) {
      setSettings(getLocalSoundSettings(restaurantId));
      setSaveSuccess(false);
      setErrorMessage(null);
    } else {
      stopActivePreview();
    }
  }, [isOpen, restaurantId]);

  const stopActivePreview = () => {
    if (activePreviewAudioRef.current) {
      activePreviewAudioRef.current.pause();
      activePreviewAudioRef.current.currentTime = 0;
      activePreviewAudioRef.current = null;
    }
    setIsPlayingPreview(false);
  };

  // Handle Play / Stop Preview
  const handleTogglePreview = async () => {
    if (isPlayingPreview) {
      stopActivePreview();
      return;
    }

    try {
      setErrorMessage(null);
      setIsPlayingPreview(true);

      const audio = new Audio(settings.soundUrl);
      audio.volume = Math.max(0, Math.min(1, settings.volume));
      activePreviewAudioRef.current = audio;

      audio.onended = () => {
        setIsPlayingPreview(false);
        activePreviewAudioRef.current = null;
      };

      audio.onerror = () => {
        setIsPlayingPreview(false);
        activePreviewAudioRef.current = null;
        setErrorMessage('Failed to play the selected audio file. Please check file format.');
      };

      await audio.play();
    } catch (err: any) {
      setIsPlayingPreview(false);
      setErrorMessage(err?.message || 'Unable to play preview. Browser autoplay policy blocked audio.');
    }
  };

  // Handle File Selection (Upload)
  const handleFileUpload = async (file: File) => {
    stopActivePreview();
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const { dataUrl, fileType, fileSize, fileName } = await readAudioFileAsDataUrl(file);

      const updated: OrderNotificationSoundSettings = {
        ...settings,
        soundName: fileName,
        soundUrl: dataUrl,
        soundType: 'custom',
        fileType,
        fileSize,
        updatedAt: new Date().toISOString(),
      };

      setSettings(updated);

      // Auto preview uploaded sound
      try {
        await playOrderAlertPreview(dataUrl, updated.volume);
      } catch {}
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to read audio file.');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileUpload(e.target.files[0]);
    }
  };

  // Drag and drop handlers
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // Handle Save
  const handleSave = async () => {
    stopActivePreview();
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await saveSoundSettingsToFirestore(settings);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 4000);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save sound settings.');
    } finally {
      setIsSaving(false);
    }
  };

  // Reset to Default Sound
  const handleResetToDefault = () => {
    stopActivePreview();
    const defaulted: OrderNotificationSoundSettings = {
      ...DEFAULT_SOUND_SETTINGS,
      restaurantId,
      volume: settings.volume,
      isEnabled: settings.isEnabled,
      updatedAt: new Date().toISOString(),
    };
    setSettings(defaulted);
    setErrorMessage(null);
    setSaveSuccess(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-sans animate-fade-in">
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col text-slate-100 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-black shrink-0">
              <Music className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white">Order Notifications</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-rose-300 border border-slate-700 font-bold">
                  Settings
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Configure real-time audio alert chime for incoming customer QR table orders
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopActivePreview();
              onClose();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[75vh]">
          {/* Notifications Success / Error Banner */}
          {saveSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center gap-2.5 shadow-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Sound settings successfully saved and synced across all POS terminals!</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-950/90 border border-rose-800 text-rose-300 text-xs font-medium flex items-center gap-2.5 shadow-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Section 1: Sound Master Toggle & Volume */}
          <div className="bg-slate-800/80 rounded-2xl p-4 border border-slate-700/70 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    settings.isEnabled
                      ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                      : 'bg-slate-700/60 text-slate-400 border border-slate-600'
                  }`}
                >
                  {settings.isEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">Order Alert Chime</span>
                  <span className="text-[11px] text-slate-400">
                    {settings.isEnabled ? 'Active (loops until accepted)' : 'Muted (silent alerts)'}
                  </span>
                </div>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={() => setSettings({ ...settings, isEnabled: !settings.isEnabled })}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors cursor-pointer focus:outline-hidden ${
                  settings.isEnabled ? 'bg-rose-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition shadow-sm ${
                    settings.isEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Volume Control */}
            <div className="pt-2 border-t border-slate-700/60 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-rose-400" />
                  <span>Alert Volume</span>
                </span>
                <span className="font-mono font-bold text-rose-300">
                  {Math.round(settings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.volume}
                onChange={(e) =>
                  setSettings({ ...settings, volume: parseFloat(e.target.value) })
                }
                className="w-full accent-rose-500 h-2 bg-slate-700 rounded-lg cursor-pointer"
              />
            </div>
          </div>

          {/* Section 2: NEW QR ORDER SOUND CONFIGURATION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-mono flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                <span>NEW QR Order Notification Sound</span>
              </h3>
              <span className="text-[10px] text-slate-400 font-mono">
                Restaurant: <strong className="text-rose-300">{restaurantId}</strong>
              </span>
            </div>

            {/* Active Sound Card */}
            <div className="bg-slate-800/90 rounded-2xl p-4 border border-slate-700/80 flex items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <span className="text-[11px] text-slate-400 block font-medium">Current Active Sound:</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white truncate max-w-xs sm:max-w-md block">
                    {settings.soundName || 'Default Swiggy Chime'}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-mono ${
                      settings.soundType === 'custom'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : 'bg-slate-700 text-slate-300 border border-slate-600'
                    }`}
                  >
                    {settings.soundType === 'custom' ? 'CUSTOM UPLOAD' : 'DEFAULT BUILT-IN'}
                  </span>
                </div>
                {settings.fileSize && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    Size: {(settings.fileSize / 1024).toFixed(1)} KB • Format: {settings.fileType || 'Audio'}
                  </span>
                )}
              </div>

              {/* Preview Button */}
              <button
                type="button"
                onClick={handleTogglePreview}
                className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition cursor-pointer border shadow-sm shrink-0 ${
                  isPlayingPreview
                    ? 'bg-amber-600 text-white border-amber-500 animate-pulse'
                    : 'bg-slate-700 hover:bg-slate-600 text-white border-slate-600'
                }`}
              >
                {isPlayingPreview ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlayingPreview ? 'Stop' : 'Preview'}</span>
              </button>
            </div>

            {/* Drag and Drop / File Upload Area */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition cursor-pointer flex flex-col items-center justify-center gap-2 group ${
                isDragOver
                  ? 'border-rose-500 bg-rose-950/30 text-rose-300'
                  : 'border-slate-700 hover:border-rose-500/80 bg-slate-800/40 hover:bg-slate-800/80 text-slate-400'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center group-hover:scale-110 transition">
                <UploadCloud className="w-6 h-6" />
              </div>

              <div>
                <span className="text-xs font-bold text-white block">
                  Click to Upload New Sound or Drag & Drop File
                </span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  Supported formats: <strong>WAV, MP3, OGG</strong> (Max 2.5 MB)
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/wav, audio/x-wav, audio/wave, audio/mp3, audio/mpeg, audio/ogg"
                onChange={handleFileInputChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3 flex-wrap">
          {/* Reset to default sound */}
          <button
            type="button"
            onClick={handleResetToDefault}
            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700"
            title="Restore default Swiggy notification chime"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopActivePreview();
                onClose();
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-98 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-2 shadow-md border border-rose-500 disabled:opacity-50"
            >
              {isSaving ? (
                <span>Saving...</span>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Sound Settings</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
