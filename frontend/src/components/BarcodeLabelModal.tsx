import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Printer,
  QrCode,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
} from 'lucide-react';
import { Product } from '../types';
import { productApi } from '../api/productApi';
import { settingsApi } from '../api/settingsApi';
import { generateUniqueBarcode, renderBarcodeSvgMarkup } from '../utils/barcodeUtils';

interface BarcodeLabelModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  existingBarcodes?: string[];
  onBarcodeAssigned?: (updatedProduct: Product) => void;
}

type LabelLayout = 'THERMAL_50x25' | 'A4_SHEET';

export const BarcodeLabelModal: React.FC<BarcodeLabelModalProps> = ({
  isOpen,
  onClose,
  product,
  existingBarcodes = [],
  onBarcodeAssigned,
}) => {
  const [barcodeValue, setBarcodeValue] = useState('');
  const [copies, setCopies] = useState<number>(1);
  const [layout, setLayout] = useState<LabelLayout>('A4_SHEET');
  const [showShopName, setShowShopName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showVariant, setShowVariant] = useState(true);
  const [shopName, setShopName] = useState('VND Tech Enterprises');
  const [isSavingBarcode, setIsSavingBarcode] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !product) return;

    setBarcodeValue((product.barcode || product.code || '').trim());
    setCopies(Math.min(100, Math.max(1, product.current_stock > 0 ? Math.min(product.current_stock, 12) : 1)));
    setFeedback(null);

    settingsApi
      .getBusinessInfo()
      .then((biz) => {
        if (biz?.name) setShopName(biz.name);
      })
      .catch(() => {});
  }, [isOpen, product]);

  const barcodeSvg = useMemo(() => {
    return renderBarcodeSvgMarkup(barcodeValue, {
      width: layout === 'THERMAL_50x25' ? 1.5 : 1.6,
      height: layout === 'THERMAL_50x25' ? 32 : 38,
      fontSize: 11,
      displayValue: true,
      margin: 2,
    });
  }, [barcodeValue, layout]);

  if (!isOpen || !product) return null;

  const variantLabel = [product.size ? `Size: ${product.size}` : '', product.color || '']
    .filter(Boolean)
    .join(' • ');

  const handleAutoGenerateAndSave = async () => {
    const newCode = generateUniqueBarcode(existingBarcodes);
    setBarcodeValue(newCode);
    setFeedback(null);

    try {
      setIsSavingBarcode(true);
      const updated = await productApi.updateProduct(product.id, {
        ...product,
        barcode: newCode,
      });
      onBarcodeAssigned?.(updated);
      setFeedback({
        type: 'success',
        message: `Barcode "${newCode}" generated and saved to ${product.name}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Generated locally, but failed to save to product.',
      });
    } finally {
      setIsSavingBarcode(false);
    }
  };

  const handleSaveBarcodeOnly = async () => {
    const trimmed = barcodeValue.trim();
    if (!trimmed) return;
    try {
      setIsSavingBarcode(true);
      const updated = await productApi.updateProduct(product.id, {
        ...product,
        barcode: trimmed,
      });
      onBarcodeAssigned?.(updated);
      setFeedback({
        type: 'success',
        message: `Barcode "${trimmed}" saved to ${product.name}.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to save barcode.',
      });
    } finally {
      setIsSavingBarcode(false);
    }
  };

  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const buildPrintableLabelsHtml = (): string => {
    const count = Math.min(100, Math.max(1, Number(copies) || 1));
    const singleCardHtml = `
      <div class="label-card">
        ${showShopName ? `<div class="shop">${escapeHtml(shopName)}</div>` : ''}
        <div class="prod-name">${escapeHtml(product.name)}</div>
        ${showVariant && variantLabel ? `<div class="variant">${escapeHtml(variantLabel)}</div>` : ''}
        <div class="svg-wrap">${barcodeSvg}</div>
        <div class="footer-row">
          <span class="sku">SKU: ${escapeHtml(product.code)}</span>
          ${showPrice ? `<span class="price">MRP ₹${Number(product.selling_price || 0).toFixed(2)}</span>` : ''}
        </div>
      </div>
    `;

    const cards = Array.from({ length: count }, () => singleCardHtml).join('');

    if (layout === 'THERMAL_50x25') {
      return `
        <style>
          @page { size: 50mm 25mm; margin: 1mm; }
          .labels-wrap { display: block; }
          .label-card {
            width: 48mm;
            height: 23mm;
            padding: 1.5mm 2mm;
            text-align: center;
            page-break-after: always;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            border: 0.5px dashed #cbd5e1;
            font-family: Arial, sans-serif;
          }
          .label-card:last-child { page-break-after: auto; }
          .shop { font-size: 7px; font-weight: 700; text-transform: uppercase; color: #334155; letter-spacing: 0.4px; }
          .prod-name { font-size: 8.5px; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .variant { font-size: 7px; font-weight: 600; color: #475569; }
          .svg-wrap svg { max-height: 11mm; width: auto; margin: 0 auto; }
          .footer-row { display: flex; justify-content: space-between; align-items: center; font-size: 8px; border-top: 0.5px solid #e2e8f0; padding-top: 1px; }
          .sku { font-family: monospace; color: #475569; font-size: 7px; }
          .price { font-weight: 800; color: #0f172a; font-size: 9px; }
          @media print { .label-card { border: none; } }
        </style>
        <div class="labels-wrap">${cards}</div>
      `;
    }

    return `
      <style>
        @page { size: A4; margin: 8mm; }
        .labels-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 4mm;
          font-family: Arial, sans-serif;
        }
        .label-card {
          border: 1px dashed #cbd5e1;
          border-radius: 4px;
          padding: 6px 8px;
          text-align: center;
          background: #ffffff;
          break-inside: avoid;
          page-break-inside: avoid;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 29mm;
        }
        .shop { font-size: 8px; font-weight: 700; text-transform: uppercase; color: #475569; letter-spacing: 0.5px; }
        .prod-name { font-size: 10px; font-weight: 700; color: #0f172a; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .variant { font-size: 8.5px; font-weight: 600; color: #b91c1c; margin-top: 1px; }
        .svg-wrap { margin: 2px 0; }
        .svg-wrap svg { max-height: 44px; width: auto; margin: 0 auto; }
        .footer-row { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 3px; margin-top: 2px; }
        .sku { font-family: monospace; font-size: 8px; color: #64748b; }
        .price { font-weight: 800; font-size: 11px; color: #0f172a; }
      </style>
      <div class="labels-grid">${cards}</div>
    `;
  };

  const handlePrintLabels = async () => {
    if (!barcodeValue.trim() || !barcodeSvg) {
      setFeedback({ type: 'error', message: 'Please enter or auto-generate a valid barcode first.' });
      return;
    }

    const htmlContent = buildPrintableLabelsHtml();

    try {
      setIsPrinting(true);
      setFeedback(null);

      // In Electron desktop mode, use dedicated background print service
      if (window.electronAPI?.printInvoice) {
        const result = await settingsApi.printInvoice({
          htmlContent,
          paperSize: layout === 'THERMAL_50x25' ? '58mm' : 'A4',
          silent: false,
        });
        if (result.success) {
          setFeedback({ type: 'success', message: 'Barcode stickers sent to printer!' });
        } else {
          setFeedback({ type: 'error', message: result.message || 'Printing failed.' });
        }
        return;
      }

      // In Web browser mode, print cleanly inside an isolated hidden iframe
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (doc) {
        doc.open();
        doc.write(`<!DOCTYPE html><html><head><title>Barcode Labels - ${escapeHtml(product.name)}</title></head><body>${htmlContent}</body></html>`);
        doc.close();
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 1000);
        }, 150);
        setFeedback({ type: 'success', message: 'Print dialog opened for barcode stickers.' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to print barcode labels.' });
    } finally {
      setIsPrinting(false);
    }
  };

  const hasUnsavedBarcode = barcodeValue.trim() !== '' && barcodeValue.trim() !== (product.barcode || '').trim();

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-4">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">Print Barcode Tag Stickers</h3>
              <p className="text-[11px] text-slate-500">
                {product.name} {variantLabel ? `(${variantLabel})` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs">
          {feedback && (
            <div
              className={`p-3 rounded-lg border flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Barcode Value & Auto Generate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-slate-700">Barcode Number</label>
                <button
                  type="button"
                  onClick={handleAutoGenerateAndSave}
                  disabled={isSavingBarcode}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-800 disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  {isSavingBarcode ? 'Saving...' : 'Auto-Generate'}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={barcodeValue}
                  onChange={(e) => setBarcodeValue(e.target.value)}
                  placeholder="Enter or generate barcode"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                />
                {hasUnsavedBarcode && (
                  <button
                    type="button"
                    onClick={handleSaveBarcodeOnly}
                    disabled={isSavingBarcode}
                    className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold text-[11px] shrink-0"
                  >
                    Save
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-semibold text-slate-700">Number of Stickers</label>
                <div className="flex items-center gap-1">
                  {[1, 5, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCopies(n)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                        copies === n
                          ? 'bg-red-50 text-red-700 border-red-300'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                  {product.current_stock > 0 && (
                    <button
                      type="button"
                      onClick={() => setCopies(Math.min(100, Math.round(product.current_stock)))}
                      className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100"
                    >
                      Stock ({product.current_stock})
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Copy className="w-4 h-4 text-slate-400" />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={copies}
                  onChange={(e) => setCopies(Math.min(100, Math.max(1, parseInt(e.target.value || '1', 10))))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
            </div>
          </div>

          {/* Layout & Display Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Sticker Paper Format</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLayout('A4_SHEET')}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    layout === 'A4_SHEET'
                      ? 'border-red-600 bg-red-50/70 text-red-900 ring-1 ring-red-600'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="font-bold">A4 Sticker Sheet</div>
                  <div className="text-[10px] text-slate-500">3 Columns (Normal Printer)</div>
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('THERMAL_50x25')}
                  className={`p-2.5 rounded-lg border text-left transition-all ${
                    layout === 'THERMAL_50x25'
                      ? 'border-red-600 bg-red-50/70 text-red-900 ring-1 ring-red-600'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="font-bold">Thermal Tag Roll</div>
                  <div className="text-[10px] text-slate-500">50mm × 25mm Label</div>
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Include on Tag</label>
              <div className="flex flex-wrap gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showShopName}
                    onChange={(e) => setShowShopName(e.target.checked)}
                    className="accent-red-600"
                  />
                  <span className="font-medium text-slate-700">Shop Name</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showVariant}
                    onChange={(e) => setShowVariant(e.target.checked)}
                    className="accent-red-600"
                  />
                  <span className="font-medium text-slate-700">Size / Color</span>
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPrice}
                    onChange={(e) => setShowPrice(e.target.checked)}
                    className="accent-red-600"
                  />
                  <span className="font-medium text-slate-700">MRP Price</span>
                </label>
              </div>
            </div>
          </div>

          {/* Live Sticker Preview */}
          <div className="p-5 bg-slate-100/80 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Live Sticker Preview (1 of {copies})
            </div>
            <div className="bg-white border border-dashed border-slate-300 rounded-lg px-4 py-3 w-64 text-center shadow-xs">
              {showShopName && (
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  {shopName}
                </div>
              )}
              <div className="text-xs font-bold text-slate-900 truncate mt-0.5">{product.name}</div>
              {showVariant && variantLabel && (
                <div className="text-[10px] font-semibold text-red-700 mt-0.5">{variantLabel}</div>
              )}
              <div className="my-1.5">
                {barcodeSvg ? (
                  <div dangerouslySetInnerHTML={{ __html: barcodeSvg }} />
                ) : (
                  <div className="py-4 text-[11px] text-slate-400 italic">
                    Enter or auto-generate a barcode to preview
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-[10px]">
                <span className="font-mono text-slate-500">SKU: {product.code}</span>
                {showPrice && (
                  <span className="font-extrabold text-slate-900 text-xs">
                    MRP ₹{Number(product.selling_price || 0).toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg transition-colors"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrintLabels}
            disabled={isPrinting || !barcodeSvg}
            className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold rounded-lg shadow-sm shadow-red-600/30 transition-all disabled:opacity-50"
          >
            <Printer className="w-4 h-4" />
            <span>{isPrinting ? 'Printing...' : `Print ${copies} Sticker${copies > 1 ? 's' : ''}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
