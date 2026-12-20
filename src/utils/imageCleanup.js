// Pure Canvas 2D client-side image cleanup helpers for watch parts.

import { hexToRgb, rgbToHex } from './colorExtractor.js';

export { rgbToHex };

const getDimensions = (imgOrCanvas) => ({
  w: imgOrCanvas.naturalWidth || imgOrCanvas.width || 600,
  h: imgOrCanvas.naturalHeight || imgOrCanvas.height || 600
});

const colorDistSq = (r1, g1, b1, r2, g2, b2) => {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
};

const smoothstep = (t) => {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped * clamped * (3 - 2 * clamped);
};

const createCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/**
 * Loads an image from a URL / data URL and resolves to the decoded HTMLImageElement.
 * Handles SVGs whose naturalWidth/naturalHeight may be 0 without throwing.
 */
export const loadImageFromSrc = (src) => {
  return new Promise((resolve, reject) => {
    if (!src) {
      reject(new Error('Image source is empty.'));
      return;
    }

    const img = new Image();
    if (
      typeof src === 'string' &&
      /^https?:\/\//i.test(src) &&
      typeof window !== 'undefined' &&
      !src.startsWith(window.location.origin)
    ) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err || new Error('Failed to load image.'));
    img.src = src;
  });
};

/**
 * Draws an HTMLImageElement (or canvas) onto a fresh canvas, downscaling proportionally
 * if its largest dimension exceeds `maxDim`.
 */
export const imageToCanvas = (img, maxDim = 1400) => {
  const { w, h } = getDimensions(img);
  const largest = Math.max(w, h);
  const scale = maxDim > 0 && largest > maxDim ? maxDim / largest : 1;
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));

  const canvas = createCanvas(dw, dh);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, dw, dh);
  return canvas;
};

/**
 * Resizes an image or canvas proportionally only if max(w, h) > maxDim and returns a data URL.
 */
export const resizeImageToDataUrl = (imgOrCanvas, maxDim = 1400, mime = 'image/png') => {
  const { w, h } = getDimensions(imgOrCanvas);
  const largest = Math.max(w, h);

  if (
    typeof HTMLCanvasElement !== 'undefined' &&
    imgOrCanvas instanceof HTMLCanvasElement &&
    (maxDim <= 0 || largest <= maxDim)
  ) {
    return imgOrCanvas.toDataURL(mime);
  }

  const canvas = imageToCanvas(imgOrCanvas, maxDim);
  return canvas.toDataURL(mime);
};

/**
 * Reads the 4 corner pixels of an image or canvas.
 * Averages similar opaque corners, or falls back to top-left when corners differ strongly.
 */
export const sampleCornerColor = (imgOrCanvas) => {
  const canvas =
    typeof HTMLCanvasElement !== 'undefined' && imgOrCanvas instanceof HTMLCanvasElement
      ? imgOrCanvas
      : imageToCanvas(imgOrCanvas, 256);

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width: w, height: h } = canvas;
  const coords = [
    [0, 0],
    [Math.max(0, w - 1), 0],
    [0, Math.max(0, h - 1)],
    [Math.max(0, w - 1), Math.max(0, h - 1)]
  ];

  const samples = [];
  for (const [x, y] of coords) {
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    if (pixel[3] > 0) {
      samples.push({ r: pixel[0], g: pixel[1], b: pixel[2] });
    }
  }

  if (samples.length === 0) {
    return { r: 255, g: 255, b: 255, hex: '#FFFFFF' };
  }

  const topLeft = samples[0];
  let maxDistSq = 0;
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i];
    const dSq = colorDistSq(topLeft.r, topLeft.g, topLeft.b, s.r, s.g, s.b);
    if (dSq > maxDistSq) maxDistSq = dSq;
  }

  let r;
  let g;
  let b;
  if (maxDistSq > 60 * 60) {
    r = topLeft.r;
    g = topLeft.g;
    b = topLeft.b;
  } else {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const s of samples) {
      sumR += s.r;
      sumG += s.g;
      sumB += s.b;
    }
    r = Math.round(sumR / samples.length);
    g = Math.round(sumG / samples.length);
    b = Math.round(sumB / samples.length);
  }

  return { r, g, b, hex: rgbToHex(r, g, b) };
};

/**
 * Suppresses dominant chroma cast (magenta, green, blue, cyan, yellow, red)
 * on near-target and semi-transparent edge pixels to remove halo fringes on metallic parts.
 */
