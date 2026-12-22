import {
  WATCH_CHART_SEED_VERSION,
  DEFAULT_LANES,
  DEFAULT_WATCHES,
} from '../data/watchClassSeedData.js';
import {
  CALIBRATED_SLOPE,
  CALIBRATED_INTERCEPT,
  RUBRIC_COMPONENTS,
  CLASS_META,
  LANE_TO_CLASS_ID,
  clampNum,
  laneIdToClassId,
  classIdToLaneId,
  getStructuralClassName,
  normalizeRubric,
  computeRubricExecutionScore,
  computeTypicalPrice,
  formatPriceCompact,
  formatPriceApprox,
  computeOlsRegression,
  getCurveParams,
  getValueTier,
  evaluateWatchValue,
  enrichWatchesWithEngine,
  suggestClassId,
  getClassAverageRubric,
  findNearestClassPeers,
  buildExternalAIPrompt,
  parseExternalAIJson,
  parseCsvFileToWatches,
  exportWatchesToCsv,
  buildDerivedTags,
  USER_WATCHES_STORAGE_KEY,
  loadUserSpecificWatches,
  saveUserSpecificWatches,
} from './watchEngine.js';

export {
  WATCH_CHART_SEED_VERSION,
  DEFAULT_LANES,
  DEFAULT_WATCHES,
  CALIBRATED_SLOPE,
  CALIBRATED_INTERCEPT,
  RUBRIC_COMPONENTS,
  CLASS_META,
  LANE_TO_CLASS_ID,
  clampNum,
  laneIdToClassId,
  classIdToLaneId,
  getStructuralClassName,
  normalizeRubric,
  computeRubricExecutionScore,
  computeTypicalPrice,
  formatPriceCompact,
  formatPriceApprox,
  computeOlsRegression,
  getCurveParams,
  getValueTier,
  evaluateWatchValue,
  enrichWatchesWithEngine,
  suggestClassId,
  getClassAverageRubric,
  findNearestClassPeers,
  buildExternalAIPrompt,
  parseExternalAIJson,
  parseCsvFileToWatches,
  exportWatchesToCsv,
  buildDerivedTags,
  USER_WATCHES_STORAGE_KEY,
  loadUserSpecificWatches,
  saveUserSpecificWatches,
};

export const CHART_STORAGE_KEY = 'rb_atelier_watch_class_chart_v1';

export const EXECUTION_ZONES = [
  { id: 'basic', label: 'Basic', min: 0, max: 20 },
  { id: 'industrial', label: 'Industrial', min: 20, max: 40 },
  { id: 'refined', label: 'Refined', min: 40, max: 65 },
  { id: 'luxury', label: 'Luxury', min: 65, max: 85 },
  { id: 'peak', label: 'Peak', min: 85, max: 100 },
];

export const SUGGESTED_TAGS = [
  'major',
  'chinese',
  'independent',
  'microbrand',
  'quartz',
  'automatic',
  'manual',
  'solar',
  'haq',
  'outlier',
];

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function clampScore(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function clampClassScore(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1.0;
  const clamped = Math.max(1.0, Math.min(10.0, num));
  return Math.round(clamped * 10) / 10;
}

export function sanitizePrice(val, fallback = 250) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return Math.max(10, Math.round(fallback));
  return Math.max(10, Math.round(num));
}

export function computeValueIndex(classScore, typicalPrice) {
  const cs = clampClassScore(classScore);
  const price = Math.max(Number(typicalPrice) || 10, 10);
  const raw = 10 * ((cs / 10) / (Math.log10(price) / 4.5));
  const rounded = Math.round(raw * 10) / 10;
  return Math.max(1.0, Math.min(10.0, rounded));
}

export function getValueLabel(valueIndex) {
  const v = Number(valueIndex);
  if (v >= 8.0) return 'High Value';
  if (v >= 6.5) return 'Balanced';
  return 'Heritage / Art Premium';
}

export function getExpectedClassForPrice(price) {
  const p = Math.max(Number(price) || 20, 10);
  const minLog = Math.log10(20);
  const maxLog = Math.log10(500000);
  const t = Math.max(0, Math.min(1, (Math.log10(p) - minLog) / (maxLog - minLog)));
  return Math.round((1.4 + 8.3 * Math.pow(t, 0.72)) * 10) / 10;
}

