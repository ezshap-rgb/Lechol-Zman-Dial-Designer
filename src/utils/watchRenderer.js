// Unified layered Watch Assembly Canvas renderer & high-resolution preview exporter.

import { drawDialToContext } from './dialRenderer.js';
import { WATCH_HAND_FINISHES } from '../constants/presets.js';

export const WATCH_CANVAS_W = 800;
export const WATCH_CANVAS_H = 1040;

const drawPartImage = (ctx, part, baseFitWidth) => {
  if (!part || !part.img) return;

  const imgW = part.img.naturalWidth || part.img.width || baseFitWidth;
  const imgH = part.img.naturalHeight || part.img.height || baseFitWidth;
  const baseScale = baseFitWidth / imgW;
  const userScale = part.scale !== undefined ? part.scale : 1;
  const dw = imgW * baseScale * userScale;
  const dh = imgH * baseScale * userScale;
  const x = part.x !== undefined ? part.x : WATCH_CANVAS_W / 2;
  const y = part.y !== undefined ? part.y : WATCH_CANVAS_H / 2;
  const rotation = ((part.rotation || 0) * Math.PI) / 180;
  const opacity = part.opacity !== undefined ? Math.max(0, Math.min(1, part.opacity)) : 1;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(part.img, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
};

const drawBackdrop = (ctx, width, height, backdrop, backdropColor) => {
  if (!backdrop || backdrop === 'transparent') {
    return;
  }

  if (backdrop === 'white') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (backdrop === 'dark') {
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy);
    const grad = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  if (backdrop === 'wood') {
    // Warm mahogany gradient matching `.wood-grain` in index.css.
    ctx.fillStyle = '#3b2314';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    const stripeStep = Math.max(2, Math.round(height / 260));
    for (let y = 0; y < height; y += stripeStep * 2) {
      ctx.fillRect(0, y, width, Math.max(1, Math.round(stripeStep * 0.45)));
    }

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.hypot(cx, cy);
    const vignette = ctx.createRadialGradient(cx, cy, maxR * 0.1, cx, cy, maxR);
    vignette.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  if (backdrop === 'custom') {
    ctx.fillStyle = backdropColor || '#f8fafc';
    ctx.fillRect(0, 0, width, height);
  }
};

const drawVectorHands = (ctx, dialPart, handsPart) => {
  const cx = dialPart.x;
  const cy = dialPart.y;
  const r = dialPart.r;
  const sizeRatio = r / 150;
  const finish =
    WATCH_HAND_FINISHES.find((h) => h.id === handsPart.finishId) || WATCH_HAND_FINISHES[0];

  let hourAngle;
  let minuteAngle;
  let secondAngle;

  if (handsPart.liveClock) {
    const now = new Date();
    const secs = now.getSeconds() + now.getMilliseconds() / 1000;
    const mins = now.getMinutes() + secs / 60;
    const hrs = (now.getHours() % 12) + mins / 60;
    hourAngle = (hrs / 12) * Math.PI * 2;
    minuteAngle = (mins / 60) * Math.PI * 2;
    secondAngle = (secs / 60) * Math.PI * 2;
  } else {
    const timeMinutes = typeof handsPart.timeMinutes === 'number' ? handsPart.timeMinutes : 610;
    hourAngle = ((timeMinutes % 720) / 720) * Math.PI * 2;
    minuteAngle = ((timeMinutes % 60) / 60) * Math.PI * 2;
    secondAngle = typeof handsPart.secondAngle === 'number' ? handsPart.secondAngle : Math.PI * 0.85;
  }

  const opacity = handsPart.opacity !== undefined ? Math.max(0, Math.min(1, handsPart.opacity)) : 1;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 4 * sizeRatio;
  ctx.shadowOffsetX = 1.5 * sizeRatio;
  ctx.shadowOffsetY = 2 * sizeRatio;

  // Hour hand
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(hourAngle);
  ctx.fillStyle = finish.fill;
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = Math.max(1, 1.5 * sizeRatio);
  const hLen = r * 0.5;
  const hWid = 10 * sizeRatio;
  ctx.beginPath();
  ctx.moveTo(-hWid / 2, 0);
  ctx.lineTo(0, -hLen);
  ctx.lineTo(hWid / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Minute hand
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(minuteAngle);
  ctx.fillStyle = finish.fill;
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = Math.max(1, 1.5 * sizeRatio);
  const mLen = r * 0.8;
  const mWid = 6 * sizeRatio;
  ctx.beginPath();
  ctx.moveTo(-mWid / 2, 0);
  ctx.lineTo(0, -mLen);
  ctx.lineTo(mWid / 2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Second hand & center pinion cap
  const secondColor = handsPart.secondHandColor !== undefined ? handsPart.secondHandColor : '#D32F2F';
  if (secondColor !== 'none') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(secondAngle);
    ctx.strokeStyle = secondColor;
    ctx.lineWidth = Math.max(1, 1.5 * sizeRatio);
    ctx.beginPath();
    ctx.moveTo(0, 15 * sizeRatio);
    ctx.lineTo(0, -r * 0.9);
    ctx.stroke();

    ctx.fillStyle = secondColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, 3.5 * sizeRatio), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = finish.fill;
    ctx.strokeStyle = finish.stroke;
    ctx.lineWidth = Math.max(0.8, 1 * sizeRatio);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2, 3.5 * sizeRatio), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
};

const drawCrystalSheen = (ctx, dialPart) => {
  const { x, y, r } = dialPart;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.46, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.06)');

  ctx.fillStyle = grad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
};

const resolveSelectedTarget = (watchAssembly, dialPart) => {
  const key = watchAssembly.selectedPart;
  if (!key) return null;

  if (key === 'dial') {
    if (!dialPart?.visible || dialPart.locked) return null;
    return { x: dialPart.x, y: dialPart.y, radius: dialPart.r };
  }

  if (key === 'hands') {
    const part = watchAssembly.handsPart;
    if (!part?.visible || part.locked) return null;
    const isCustom = part.mode === 'custom' && part.img;
    return {
      x: isCustom && part.x !== undefined ? part.x : dialPart.x,
      y: isCustom && part.y !== undefined ? part.y : dialPart.y,
      radius: dialPart.r * 0.92
    };
  }

  const partMap = {
    case: { part: watchAssembly.casePart, fitWidth: watchAssembly.caseLayerOrder === 'behind' ? 800 : 680 },
    band: { part: watchAssembly.bandPart, fitWidth: 600 },
    topBand: { part: watchAssembly.topBandPart, fitWidth: 420 },
    bottomBand: { part: watchAssembly.bottomBandPart, fitWidth: 420 }
  };

  const entry = partMap[key];
  if (!entry || !entry.part?.visible || !entry.part?.img || entry.part.locked) {
    return null;
  }

  const { part, fitWidth } = entry;
  const imgW = part.img.naturalWidth || part.img.width || fitWidth;
  const imgH = part.img.naturalHeight || part.img.height || fitWidth;
  const userScale = part.scale !== undefined ? part.scale : 1;
  const dw = fitWidth * userScale;
  const dh = imgH * (fitWidth / imgW) * userScale;

  return {
    x: part.x !== undefined ? part.x : WATCH_CANVAS_W / 2,
    y: part.y !== undefined ? part.y : WATCH_CANVAS_H / 2,
    radius: Math.max(40, Math.min(dw, dh) * 0.45)
  };
};

const drawEditorOverlays = (ctx, watchAssembly, dialPart, snappedX, snappedY, isDragging) => {
  if (snappedX || snappedY) {
    ctx.save();
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    if (snappedX) {
      ctx.moveTo(WATCH_CANVAS_W / 2, 0);
      ctx.lineTo(WATCH_CANVAS_W / 2, WATCH_CANVAS_H);
    }
    if (snappedY) {
      ctx.moveTo(0, WATCH_CANVAS_H / 2);
      ctx.lineTo(WATCH_CANVAS_W, WATCH_CANVAS_H / 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  const target = resolveSelectedTarget(watchAssembly, dialPart);
  if (!target) return;

  ctx.save();
  ctx.strokeStyle = isDragging ? 'rgba(234, 88, 12, 0.85)' : 'rgba(234, 88, 12, 0.28)';
  ctx.lineWidth = isDragging ? 2.5 : 1.5;
  ctx.setLineDash([6, 5]);

  ctx.beginPath();
  ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
  ctx.stroke();

  const crossSize = isDragging ? 18 : 10;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(target.x - crossSize, target.y);
  ctx.lineTo(target.x + crossSize, target.y);
  ctx.moveTo(target.x, target.y - crossSize);
  ctx.lineTo(target.x, target.y + crossSize);
  ctx.stroke();
  ctx.restore();
};

/**
 * Renders the full layered watch assembly from logical 800x1040 space onto `ctx`,
 * aspect-fitted and centered into (width, height).
 */
export const drawWatchAssembly = (
  ctx,
  width,
  height,
  {
    watchAssembly = {},
    layers = [],
    dialSettings = {},
    customMarkerImg = null,
    loadedAssetImages = {},
    isExport = false,
    snappedX = false,
    snappedY = false,
    isDragging = false
  } = {}
) => {
  ctx.clearRect(0, 0, width, height);

  drawBackdrop(ctx, width, height, watchAssembly.backdrop || 'transparent', watchAssembly.backdropColor);

  const fitScale = Math.min(width / WATCH_CANVAS_W, height / WATCH_CANVAS_H);
  const dialPart = watchAssembly.dialPart || { x: WATCH_CANVAS_W / 2, y: WATCH_CANVAS_H / 2, r: 220, visible: true };
  const casePart = watchAssembly.casePart;
  const bandMode = watchAssembly.bandMode || 'single';
  const caseLayerOrder = watchAssembly.caseLayerOrder || 'front';
  const handsPart = watchAssembly.handsPart;

  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(fitScale, fitScale);
  ctx.translate(-WATCH_CANVAS_W / 2, -WATCH_CANVAS_H / 2);

  // 1. Bands
  if (bandMode === 'single') {
    if (watchAssembly.bandPart?.visible && watchAssembly.bandPart?.img) {
      drawPartImage(ctx, watchAssembly.bandPart, 600);
    }
  } else if (bandMode === 'split') {
    if (watchAssembly.topBandPart?.visible && watchAssembly.topBandPart?.img) {
      drawPartImage(ctx, watchAssembly.topBandPart, 420);
    }
    if (watchAssembly.bottomBandPart?.visible && watchAssembly.bottomBandPart?.img) {
      drawPartImage(ctx, watchAssembly.bottomBandPart, 420);
    }
  }

  // 2. Case behind dial
  if (caseLayerOrder === 'behind' && casePart?.visible && casePart?.img) {
    drawPartImage(ctx, casePart, 800);
  }

  // 3. Dial
  if (dialPart?.visible) {
    drawDialToContext(ctx, dialPart.x, dialPart.y, dialPart.r, dialPart.r / 220, {
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages
    });
  }

  // 4. Hands
  if (handsPart?.visible) {
    if (handsPart.mode === 'custom' && handsPart.img) {
      const customHandsPart = {
        ...handsPart,
        x: handsPart.x !== undefined ? handsPart.x : dialPart.x,
        y: handsPart.y !== undefined ? handsPart.y : dialPart.y
      };
      drawPartImage(ctx, customHandsPart, dialPart.r * 2);
    } else {
      drawVectorHands(ctx, dialPart, handsPart);
    }
  }

  // 5. Case front bezel
  if (caseLayerOrder === 'front' && casePart?.visible && casePart?.img) {
    drawPartImage(ctx, casePart, 680);
  }

  // 6. Crystal sheen reflection clipped to dial circle
  if (watchAssembly.showCrystalSheen && dialPart?.r > 0) {
    drawCrystalSheen(ctx, dialPart);
  }

  // 7. Editor-only snapping & selection overlays
  if (!isExport) {
    drawEditorOverlays(ctx, watchAssembly, dialPart, snappedX, snappedY, isDragging);
  }

  ctx.restore();
};

/**
 * Renders the watch assembly to an offscreen high-resolution canvas and triggers download.
 */
export const exportWatchPreview = (
  renderState,
  { format = 'png', resolutionScale = 2, aspect = 'portrait', filename } = {}
) => {
  const isJpg = format === 'jpg' || format === 'jpeg';
  const scale = Math.max(0.5, Number(resolutionScale) || 2);
  const width = Math.round((aspect === 'square' ? 900 : WATCH_CANVAS_W) * scale);
  const height = Math.round((aspect === 'square' ? 900 : WATCH_CANVAS_H) * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const sourceWa = renderState?.watchAssembly || {};
  const exportWatchAssembly =
    isJpg && (!sourceWa.backdrop || sourceWa.backdrop === 'transparent')
      ? { ...sourceWa, backdrop: 'white' }
      : sourceWa;

  drawWatchAssembly(ctx, width, height, {
    ...renderState,
    watchAssembly: exportWatchAssembly,
    isExport: true,
    snappedX: false,
    snappedY: false,
    isDragging: false
  });

  const mime = isJpg ? 'image/jpeg' : 'image/png';
  const dataUrl = isJpg ? canvas.toDataURL(mime, 0.95) : canvas.toDataURL(mime);
  const downloadName = filename || (isJpg ? 'watch_design_preview.jpg' : 'watch_design_preview.png');

  const link = document.createElement('a');
  link.download = downloadName;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return { dataUrl, width, height, filename: downloadName };
};
