import React, { useState, useRef } from 'react';
import JSZip from 'jszip';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  X,
  Sparkles,
  Archive,
  Image as ImageIcon,
  Loader2,
  Trash2,
  ArrowRight,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { Product, BulkImageMatchItem } from '../../types/productTypes';
import { uploadProductImageToCloudinary, sanitizeSlug } from '../../services/cloudinaryService';
import { updateProductImage } from '../../services/productService';

interface BulkImageUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  restaurantId?: string;
  onSuccess?: () => void;
}

export const BulkImageUploadModal: React.FC<BulkImageUploadModalProps> = ({
  isOpen,
  onClose,
  products,
  restaurantId = 'batchelors_cafe',
  onSuccess,
}) => {
  const [matchItems, setMatchItems] = useState<BulkImageMatchItem[]>([]);
  const [overwriteExisting, setOverwriteExisting] = useState<boolean>(false);
  const [isProcessingZip, setIsProcessingZip] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [overallProgress, setOverallProgress] = useState<number>(0);
  const [successSummary, setSuccessSummary] = useState<{ uploaded: number; failed: number } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Intelligent deterministic matcher for a file name
  const matchFileToProduct = (
    fileName: string
  ): { productId: string | null; productName: string | null; matchType: BulkImageMatchItem['matchType'] } => {
    // 1. Remove file extension
    const baseName = fileName.replace(/\.[^/.]+$/, '').trim();
    const slug = sanitizeSlug(baseName);

    // Exact Product ID Match
    const matchById = products.find(
      (p) => p.id.toLowerCase() === baseName.toLowerCase() || sanitizeSlug(p.id) === slug
    );
    if (matchById) {
      return { productId: matchById.id, productName: matchById.name, matchType: 'exact_id' };
    }

    // Exact Product Name Match
    const matchByName = products.find(
      (p) => p.name.toLowerCase() === baseName.toLowerCase()
    );
    if (matchByName) {
      return { productId: matchByName.id, productName: matchByName.name, matchType: 'exact_name' };
    }

    // Slug / Normalized Match
    const matchBySlug = products.find(
      (p) => sanitizeSlug(p.name) === slug
    );
    if (matchBySlug) {
      return { productId: matchBySlug.id, productName: matchBySlug.name, matchType: 'slug_match' };
    }

    return { productId: null, productName: null, matchType: 'unmatched' };
  };

  // Process raw Image Files
  const handleFiles = (files: FileList | File[]) => {
    const validExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const newItems: BulkImageMatchItem[] = [];

    Array.from(files).forEach((file) => {
      const isExtValid = validExts.some((ext) => file.name.toLowerCase().endsWith(ext));
      if (!isExtValid) return;

      const { productId, productName, matchType } = matchFileToProduct(file.name);
      const dataUrl = URL.createObjectURL(file);

      newItems.push({
        file,
        fileName: file.name,
        fileSize: file.size,
        dataUrl,
        matchedProductId: productId,
        matchedProductName: productName,
        matchType,
        uploadStatus: 'idle',
      });
    });

    setMatchItems((prev) => [...prev, ...newItems]);
    setSuccessSummary(null);
  };

  // Process ZIP archive upload safely
  const handleZipFile = async (zipFile: File) => {
    setIsProcessingZip(true);
    try {
      const zip = new JSZip();
      const contents = await zip.loadAsync(zipFile);
      const extractedFiles: File[] = [];

      const validExts = ['.jpg', '.jpeg', '.png', '.webp'];

      for (const [relativePath, zipEntry] of Object.entries(contents.files)) {
        // Prevent path traversal and ignore directories / hidden files
        if (zipEntry.dir || relativePath.startsWith('__MACOSX') || relativePath.includes('..')) {
          continue;
        }

        const fileName = relativePath.split('/').pop() || '';
        const isExtValid = validExts.some((ext) => fileName.toLowerCase().endsWith(ext));

        if (isExtValid) {
          const blob = await zipEntry.async('blob');
          const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
          extractedFiles.push(file);
        }
      }

      handleFiles(extractedFiles);
    } catch (err: any) {
      console.error('Failed to extract ZIP:', err);
      alert('Failed to extract ZIP archive: ' + (err?.message || 'Invalid ZIP'));
    } finally {
      setIsProcessingZip(false);
    }
  };

  // Manual mapping change by user
  const handleManualMap = (index: number, newProductId: string) => {
    const targetProduct = products.find((p) => p.id === newProductId);
    setMatchItems((prev) => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        matchedProductId: newProductId || null,
        matchedProductName: targetProduct ? targetProduct.name : null,
        matchType: newProductId ? 'manual' : 'unmatched',
      };
      return updated;
    });
  };

  // Remove item from staging list
  const handleRemoveItem = (index: number) => {
    setMatchItems((prev) => {
      const item = prev[index];
      if (item?.dataUrl) URL.revokeObjectURL(item.dataUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Execute Bulk Upload to Cloudinary & Update Products
  const handleExecuteUpload = async () => {
    const readyItems = matchItems.filter((i) => i.matchedProductId && i.uploadStatus !== 'success');
    if (readyItems.length === 0) return;

    setIsUploading(true);
    let successCount = 0;
    let failCount = 0;

    for (let idx = 0; idx < matchItems.length; idx++) {
      const item = matchItems[idx];
      if (!item.matchedProductId || item.uploadStatus === 'success') continue;

      const targetProduct = products.find((p) => p.id === item.matchedProductId);
      if (!targetProduct) continue;

      // Check duplicate image rule
      if (targetProduct.imageUrl && !overwriteExisting) {
        // Skip if overwrite is disabled and product already has an image
        setMatchItems((prev) => {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], uploadStatus: 'success', errorMessage: 'Skipped (kept existing image)' };
          return copy;
        });
        continue;
      }

      setMatchItems((prev) => {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], uploadStatus: 'uploading' };
        return copy;
      });

      try {
        const uploadResult = await uploadProductImageToCloudinary({
          file: item.file,
          restaurantId,
          productId: targetProduct.id,
          productName: targetProduct.name,
        });

        await updateProductImage(targetProduct.id, restaurantId, {
          imageUrl: uploadResult.secureUrl,
          imagePublicId: uploadResult.publicId,
          imageProvider: 'cloudinary',
        });

        successCount++;
        setMatchItems((prev) => {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], uploadStatus: 'success' };
          return copy;
        });
      } catch (err: any) {
        failCount++;
        setMatchItems((prev) => {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], uploadStatus: 'error', errorMessage: err?.message || 'Upload failed' };
          return copy;
        });
      }

      setOverallProgress(Math.round(((idx + 1) / matchItems.length) * 100));
    }

    setIsUploading(false);
    setSuccessSummary({ uploaded: successCount, failed: failCount });
    if (onSuccess) onSuccess();
  };

  const matchedCount = matchItems.filter((i) => i.matchedProductId).length;
  const unmatchedCount = matchItems.filter((i) => !i.matchedProductId).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-sans">
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl flex flex-col text-slate-100 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Bulk Product Image Upload</h2>
              <p className="text-xs text-slate-400">
                Upload multiple photos or a ZIP archive with automatic smart product matching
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
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Success Banner */}
          {successSummary && (
            <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <span className="font-bold">Bulk Upload Complete! </span>
                <span>{successSummary.uploaded} images uploaded successfully</span>
                {successSummary.failed > 0 && <span> ({successSummary.failed} failed)</span>}
              </div>
            </div>
          )}

          {/* Action Upload Dropzones */}
          {matchItems.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Select Multiple Files */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-rose-500 bg-slate-800/40 hover:bg-slate-800/80 rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 group"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center group-hover:scale-110 transition">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-sm font-bold text-white block">Select Multiple Images</span>
                  <span className="text-[11px] text-slate-400 block mt-1">
                    Select 5, 20, or 100+ images (JPG, PNG, WEBP)
                  </span>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg, image/png, image/webp, image/jpg"
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                  className="hidden"
                />
              </div>

              {/* Upload ZIP Archive */}
              <div
                onClick={() => zipInputRef.current?.click()}
                className="border-2 border-dashed border-slate-700 hover:border-amber-500 bg-slate-800/40 hover:bg-slate-800/80 rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 group"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center group-hover:scale-110 transition">
                  {isProcessingZip ? <Loader2 className="w-6 h-6 animate-spin" /> : <Archive className="w-6 h-6" />}
                </div>
                <div>
                  <span className="text-sm font-bold text-white block">Upload ZIP Archive</span>
                  <span className="text-[11px] text-slate-400 block mt-1">
                    Upload a .zip folder containing your menu photos
                  </span>
                </div>
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  onChange={(e) => e.target.files && e.target.files[0] && handleZipFile(e.target.files[0])}
                  className="hidden"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Summary Stats Bar */}
              <div className="bg-slate-800/90 rounded-2xl p-4 border border-slate-700 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4 text-xs">
                  <span className="font-bold text-white font-mono">
                    Total: <strong>{matchItems.length}</strong>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 font-bold font-mono">
                    ✓ Matched: {matchedCount}
                  </span>
                  {unmatchedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/60 text-amber-300 font-bold font-mono">
                      ⚠ Unmatched: {unmatchedCount}
                    </span>
                  )}
                </div>

                {/* Overwrite Existing Toggle */}
                <div className="flex items-center gap-2 text-xs">
                  <label className="text-slate-300 font-medium cursor-pointer flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={overwriteExisting}
                      onChange={(e) => setOverwriteExisting(e.target.checked)}
                      className="accent-rose-500 rounded cursor-pointer"
                    />
                    <span>Replace existing product images</span>
                  </label>
                </div>
              </div>

              {/* Matched Items Table / List */}
              <div className="bg-slate-800/40 rounded-2xl border border-slate-800 divide-y divide-slate-800/80 overflow-hidden max-h-96 overflow-y-auto">
                {matchItems.map((item, index) => (
                  <div
                    key={index}
                    className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-800/60 transition"
                  >
                    {/* Thumbnail & File Name */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700">
                        <img src={item.dataUrl} alt={item.fileName} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-white block truncate">{item.fileName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {(item.fileSize / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    </div>

                    {/* Arrow / Match Indicator */}
                    <div className="shrink-0 text-slate-500">
                      <ArrowRight className="w-4 h-4" />
                    </div>

                    {/* Target Product Mapping Dropdown */}
                    <div className="flex-1 min-w-0 max-w-xs">
                      <select
                        value={item.matchedProductId || ''}
                        onChange={(e) => handleManualMap(index, e.target.value)}
                        disabled={isUploading || item.uploadStatus === 'success'}
                        className={`w-full bg-slate-900 border rounded-xl px-2.5 py-1.5 text-xs text-white transition focus:outline-hidden ${
                          item.matchedProductId
                            ? 'border-emerald-700/60 focus:border-emerald-500'
                            : 'border-amber-700/80 focus:border-amber-500'
                        }`}
                      >
                        <option value="">-- Select Target Product --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (₹{p.price})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Match Type Badge & Status */}
                    <div className="shrink-0 flex items-center gap-2">
                      {item.uploadStatus === 'success' ? (
                        <span className="text-[10px] font-bold text-emerald-400 font-mono flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Uploaded
                        </span>
                      ) : item.uploadStatus === 'uploading' ? (
                        <span className="text-[10px] font-bold text-rose-400 font-mono flex items-center gap-1">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                        </span>
                      ) : item.uploadStatus === 'error' ? (
                        <span className="text-[10px] font-bold text-rose-400 font-mono flex items-center gap-1" title={item.errorMessage}>
                          <AlertCircle className="w-3.5 h-3.5" /> Failed
                        </span>
                      ) : (
                        <span
                          className={`text-[9px] px-2 py-0.5 rounded-full font-bold font-mono ${
                            item.matchType === 'exact_id' || item.matchType === 'exact_name'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                              : item.matchType === 'slug_match' || item.matchType === 'manual'
                              ? 'bg-blue-950 text-blue-300 border border-blue-700/60'
                              : 'bg-amber-950 text-amber-300 border border-amber-700/60'
                          }`}
                        >
                          {item.matchType.toUpperCase().replace('_', ' ')}
                        </span>
                      )}

                      <button
                        onClick={() => handleRemoveItem(index)}
                        disabled={isUploading}
                        className="p-1 rounded-lg text-slate-500 hover:text-rose-400 transition cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {matchItems.length > 0 && (
              <button
                type="button"
                onClick={() => setMatchItems([])}
                disabled={isUploading}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Close
            </button>

            {matchItems.length > 0 && (
              <button
                type="button"
                onClick={handleExecuteUpload}
                disabled={isUploading || matchedCount === 0}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-2 shadow-md border border-rose-500 disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading ({overallProgress}%)</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload {matchedCount} Matched Images</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
