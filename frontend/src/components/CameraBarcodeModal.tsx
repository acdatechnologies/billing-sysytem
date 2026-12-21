import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, AlertCircle } from 'lucide-react';

interface CameraBarcodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

export const CameraBarcodeModal: React.FC<CameraBarcodeModalProps> = ({
  isOpen,
  onClose,
  onScan,
}) => {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const containerId = 'vnd-camera-barcode-reader';

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setError(null);

    const startScanner = async () => {
      try {
        const html5QrCode = new Html5Qrcode(containerId);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 250, height: 140 },
          },
          (decodedText) => {
            if (!isMounted) return;
            onScan(decodedText);
            onClose();
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch (err: any) {
        if (!isMounted) return;
        setError(
          err?.message ||
            'Unable to access camera. Ensure HTTPS is enabled and camera permission is granted.'
        );
      }
    };

    const timer = window.setTimeout(startScanner, 120);

    return () => {
      isMounted = false;
      window.clearTimeout(timer);
      if (scannerRef.current) {
        const instance = scannerRef.current;
        scannerRef.current = null;
        if (instance.isScanning) {
          instance
            .stop()
            .then(() => instance.clear())
            .catch(() => {});
        }
      }
    };
  }, [isOpen, onScan, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-rose-400" />
            <h3 className="font-semibold text-sm">Scan Product Barcode</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {error ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Camera Error</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          ) : (
            <div
              id={containerId}
              className="w-full rounded-xl overflow-hidden bg-black min-h-[240px]"
            />
          )}

          <p className="text-xs text-center text-slate-500">
            Point your mobile camera at the product barcode or QR code.
          </p>
        </div>
      </div>
    </div>
  );
};