export function formatUsd(price) {
  const p = Math.max(10, Math.round(Number(price) || 10));
  return `~$${p.toLocaleString('en-US')}`;
}

export function getZoneForScore(score) {
  const s = clampScore(score);
  if (s >= 100) return EXECUTION_ZONES[EXECUTION_ZONES.length - 1];
  return (
    EXECUTION_ZONES.find((z) => s >= z.min && s < z.max) ||
    EXECUTION_ZONES[EXECUTION_ZONES.length - 1]
  );
}

export function classifyWatchPosition(score, lane) {
  if (!lane) return 'out-of-range';
  const s = clampScore(score);
  if (s >= lane.min && s <= lane.max) return 'normal';
  if (lane.outlierMax != null && lane.outlierMax > lane.max && s > lane.max && s <= lane.outlierMax) {
    return 'outlier';
  }
  return 'out-of-range';
}

export function getDefaultChartState() {
  return {
    seedVersion: WATCH_CHART_SEED_VERSION,
    lanes: deepClone(DEFAULT_LANES),
    watches: deepClone(DEFAULT_WATCHES),
  };
}

function sanitizeLane(raw, fallback, index) {
  if (!raw || typeof raw !== 'object') return deepClone(fallback);
  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim()
      : fallback?.id || `lane-${index + 1}`;
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : fallback?.name || `Class ${index + 1}`;
  const subtitle =
    typeof raw.subtitle === 'string' ? raw.subtitle.trim() : fallback?.subtitle || '';
  const minVal = clampScore(raw.min ?? fallback?.min ?? 0);
  const rawMax = clampScore(raw.max ?? fallback?.max ?? 100);
  const min = Math.min(minVal, rawMax);
  const max = Math.max(minVal, rawMax);

  let outlierMax = null;
  if (raw.outlierMax !== null && raw.outlierMax !== undefined && raw.outlierMax !== '') {
    const candidate = clampScore(raw.outlierMax);
    if (candidate > max) outlierMax = candidate;
  }

  const outlierLabel =
    typeof raw.outlierLabel === 'string'
      ? raw.outlierLabel.trim()
      : fallback?.outlierLabel || '';
  const color =
    typeof raw.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.color.trim())
      ? raw.color.trim()
      : fallback?.color || '#C89B3C';

  const classId =
    Number.isFinite(Number(raw.classId)) && Number(raw.classId) >= 1 && Number(raw.classId) <= 7
      ? Math.round(Number(raw.classId))
      : fallback?.classId || laneIdToClassId(id) || index + 1;

  return { id, classId, name, subtitle, min, max, outlierMax, outlierLabel, color };
}

