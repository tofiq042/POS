import React, { useState } from 'react';
import {
  X,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Save,
  Key,
  Shield,
  ExternalLink,
} from 'lucide-react';
import {
  getRestaurantCloudinaryConfig,
  saveRestaurantCloudinaryConfig,
} from '../../services/cloudinaryService';

interface CloudinarySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurantId?: string;
  onSuccess?: () => void;
}

export const CloudinarySettingsModal: React.FC<CloudinarySettingsModalProps> = ({
  isOpen,
  onClose,
  restaurantId = 'batchelors_cafe',
  onSuccess,
}) => {
  const currentConfig = getRestaurantCloudinaryConfig(restaurantId);

  const [cloudName, setCloudName] = useState<string>(currentConfig.cloudName || 'ib7u6rek');
  const [uploadPreset, setUploadPreset] = useState<string>(currentConfig.uploadPreset || 'restaurant_products');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveRestaurantCloudinaryConfig(restaurantId, {
      cloudName: cloudName.trim(),
      uploadPreset: uploadPreset.trim(),
    });
    setSavedSuccess(true);
    setTimeout(() => {
      if (onSuccess) onSuccess();
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-sans">
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col text-slate-100 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center font-bold shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Cloudinary Image Storage</h2>
              <p className="text-xs text-slate-400">
                Configure Cloudinary CDN for fast, optimized image delivery
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 overflow-y-auto flex-1">
          {savedSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Cloudinary settings successfully updated!</span>
            </div>
          )}

          {/* Security Note */}
          <div className="p-3.5 rounded-2xl bg-blue-950/40 border border-blue-800/60 text-blue-200 text-xs flex items-start gap-2.5">
            <Shield className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-[11px]">
              <strong>Client-Side Security:</strong> This configuration uses an <em>unsigned upload preset</em>. Your API Secret is never exposed to browser clients. All uploads are automatically sandboxed to this restaurant's folder.
            </p>
          </div>

          {/* Cloud Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 block">
              Cloudinary Cloud Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={cloudName}
              onChange={(e) => setCloudName(e.target.value)}
              placeholder="e.g. your-restaurant-cloud"
              className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-cyan-500 transition font-mono"
            />
          </div>

          {/* Upload Preset */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 block">
              Upload Preset (Unsigned) <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={uploadPreset}
              onChange={(e) => setUploadPreset(e.target.value)}
              placeholder="e.g. restaurant_products"
              className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-hidden focus:border-cyan-500 transition font-mono"
            />
            <span className="text-[10px] text-slate-400 block mt-1">
              Create an Unsigned preset in Cloudinary Settings → Upload → Add upload preset.
            </span>
          </div>

          {/* Cloudinary Info link */}
          <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-1">
            <span>Learn more at</span>
            <a
              href="https://cloudinary.com/documentation/upload_presets"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline inline-flex items-center gap-0.5 font-bold"
            >
              Cloudinary Docs <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </form>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-2 shadow-md border border-cyan-500"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Configuration</span>
          </button>
        </div>
      </div>
    </div>
  );
};
