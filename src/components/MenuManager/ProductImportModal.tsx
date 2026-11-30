import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Download,
  Loader2,
  FileText,
  Sparkles,
} from 'lucide-react';
import { Product, ProductImportValidationSummary } from '../../types/productTypes';
import {
  parseAndValidateProductFile,
  downloadProductImportTemplate,
  convertImportRowsToProducts,
} from '../../utils/productImportExport';
import { bulkSaveProducts } from '../../services/productService';

interface ProductImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingProducts: Product[];
  restaurantId?: string;
  onSuccess?: () => void;
}

export const ProductImportModal: React.FC<ProductImportModalProps> = ({
  isOpen,
  onClose,
  existingProducts,
  restaurantId = 'batchelors_cafe',
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [summary, setSummary] = useState<ProductImportValidationSummary | null>(null);
  const [overwriteImages, setOverwriteImages] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{ created: number; updated: number } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (file: File) => {
    setSelectedFile(file);
    setIsParsing(true);
    setErrorMessage(null);
    setImportResult(null);

    try {
      const parsedSummary = await parseAndValidateProductFile(file, existingProducts, restaurantId);
      setSummary(parsedSummary);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to parse file. Please verify format.');
      setSummary(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleExecuteImport = async () => {
    if (!summary || summary.validRows.length === 0) return;

    setIsImporting(true);
    setErrorMessage(null);

    try {
      const productsToSave = convertImportRowsToProducts(summary.validRows, restaurantId);
      const res = await bulkSaveProducts(restaurantId, productsToSave, overwriteImages);
      setImportResult(res);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to import products to database.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setSummary(null);
    setImportResult(null);
    setErrorMessage(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto font-sans">
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col text-slate-100 max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">Import Products (Excel / CSV)</h2>
              <p className="text-xs text-slate-400">
                Bulk create or update menu items, prices, categories, and image URLs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={downloadProductImportTemplate}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 border border-slate-700 cursor-pointer"
              title="Download Excel Import Template"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Template</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Error Banner */}
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-950/90 border border-rose-800 text-rose-300 text-xs font-medium flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Import Result Success Banner */}
          {importResult && (
            <div className="p-4 rounded-2xl bg-emerald-950/90 border border-emerald-700/60 text-emerald-300 text-xs font-semibold flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <span className="font-bold">Import Successful! </span>
                <span>Created {importResult.created} new products and updated {importResult.updated} existing items.</span>
              </div>
            </div>
          )}

          {/* Upload Dropzone */}
          {!summary ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-700 hover:border-rose-500 bg-slate-800/40 hover:bg-slate-800/80 rounded-2xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center gap-3 group"
            >
              <div className="w-14 h-14 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center group-hover:scale-110 transition">
                {isParsing ? <Loader2 className="w-7 h-7 animate-spin" /> : <UploadCloud className="w-7 h-7" />}
              </div>
              <div>
                <span className="text-sm font-bold text-white block">
                  {isParsing ? 'Validating File Content...' : 'Choose or Drag & Drop Excel / CSV File'}
                </span>
                <span className="text-[11px] text-slate-400 block mt-1">
                  Supported formats: <strong>.xlsx, .xls, .csv</strong>
                </span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={(e) => e.target.files && e.target.files[0] && handleFileChange(e.target.files[0])}
                className="hidden"
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Validation Summary Bar */}
              <div className="bg-slate-800/90 rounded-2xl p-4 border border-slate-700 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold block uppercase font-mono">Total Rows</span>
                  <span className="text-lg font-black text-white font-mono">{summary.totalRows}</span>
                </div>
                <div className="bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-800/60">
                  <span className="text-[10px] text-emerald-400 font-bold block uppercase font-mono">Valid Items</span>
                  <span className="text-lg font-black text-emerald-300 font-mono">{summary.validRows.length}</span>
                </div>
                <div className="bg-amber-950/40 p-2.5 rounded-xl border border-amber-800/60">
                  <span className="text-[10px] text-amber-400 font-bold block uppercase font-mono">Missing Images</span>
                  <span className="text-lg font-black text-amber-300 font-mono">{summary.missingImageCount}</span>
                </div>
                <div className="bg-rose-950/40 p-2.5 rounded-xl border border-rose-800/60">
                  <span className="text-[10px] text-rose-400 font-bold block uppercase font-mono">Invalid Rows</span>
                  <span className="text-lg font-black text-rose-300 font-mono">{summary.invalidRows.length}</span>
                </div>
              </div>

              {/* Overwrite Images Preference */}
              <div className="bg-slate-800/60 rounded-2xl p-3.5 border border-slate-700/80 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-white block">Duplicate Image Handling</span>
                  <span className="text-[11px] text-slate-400">
                    {overwriteImages
                      ? 'Overwrite: Imported image URLs will replace existing product photos.'
                      : 'Safe: Keep current product images if already uploaded.'}
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={overwriteImages}
                    onChange={(e) => setOverwriteImages(e.target.checked)}
                    className="accent-rose-500 rounded cursor-pointer"
                  />
                  <span className="ml-2 text-xs font-semibold text-slate-300">Replace Images</span>
                </label>
              </div>

              {/* Row-by-Row Preview List */}
              <div className="bg-slate-900/60 rounded-2xl border border-slate-800 divide-y divide-slate-800 overflow-hidden max-h-72 overflow-y-auto">
                {summary.validRows.map((row) => (
                  <div key={row.rowNumber} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-500">#{row.rowNumber}</span>
                        <span className="font-bold text-white truncate">{row.productName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">₹{row.price}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono">
                          {row.category}
                        </span>
                      </div>
                      {row.imageUrl ? (
                        <span className="text-[10px] text-emerald-400 font-mono block truncate">
                          Image: {row.imageUrl.slice(0, 45)}...
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-400/80 font-mono block">
                          No Image (Will use placeholder)
                        </span>
                      )}
                    </div>

                    <div className="shrink-0">
                      <span
                        className={`text-[9px] font-bold font-mono px-2 py-0.5 rounded-full ${
                          row.actionType === 'create'
                            ? 'bg-blue-950 text-blue-300 border border-blue-700/60'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {row.actionType === 'create' ? '+ NEW' : 'UPDATE'}
                      </span>
                    </div>
                  </div>
                ))}

                {summary.invalidRows.map((row) => (
                  <div key={row.rowNumber} className="p-3 bg-rose-950/20 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-rose-400">Row #{row.rowNumber}</span>
                        <span className="font-bold text-rose-300">{row.productName}</span>
                      </div>
                      <p className="text-[10px] text-rose-400/90 font-mono">
                        {row.errors.join(' • ')}
                      </p>
                    </div>
                    <span className="text-[9px] font-bold font-mono px-2 py-0.5 rounded-full bg-rose-950 text-rose-400 border border-rose-800">
                      INVALID
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {summary && (
              <button
                type="button"
                onClick={handleReset}
                disabled={isImporting}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Choose Another File
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
            >
              {importResult ? 'Done' : 'Cancel'}
            </button>

            {summary && summary.validRows.length > 0 && !importResult && (
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={isImporting}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition cursor-pointer flex items-center gap-2 shadow-md border border-rose-500 disabled:opacity-50"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Import {summary.validRows.length} Valid Products</span>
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