const applyDespillPass = (data, target, tolerance) => {
  const { r: tr, g: tg, b: tb } = target;
  const maxT = Math.max(tr, tg, tb);
  const minT = Math.min(tr, tg, tb);
  const targetSat = maxT - minT;

  // Only meaningful for chromatic key backgrounds (e.g. magenta/green/blue/cyan).
  if (targetSat < 25) return;

  const midT = (maxT + minT) / 2;
  const keyR = tr > midT;
  const keyG = tg > midT;
  const keyB = tb > midT;

  const despillLimit = Math.max(1, tolerance * 1.6);
  const totalPixels = data.length / 4;

  for (let p = 0; p < totalPixels; p++) {
    const i = p * 4;
    const a = data[i + 3];
    if (a === 0) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const dist = Math.sqrt(colorDistSq(r, g, b, tr, tg, tb));
    const isEdge = a < 255;
    if (!isEdge && dist >= despillLimit) continue;

    const prox = dist < despillLimit ? 1 - dist / despillLimit : 0;
    const strength = isEdge ? Math.max(0.65, prox) : prox;

    // Anchor value is the brightest non-key channel (keeps neutrals neutral).
    let anchor = 0;
    let hasAnchor = false;
    if (!keyR) { anchor = hasAnchor ? Math.max(anchor, r) : r; hasAnchor = true; }
    if (!keyG) { anchor = hasAnchor ? Math.max(anchor, g) : g; hasAnchor = true; }
    if (!keyB) { anchor = hasAnchor ? Math.max(anchor, b) : b; hasAnchor = true; }
    if (!hasAnchor) continue;

    if (keyR && r > anchor) {
      data[i] = Math.round(r - (r - anchor) * strength);
    }
    if (keyG && g > anchor) {
      data[i + 1] = Math.round(g - (g - anchor) * strength);
    }
    if (keyB && b > anchor) {
      data[i + 2] = Math.round(b - (b - anchor) * strength);
    }
  }
};

/**
 * Removes a solid background color from `sourceCanvas` and returns a new processed canvas.
 */
export const removeSolidBackground = (
  sourceCanvas,
  {
    targetHex = '#FFFFFF',
    tolerance = 35,
    feather = 1,
    edgeFloodOnly = true,
    despill = false
  } = {}
) => {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const outCanvas = createCanvas(w, h);
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  outCtx.drawImage(sourceCanvas, 0, 0);

  const imageData = outCtx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const target = hexToRgb(targetHex);
  const tol = Math.max(0, tolerance);
  const tolSq = tol * tol;
  const fth = Math.max(0, feather);
  const pixelCount = w * h;

  if (edgeFloodOnly) {
    const visited = new Uint8Array(pixelCount);
    const queue = new Int32Array(pixelCount);
    let head = 0;
    let tail = 0;

    const trySeed = (idx) => {
      if (visited[idx]) return;
      const o = idx * 4;
      const a = data[o + 3];
      if (a === 0 || colorDistSq(data[o], data[o + 1], data[o + 2], target.r, target.g, target.b) <= tolSq) {
        visited[idx] = 1;
        data[o + 3] = 0;
        queue[tail++] = idx;
      }
    };

    // Seed all 4 border edges.
    for (let x = 0; x < w; x++) {
      trySeed(x);
      if (h > 1) trySeed((h - 1) * w + x);
    }
    for (let y = 1; y < h - 1; y++) {
      trySeed(y * w);
      if (w > 1) trySeed(y * w + (w - 1));
    }

    // Iterative 4-connected BFS flood-fill.
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;

      if (x > 0) trySeed(idx - 1);
      if (x < w - 1) trySeed(idx + 1);
      if (y > 0) trySeed(idx - w);
      if (y < h - 1) trySeed(idx + w);
    }

    // Soften boundary pixels adjacent to cleared pixels.
    if (fth > 0) {
      const featherSpan = fth * 18;
      const outer = tol + featherSpan;
      const outerSq = outer * outer;

      for (let y = 0; y < h; y++) {
        const rowOffset = y * w;
        for (let x = 0; x < w; x++) {
          const idx = rowOffset + x;
          if (visited[idx]) continue;

          const o = idx * 4;
          const a = data[o + 3];
          if (a === 0) continue;

          let adjacentCleared = false;
          if (x > 0 && visited[idx - 1]) adjacentCleared = true;
          else if (x < w - 1 && visited[idx + 1]) adjacentCleared = true;
          else if (y > 0 && visited[idx - w]) adjacentCleared = true;
          else if (y < h - 1 && visited[idx + w]) adjacentCleared = true;
          else if (x > 0 && y > 0 && visited[idx - w - 1]) adjacentCleared = true;
          else if (x < w - 1 && y > 0 && visited[idx - w + 1]) adjacentCleared = true;
          else if (x > 0 && y < h - 1 && visited[idx + w - 1]) adjacentCleared = true;
          else if (x < w - 1 && y < h - 1 && visited[idx + w + 1]) adjacentCleared = true;

          if (!adjacentCleared) continue;

          const dSq = colorDistSq(data[o], data[o + 1], data[o + 2], target.r, target.g, target.b);
          if (dSq <= outerSq) {
            const dist = Math.sqrt(dSq);
            const alphaFactor = smoothstep((dist - tol) / featherSpan);
            data[o + 3] = Math.round(a * alphaFactor);
          }
        }
      }
    }
  } else {
    const featherSpan = fth * 22;
    const outer = tol + featherSpan;
    const outerSq = outer * outer;

    for (let p = 0; p < pixelCount; p++) {
      const o = p * 4;
      const a = data[o + 3];
      if (a === 0) continue;

      const dSq = colorDistSq(data[o], data[o + 1], data[o + 2], target.r, target.g, target.b);
      if (dSq <= tolSq) {
        data[o + 3] = 0;
      } else if (fth > 0 && dSq <= outerSq) {
        const dist = Math.sqrt(dSq);
        const alphaFactor = smoothstep((dist - tol) / featherSpan);
        data[o + 3] = Math.round(a * alphaFactor);
      }
    }
  }

  if (despill) {
    applyDespillPass(data, target, tol);
  }

  outCtx.putImageData(imageData, 0, 0);
  return outCanvas;
};