function sanitizeTags(rawTags) {
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string'
    ? rawTags.split(',')
    : [];
  const seen = new Set();
  const out = [];
  for (const t of list) {
    if (typeof t !== 'string') continue;
    const clean = t.trim().toLowerCase();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

export function sanitizeChartState(raw) {
  const defaults = getDefaultChartState();
  if (!raw || typeof raw !== 'object') return defaults;

  const rawLanes = Array.isArray(raw.lanes) && raw.lanes.length > 0 ? raw.lanes : defaults.lanes;
  const lanes = rawLanes.map((l, idx) => {
    const fallback = defaults.lanes.find((d) => d.id === l?.id) || defaults.lanes[idx] || defaults.lanes[0];
    return sanitizeLane(l, fallback, idx);
  });

  const laneIds = new Set(lanes.map((l) => l.id));
  const fallbackLaneId = lanes[0].id;

  const rawWatches = Array.isArray(raw.watches) ? raw.watches : defaults.watches;
  const watches = [];
  const seenWatchIds = new Set();

  for (let i = 0; i < rawWatches.length; i++) {
    const w = rawWatches[i];
    if (!w || typeof w !== 'object') continue;
    const brandLine = String(w.brandLine || w.name || '').trim();
    if (!brandLine) continue;
    let id = typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `watch-${Date.now()}-${i}`;
    while (seenWatchIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenWatchIds.add(id);

    const rawClassId = Number(w.classId);
    const classId =
      Number.isFinite(rawClassId) && rawClassId >= 1 && rawClassId <= 7
        ? Math.round(rawClassId)
        : laneIdToClassId(w.laneId);
    const laneId = laneIds.has(w.laneId)
      ? w.laneId
      : laneIds.has(classIdToLaneId(classId))
      ? classIdToLaneId(classId)
      : fallbackLaneId;
    const structuralClass =
      typeof w.structuralClass === 'string' && w.structuralClass.trim()
        ? w.structuralClass.trim()
        : getStructuralClassName(classId);

    const rubricScores = normalizeRubric(w.rubricScores);
    const rawExec = w.executionScore ?? w.score;
    const executionScore =
      rawExec !== undefined && rawExec !== null && rawExec !== ''
        ? clampScore(rawExec)
        : rubricScores
        ? computeRubricExecutionScore(rubricScores)
        : 50;
    const classScore = clampClassScore(w.classScore ?? executionScore / 10);
    const seedMatch = defaults.watches.find((d) => d.id === id);

    const priceLow =
      Number.isFinite(Number(w.priceLow)) && Number(w.priceLow) > 0
        ? Math.round(Number(w.priceLow))
        : Number.isFinite(Number(w.typicalPrice)) && Number(w.typicalPrice) > 0
        ? Math.round(Number(w.typicalPrice))
        : seedMatch?.priceLow || 100;
    const priceHigh =
      Number.isFinite(Number(w.priceHigh)) && Number(w.priceHigh) >= priceLow
        ? Math.round(Number(w.priceHigh))
        : Math.max(priceLow, seedMatch?.priceHigh || priceLow);
    const typicalPrice =
      Number.isFinite(Number(w.typicalPrice)) && Number(w.typicalPrice) > 0 && w.priceLow == null
        ? Math.round(Number(w.typicalPrice))
        : computeTypicalPrice(priceLow, priceHigh);
    const outlier = Boolean(w.outlier ?? w.isOutlier);
    const entryType = w.entryType === 'specific_watch' ? 'specific_watch' : 'brand_line';
    const comments = String(w.comments ?? w.note ?? '').trim();
    const tags = sanitizeTags(w.tags);
    const brandOrigin = String(w.brandOrigin ?? w.origin ?? '').trim();
    const priceDisplay =
      typeof w.priceDisplay === 'string' && w.priceDisplay.trim()
        ? w.priceDisplay.trim()
        : priceLow === priceHigh
        ? `~$${priceLow.toLocaleString('en-US')}`
        : `$${priceLow.toLocaleString('en-US')}–$${priceHigh.toLocaleString('en-US')}`;

    const item = {
      id,
      entryType,
      classId,
      laneId,
      structuralClass,
      outlier,
      isOutlier: outlier,
      brandLine,
      name: brandLine,
      brandOrigin,
      origin: brandOrigin,
      group: typeof w.group === 'string' && w.group.trim() ? w.group.trim() : 'Major',
      executionScore,
      score: executionScore,
      classScore,
      priceLow,
      priceHigh,
      typicalPrice,
      priceDisplay,
      comments,
      note: comments,
      tags,
      rubricScores,
    };
    if (Number.isFinite(Number(w.classRank))) item.classRank = Number(w.classRank);
    if (typeof w.qualitativeTier === 'string' && w.qualitativeTier.trim()) item.qualitativeTier = w.qualitativeTier.trim();
    if (typeof w.caseBuild === 'string' && w.caseBuild.trim()) item.caseBuild = w.caseBuild.trim();
    if (typeof w.movementType === 'string' && w.movementType.trim()) item.movementType = w.movementType.trim();
    if (typeof w.movementOrigin === 'string' && w.movementOrigin.trim()) item.movementOrigin = w.movementOrigin.trim();
    if (typeof w.movementsUsed === 'string' && w.movementsUsed.trim()) item.movementsUsed = w.movementsUsed.trim();
    if (typeof w.crystal === 'string' && w.crystal.trim()) item.crystal = w.crystal.trim();
    watches.push(item);
  }

  return {
    seedVersion: Number(raw.seedVersion) || WATCH_CHART_SEED_VERSION,
    lanes,
    watches,
  };
}

export function loadChartState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return getDefaultChartState();
    }
    const raw = window.localStorage.getItem(CHART_STORAGE_KEY);
    if (!raw) return getDefaultChartState();
    const parsed = JSON.parse(raw);
    return sanitizeChartState(parsed);
  } catch {
    return getDefaultChartState();
  }
}

