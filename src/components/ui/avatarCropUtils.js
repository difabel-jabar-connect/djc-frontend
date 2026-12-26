export const CROP_VIEW_SIZE = 200;
const OUTPUT_SIZE = 512;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

export function clampCrop({ x, y, zoom }, natural, viewSize = CROP_VIEW_SIZE) {
  const safeZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(zoom) || 1));
  if (!natural?.width || !natural?.height) {
    return { x: 0, y: 0, zoom: safeZoom };
  }
  const baseScale = viewSize / Math.min(natural.width, natural.height);
  const dispW = natural.width * baseScale * safeZoom;
  const dispH = natural.height * baseScale * safeZoom;
  const maxX = Math.max(0, (dispW - viewSize) / 2);
  const maxY = Math.max(0, (dispH - viewSize) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y)),
    zoom: safeZoom,
  };
}

/**
 * Merender gambar terpotong persegi sesuai posisi (x, y) dan zoom ke data URI.
 * Bila browser/lingkungan tes tidak mendukung canvas/Image.onload, mengembalikan `src` asli.
 */
export function renderCroppedAvatar(src, crop, outputType = 'image/jpeg') {
  if (!src || typeof document === 'undefined') return Promise.resolve(src);
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '')) {
    return Promise.resolve(src);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(src), 1500);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (!natW || !natH) {
          finish(src);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = OUTPUT_SIZE;
        canvas.height = OUTPUT_SIZE;
        const ctx = canvas.getContext?.('2d');
        if (!ctx) {
          finish(src);
          return;
        }
        const clamped = clampCrop(crop, { width: natW, height: natH }, CROP_VIEW_SIZE);
        const baseScale = CROP_VIEW_SIZE / Math.min(natW, natH);
        const ratio = OUTPUT_SIZE / CROP_VIEW_SIZE;
        const drawW = natW * baseScale * clamped.zoom * ratio;
        const drawH = natH * baseScale * clamped.zoom * ratio;
        const drawX = (OUTPUT_SIZE - drawW) / 2 + clamped.x * ratio;
        const drawY = (OUTPUT_SIZE - drawH) / 2 + clamped.y * ratio;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        const mime = outputType === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, 0.9);
        finish(dataUrl && dataUrl.startsWith('data:image/') ? dataUrl : src);
      } catch {
        finish(src);
      }
    };
    img.onerror = () => finish(src);
    img.src = src;
  });
}