/**
 * Punches a circular cutout with a smoothstep-feathered edge inside `sourceCanvas`.
 */
export const punchCircleCutout = (
  sourceCanvas,
  { cxRatio = 0.5, cyRatio = 0.5, radiusRatio = 0.32, featherPx = 2 } = {}
) => {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const outCanvas = createCanvas(w, h);
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  outCtx.drawImage(sourceCanvas, 0, 0);

  const imageData = outCtx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const cx = cxRatio * w;
  const cy = cyRatio * h;
  const radius = Math.max(0, radiusRatio) * Math.min(w, h);
  const fPx = Math.max(0, featherPx);
  const inner = Math.max(0, radius - fPx / 2);
  const outer = radius + fPx / 2;
  const innerSq = inner * inner;
  const outerSq = outer * outer;

  for (let y = 0; y < h; y++) {
    const dy = y - cy;
    const dySq = dy * dy;
    const rowOffset = y * w;

    for (let x = 0; x < w; x++) {
      const dx = x - cx;
      const distSq = dx * dx + dySq;
      if (distSq >= outerSq) continue;

      const o = (rowOffset + x) * 4;
      const a = data[o + 3];
      if (a === 0) continue;

      if (fPx <= 0 || distSq <= innerSq) {
        data[o + 3] = 0;
      } else {
        const dist = Math.sqrt(distSq);
        const factor = smoothstep((dist - inner) / (outer - inner));
        data[o + 3] = Math.round(a * factor);
      }
    }
  }

  outCtx.putImageData(imageData, 0, 0);
  return outCanvas;
};

/**
 * Crops a canvas by edge ratios clamped to [0, 0.45], ensuring output dimensions stay >= 16px
 * (or the original dimension if the source canvas itself is smaller than 16px).
 */
export const cropCanvas = (
  sourceCanvas,
  { top = 0, bottom = 0, left = 0, right = 0 } = {}
) => {
  const clampRatio = (v) => Math.max(0, Math.min(0.45, Number(v) || 0));
  const t = clampRatio(top);
  const b = clampRatio(bottom);
  const l = clampRatio(left);
  const r = clampRatio(right);

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const minW = Math.min(w, 16);
  const minH = Math.min(h, 16);

  let sx = Math.round(w * l);
  let sy = Math.round(h * t);
  let sw = Math.round(w * (1 - l - r));
  let sh = Math.round(h * (1 - t - b));

  if (sw < minW) {
    sw = minW;
    sx = Math.min(sx, w - sw);
  }
  if (sh < minH) {
    sh = minH;
    sy = Math.min(sy, h - sh);
  }

  sx = Math.max(0, Math.min(w - sw, sx));
  sy = Math.max(0, Math.min(h - sh, sy));

  const outCanvas = createCanvas(sw, sh);
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
  return outCanvas;
};

/**
 * Runs the full cleanup pipeline on an image:
 * imageToCanvas -> cropCanvas (if any crop > 0) -> removeSolidBackground (if removeBgEnabled)
 * -> punchCircleCutout (if punchCircleEnabled) -> { canvas, dataUrl }.
 */
export const processPartImage = (img, options = {}) => {
  let canvas = imageToCanvas(img, options.maxDim || 1400);

  const crop = options.crop || {
    top: options.cropTop || 0,
    bottom: options.cropBottom || 0,
    left: options.cropLeft || 0,
    right: options.cropRight || 0
  };
  if (crop.top > 0 || crop.bottom > 0 || crop.left > 0 || crop.right > 0) {
    canvas = cropCanvas(canvas, crop);
  }

  if (options.removeBgEnabled) {
    canvas = removeSolidBackground(canvas, {
      targetHex: options.targetHex,
      tolerance: options.tolerance,
      feather: options.feather,
      edgeFloodOnly: options.edgeFloodOnly,
      despill: options.despill
    });
  }

  if (options.punchCircleEnabled) {
    canvas = punchCircleCutout(canvas, {
      cxRatio: options.cxRatio,
      cyRatio: options.cyRatio,
      radiusRatio: options.radiusRatio,
      featherPx: options.featherPx
    });
  }

  return {
    canvas,
    dataUrl: canvas.toDataURL('image/png')
  };
};
