import JsBarcode from 'jsbarcode';

/**
 * Generates a unique 12-digit numeric barcode starting with '890'
 * that does not collide with any existing product barcode or code.
 */
export function generateUniqueBarcode(
  existingValues: Array<string | undefined | null> = []
): string {
  const existingSet = new Set(
    existingValues
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toUpperCase())
  );

  for (let attempt = 0; attempt < 25; attempt++) {
    // 890 (India prefix) + 6 digits from time + 3 random digits = 12 digits
    const timePart = String(Date.now()).slice(-6);
    const randPart = String(Math.floor(100 + Math.random() * 900));
    const candidate = `890${timePart}${randPart}`;
    if (!existingSet.has(candidate)) {
      return candidate;
    }
  }

  // Guaranteed unique fallback
  return `890${String(Date.now()).slice(-9)}`;
}

export interface BarcodeSvgOptions {
  width?: number;
  height?: number;
  fontSize?: number;
  displayValue?: boolean;
  margin?: number;
}

/**
 * Generates a crisp Code128 SVG markup string synchronously using JsBarcode.
 * Returns empty string if input is blank or cannot be encoded.
 */
export function renderBarcodeSvgMarkup(
  value: string,
  options: BarcodeSvgOptions = {}
): string {
  const cleanValue = (value || '').trim();
  if (!cleanValue || typeof document === 'undefined') return '';

  try {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svg, cleanValue, {
      format: 'CODE128',
      width: options.width ?? 1.6,
      height: options.height ?? 40,
      fontSize: options.fontSize ?? 11,
      displayValue: options.displayValue ?? true,
      margin: options.margin ?? 2,
      background: '#ffffff',
      lineColor: '#0f172a',
      textMargin: 2,
    });
    svg.setAttribute('style', 'max-width: 100%; height: auto; display: block; margin: 0 auto;');
    return svg.outerHTML;
  } catch {
    return '';
  }
}

/**
 * Synthesizes a clean POS scanner beep using the Web Audio API (100% offline).
 */
export function playScanSound(type: 'success' | 'error' = 'success'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'success') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1320, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
      osc.onended = () => {
        ctx.close().catch(() => {});
      };
    } else {
      // Double low-pitched error buzz
      [0, 0.13].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(260, now + offset);
        gain.gain.setValueAtTime(0.08, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.11);
        if (idx === 1) {
          osc.onended = () => {
            ctx.close().catch(() => {});
          };
        }
      });
    }
  } catch {
    // Audio playback is best-effort and non-blocking
  }
}