export function saveChartState(state) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload = {
      version: 1,
      lanes: state.lanes,
      watches: state.watches,
    };
    window.localStorage.setItem(CHART_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export function exportChartJson(state) {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    lanes: state.lanes,
    watches: state.watches,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'watch-class-execution-chart.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseImportedChartJson(file) {
  let text;
  try {
    text = await file.text();
  } catch {
    throw new Error('Could not read the selected JSON file.');
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid chart export.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid chart JSON structure.');
  }
  if (!Array.isArray(parsed.lanes) && !Array.isArray(parsed.watches)) {
    throw new Error('JSON must contain "lanes" and/or "watches" arrays.');
  }
  return sanitizeChartState(parsed);
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function computeLanePinOffsets(laneWatches) {
  const sorted = [...laneWatches].sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  const offsets = new Map();
  const slotCycle = [-1, 0, 1];
  let lastScore = -999;
  let cycleIdx = 1;

  for (const w of sorted) {
    let slot = 0;
    if (w.score - lastScore < 4) {
      cycleIdx = (cycleIdx + 1) % slotCycle.length;
      slot = slotCycle[cycleIdx];
    } else if (w.score - lastScore < 8) {
      cycleIdx = cycleIdx === 0 ? 2 : 0;
      slot = slotCycle[cycleIdx];
    } else {
      cycleIdx = 1;
      slot = 0;
    }
    offsets.set(w.id, slot);
    lastScore = w.score;
  }
  return offsets;
}

export function exportWatchChartPng({
  lanes,
  watches,
  title = 'Watch Class & Execution Range Chart',
}) {
  const W = 1600;
  const H = 920;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Palette matching BeSimcha Atelier
  const BG = '#161210';
  const PANEL = '#211C1A';
  const PARCHMENT = '#F0EAE1';
  const SAND = '#B5ABA0';
  const BRASS = '#C89B3C';
  const BORDER = '#372F22';
  const AMBER = '#F59E0B';
  const ROSE = '#FB7185';

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  const padX = 40;
  const padTop = 32;
  const padBottom = 28;
  drawRoundedRect(ctx, padX, padTop, W - padX * 2, H - padTop - padBottom, 8);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Header
  ctx.fillStyle = SAND;
  ctx.font = '500 11px "Red Hat Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('BESIMCHA ATELIER · HOROLOGICAL TAXONOMY', padX + 28, padTop + 22);

  ctx.fillStyle = PARCHMENT;
  ctx.font = '500 32px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(title, padX + 28, padTop + 40);

  // Legend (top right)
  const legendItems = [
    { label: 'In Normal Range', color: BRASS, dashed: false },
    { label: 'Outlier Tail (HAQ)', color: AMBER, dashed: true },
    { label: 'Outside Range', color: ROSE, dashed: false },
  ];
  let lx = W - padX - 28;
  ctx.textAlign = 'right';
  ctx.font = '400 12px "Lato", sans-serif';
  ctx.textBaseline = 'middle';
  for (let i = legendItems.length - 1; i >= 0; i--) {
    const item = legendItems[i];
    const textW = ctx.measureText(item.label).width;
    ctx.fillStyle = SAND;
    ctx.fillText(item.label, lx, padTop + 56);
    lx -= textW + 8;

    ctx.beginPath();
    ctx.arc(lx - 5, padTop + 56, 5, 0, Math.PI * 2);
    ctx.fillStyle = item.dashed ? BG : item.color;
    ctx.fill();
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.8;
    if (item.dashed) ctx.setLineDash([2, 2]);
    ctx.stroke();
    ctx.setLineDash([]);
    lx -= 28;
  }

  // Plot geometry
  const chartLeft = padX + 28;
  const chartRight = W - padX - 28;
  const gutterW = 260;
  const plotLeft = chartLeft + gutterW;
  const plotRight = chartRight;
  const plotW = plotRight - plotLeft;
  const axisTopY = padTop + 98;
  const plotTopY = axisTopY + 38;
  const plotBottomY = H - padBottom - 78;
  const plotH = plotBottomY - plotTopY;

  const xForScore = (s) => plotLeft + (clampScore(s) / 100) * plotW;

  // Header divider
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(chartLeft, axisTopY);
  ctx.lineTo(chartRight, axisTopY);
  ctx.stroke();

  // Left header label
  ctx.fillStyle = SAND;
  ctx.font = '500 11px "Red Hat Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STRUCTURAL CLASS', chartLeft + 8, axisTopY + 19);

  // Zone bands & top labels
  EXECUTION_ZONES.forEach((zone, idx) => {
    const x1 = xForScore(zone.min);
    const x2 = xForScore(zone.max);
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(22,18,16,0.38)' : 'rgba(22,18,16,0.16)';
    ctx.fillRect(x1, plotTopY, x2 - x1, plotH);

    // Boundary line
    ctx.strokeStyle = 'rgba(103,93,77,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, axisTopY);
    ctx.lineTo(x1, plotBottomY);
    ctx.stroke();

    // Label
    ctx.fillStyle = PARCHMENT;
    ctx.font = '500 12px "Lato", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(zone.label, (x1 + x2) / 2, axisTopY + 14);
    ctx.fillStyle = 'rgba(181,171,160,0.75)';
    ctx.font = '400 10px "Red Hat Mono", monospace';
    ctx.fillText(`${zone.min}–${zone.max}`, (x1 + x2) / 2, axisTopY + 28);
  });

  // Right border of plot
  ctx.strokeStyle = 'rgba(103,93,77,0.35)';
  ctx.beginPath();
  ctx.moveTo(plotRight, axisTopY);
  ctx.lineTo(plotRight, plotBottomY);
  ctx.stroke();

  // Subtle 10-point gridlines
  ctx.strokeStyle = 'rgba(55,47,34,0.45)';
  ctx.setLineDash([3, 5]);
  for (let t = 10; t < 100; t += 10) {
    if (EXECUTION_ZONES.some((z) => z.min === t)) continue;
    const tx = xForScore(t);
    ctx.beginPath();
    ctx.moveTo(tx, plotTopY);
    ctx.lineTo(tx, plotBottomY);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Render lanes top-to-bottom
  const displayLanes = [...lanes].reverse();
  const rowH = plotH / Math.max(1, displayLanes.length);

  displayLanes.forEach((lane, rowIdx) => {
    const rowY = plotTopY + rowIdx * rowH;
    const centerY = rowY + rowH / 2;

    // Row divider
    ctx.strokeStyle = 'rgba(55,47,34,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartLeft, rowY);
    ctx.lineTo(chartRight, rowY);
    ctx.stroke();

    // Left lane label
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PARCHMENT;
    ctx.font = '600 14px "Lato", sans-serif';
    ctx.fillText(lane.name, chartLeft + 8, centerY - 9);

    ctx.fillStyle = SAND;
    ctx.font = '400 11px "Red Hat Mono", monospace';
    const rangeMeta =
      lane.outlierMax != null && lane.outlierMax > lane.max
        ? `${lane.min}–${lane.max}  (+outlier → ${lane.outlierMax})`
        : `${lane.min}–${lane.max}`;
    const subText = lane.subtitle ? `${lane.subtitle} · ${rangeMeta}` : rangeMeta;
    ctx.fillText(subText, chartLeft + 8, centerY + 10);

    // Bar geometry
    const barH = Math.min(34, rowH * 0.44);
    const barY = centerY - barH / 2;
    const bx1 = xForScore(lane.min);
    const bx2 = xForScore(lane.max);
    const bw = Math.max(6, bx2 - bx1);

    // Dashed outlier tail
    if (lane.outlierMax != null && lane.outlierMax > lane.max) {
      const ox1 = bx2;
      const ox2 = xForScore(lane.outlierMax);
      const ow = Math.max(4, ox2 - ox1);
      ctx.save();
      drawRoundedRect(ctx, ox1 - 2, barY, ow + 2, barH, 4);
      ctx.fillStyle = 'rgba(245,158,11,0.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245,158,11,0.75)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (ow > 90) {
        ctx.fillStyle = 'rgba(245,158,11,0.9)';
        ctx.font = '400 10px "Red Hat Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tailText = (lane.outlierLabel || 'Outlier tail').split('(')[0].trim();
        ctx.fillText(tailText, ox1 + ow / 2, centerY);
      }
      ctx.restore();
    }

    // Solid range bar
    drawRoundedRect(ctx, bx1, barY, bw, barH, 4);
    ctx.fillStyle = `${lane.color}38`;
    ctx.fill();
    ctx.strokeStyle = lane.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Min/max edge labels
    ctx.fillStyle = 'rgba(240,234,225,0.68)';
    ctx.font = '400 10px "Red Hat Mono", monospace';
    ctx.textBaseline = 'middle';
    if (bx1 - plotLeft > 22) {
      ctx.textAlign = 'right';
      ctx.fillText(String(lane.min), bx1 - 6, centerY);
    }
    if (!lane.outlierMax && plotRight - bx2 > 24) {
      ctx.textAlign = 'left';
      ctx.fillText(String(lane.max), bx2 + 6, centerY);
    }

    // Watches in this lane
    const laneWatches = watches.filter((w) => w.laneId === lane.id);
    const offsets = computeLanePinOffsets(laneWatches);
    const isDenseLane = laneWatches.length > 6;
    const topWatchId = [...laneWatches].sort((a, b) => b.score - a.score)[0]?.id;

    laneWatches.forEach((w) => {
      const slot = offsets.get(w.id) || 0;
      const isOutlier = Boolean(w.outlier ?? w.isOutlier);
      const isSpecific = w.entryType === 'specific_watch';
      const status = classifyWatchPosition(w.score, lane);
      const px = xForScore(w.score);
      const py = centerY + slot * (isDenseLane ? 9 : 14);
      const dotColor = isOutlier || status === 'outlier' ? AMBER : isSpecific ? '#34D399' : status === 'out-of-range' ? ROSE : BRASS;
      const radius = isDenseLane ? 4.2 : 6;

      // Pin marker (diamond for outlier, square for specific_watch, circle for brand_line)
      ctx.beginPath();
      if (isOutlier) {
        const d = radius + 1.4;
        ctx.moveTo(px, py - d);
        ctx.lineTo(px + d, py);
        ctx.lineTo(px, py + d);
        ctx.lineTo(px - d, py);
        ctx.closePath();
      } else if (isSpecific) {
        ctx.rect(px - radius, py - radius, radius * 2, radius * 2);
      } else {
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
      ctx.fillStyle = dotColor;
      ctx.fill();
      ctx.lineWidth = isDenseLane ? 1.2 : 2;
      ctx.strokeStyle = BG;
      ctx.stroke();

      // In dense lanes (>6), label only top-ranked, outliers, and specific watches
      const shouldLabel = !isDenseLane || w.id === topWatchId || isOutlier || isSpecific;
      if (!shouldLabel) return;

      // Pill label above/below
      const label = `${w.name} · ${w.score}`;
      ctx.font = '600 10.5px "Lato", sans-serif';
      const tw = ctx.measureText(label).width;
      const pillW = tw + 12;
      const pillH = 18;
      const placeAbove = slot <= 0;
      const pillY = placeAbove ? py - (radius + 4) - pillH : py + (radius + 4);
      let pillX = px - pillW / 2;
      pillX = Math.max(plotLeft + 4, Math.min(plotRight - pillW - 4, pillX));

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 3);
      ctx.fillStyle = 'rgba(22,18,16,0.92)';
      ctx.fill();
      ctx.strokeStyle = status === 'normal' ? 'rgba(200,155,60,0.75)' : dotColor;
      ctx.lineWidth = 1;
      if (status === 'outlier') ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = PARCHMENT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    });
  });

  // Bottom plot border
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(chartLeft, plotBottomY);
  ctx.lineTo(chartRight, plotBottomY);
  ctx.stroke();

  // Bottom X-axis ticks
  ctx.fillStyle = SAND;
  ctx.font = '500 11px "Red Hat Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXECUTION (0–100)', chartLeft + 8, plotBottomY + 20);

  ctx.textAlign = 'center';
  for (let t = 0; t <= 100; t += 10) {
    const tx = xForScore(t);
    ctx.strokeStyle = 'rgba(181,171,160,0.5)';
    ctx.beginPath();
    ctx.moveTo(tx, plotBottomY);
    ctx.lineTo(tx, plotBottomY + 6);
    ctx.stroke();
    ctx.fillStyle = SAND;
    ctx.fillText(String(t), tx, plotBottomY + 20);
  }

  // Axis caption
  ctx.fillStyle = 'rgba(181,171,160,0.75)';
  ctx.font = '400 11px "Lato", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'Overall Execution & Refinement — Tactile finishing, materials, crystal, bracelet/clasp + movement engineering & regulation',
    (plotLeft + plotRight) / 2,
    plotBottomY + 46
  );

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'watch-class-execution-chart.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
