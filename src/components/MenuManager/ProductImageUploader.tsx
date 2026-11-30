import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  RefreshCw,
  Image as ImageIcon,
  Loader2,
  FileText,
  Copy,
  Check,
  ExternalLink,
} from 'lucide-react';
import { Product } from '../../types/productTypes';
import { uploadProductImageToCloudinary } from '../../services/cloudinaryService';
import { updateProductImage, removeProductImage } from '../../services/productService';
import { ProductImage } from '../ProductImage';

interface ProductImageUploaderProps {
  product: Product;
  restaurantId?: string;
  onSuccess?: () => void;
  onClose?: () => void;
}

export const ProductImageUploader: React.FC<ProductImageUploaderProps> = ({
  product,
  restaurantId = 'batchelors_cafe',
  onSuccess,
  onClose,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showConfirmRemove, setShowConfirmRemove] = useState<boolean>(false);
  const [showConfirmReplace, setShowConfirmReplace] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCopyUrl = (url: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  // Validate and select file
  const handleFileSelect = (file: File) => {
    setErrorMessage(null);
    setSuccessMessage(null);

    // Format validation
    const validExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    const isExtValid = validExts.some((ext) => file.name.toLowerCase().endsWith(ext));
    const isMimeValid = validMimes.includes(file.type);

    if (!isExtValid && !isMimeValid) {
      setErrorMessage('Unsupported file format. Please upload JPG, PNG, or WEBP.');
      return;
    }

    // Size validation (10 MB max)
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage(`File size (${(file.size / 1024 / 1024).toFixed(2)} MB) exceeds 10 MB limit.`);
      return;
    }

    setSelectedFile(file);

    // Create local object URL for instant preview
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);

    // If product already has an image, warn before replacing
    if (product.imageUrl) {
      setShowConfirmReplace(true);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  // Perform upload to Cloudinary & update Firestore
  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadProgress(10);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const uploadResult = await uploadProductImageToCloudinary({
        file: selectedFile,
        restaurantId,
        productId: product.id,
        productName: product.name,
        onProgress: (percent) => setUploadProgress(percent),
      });

      setUploadProgress(100);

      // Save image metadata to product
      await updateProductImage(product.id, restaurantId, {
        imageUrl: uploadResult.secureUrl,
        imagePublicId: uploadResult.publicId,
        imageProvider: 'cloudinary',
      });

      setSuccessMessage('Image successfully uploaded and updated!');
      setShowConfirmReplace(false);
      setSelectedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Upload failed. Please check network connection and try again.');
    } finally {
      setIsUploading(false);
    }
  };

  // Remove existing image
  const handleRemove = async () => {
    setIsUploading(true);
    try {
      await removeProductImage(product.id, restaurantId);
      setSuccessMessage('Product image removed.');
      setShowConfirmRemove(false);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to remove image.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancelSelection = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setShowConfirmReplace(false);
    setErrorMessage(null);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 text-slate-100 shadow-2xl space-y-4 max-w-lg w-full">
      {/* Feedback Banners */}
      {successMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-950/90 border border-emerald-700/80 text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-950/90 border border-rose-800 text-rose-300 text-xs font-medium flex items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={handleUpload}
            disabled={isUploading || !selectedFile}
            className="px-2.5 py-1 rounded-lg bg-rose-800 hover:bg-rose-700 text-white font-bold text-[11px] transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Current Product Image Display */}
      {product.imageUrl && !selectedFile && (
        <div className="bg-slate-800/60 rounded-2xl p-3.5 border border-slate-700/70 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700">
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  category={product.category}
                  variant="thumbnail"
                />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-bold text-white block">Current Active Image</span>
                <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  Active in POS & QR Menu
                </span>
                <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                  Provider: {product.imageProvider || 'Cloudinary'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => handleCopyUrl(product.imageUrl!)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition cursor-pointer flex items-center gap-1 text-xs"
                title="Copy Cloudinary Image URL"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline text-[11px]">{copiedUrl ? 'Copied' : 'Copy URL'}</span>
              </button>
              <button
                onClick={() => setShowConfirmRemove(true)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 border border-slate-700 transition cursor-pointer"
                title="Remove Image"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* URL Display Snippet */}
          <div className="bg-slate-950/60 rounded-xl px-3 py-1.5 border border-slate-800/80 flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400 font-mono truncate flex-1 select-all">
              {product.imageUrl}
            </span>
            <a
              href={product.imageUrl}
              target="_blank"
              rel="noreferrer"
              className="text-slate-500 hover:text-rose-400 shrink-0 p-1"
              title="Open full image in new tab"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      )}

      {/* Confirmation to Remove Image */}
      {showConfirmRemove && (
        <div className="p-4 rounded-2xl bg-rose-950/50 border border-rose-800/80 text-rose-200 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            <span>Remove Product Image?</span>
          </div>
          <p className="text-[11px] text-rose-200/80 leading-relaxed">
            This will remove the picture from this product in POS and QR Ordering. The product record and all other products will remain safe.
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={() => setShowConfirmRemove(false)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleRemove}
              disabled={isUploading}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
            >
              {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>Yes, Remove</span>
            </button>
          </div>
        </div>
      )}

      {/* Selected New File Preview */}
      {selectedFile && previewUrl && (
        <div className="bg-slate-800/80 rounded-2xl p-4 border border-rose-500/50 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-900 border border-rose-500/30 shrink-0">
              <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <span className="text-xs font-bold text-white block truncate">
                {selectedFile.name}
              </span>
              <span className="text-[11px] text-slate-400 font-mono block">
                {(selectedFile.size / 1024).toFixed(1)} KB • {selectedFile.type || 'Image'}
              </span>
              {showConfirmReplace && (
                <span className="text-[10px] text-amber-300 font-medium block">
                  Will replace existing image for "{product.name}" only
                </span>
              )}
            </div>
          </div>

          {/* Upload Progress Bar */}
          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                <span>Uploading to Cloudinary...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              onClick={handleCancelSelection}
              disabled={isUploading}
              className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleUpload}
              disabled={isUploading}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 shadow-md border border-rose-500"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading ({uploadProgress}%)</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Upload & Save</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Drag & Drop / File Selector Area */}
      {!selectedFile && (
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
              {product.imageUrl ? 'Click or Drag to Replace Image' : 'Click or Drag to Upload Product Image'}
            </span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              JPG, PNG, or WEBP (Max 10 MB)
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg, image/png, image/webp, image/jpg"
            onChange={handleInputChange}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
};

