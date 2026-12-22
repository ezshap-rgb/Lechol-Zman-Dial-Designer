export const CHART_STORAGE_KEY = 'rb_atelier_watch_class_chart_v1';

export const EXECUTION_ZONES = [
  { id: 'basic', label: 'Basic', min: 0, max: 20 },
  { id: 'industrial', label: 'Industrial', min: 20, max: 40 },
  { id: 'refined', label: 'Refined', min: 40, max: 65 },
  { id: 'luxury', label: 'Luxury', min: 65, max: 85 },
  { id: 'peak', label: 'Peak', min: 85, max: 100 },
];

export const SUGGESTED_TAGS = ['diver', 'dress', 'chrono', 'haq', 'gmt', 'field', 'sport'];

// Stored bottom-to-top logically; rendered top-to-bottom on chart so Haute Horology sits at the top.
export const DEFAULT_LANES = [
  {
    id: 'alloy-mall-quartz',
    name: 'Alloy / Mall Quartz',
    subtitle: 'Base metal · quartz',
    min: 2,
    max: 24,
    outlierMax: null,
    outlierLabel: '',
    color: '#7D746B',
  },
  {
    id: 'ss-chinese-quartz',
    name: 'SS – Chinese Quartz',
    subtitle: 'Stainless steel · quartz',
    min: 10,
    max: 35,
    outlierMax: null,
    outlierLabel: '',
    color: '#947E63',
  },
  {
    id: 'ss-japanese-quartz',
    name: 'SS – Japanese Quartz',
    subtitle: 'Stainless steel · quartz',
    min: 18,
    max: 45,
    outlierMax: 75,
    outlierLabel: 'HAQ / Luxury Quartz (e.g., Grand Seiko 9F, Chronomaster)',
    color: '#64859A',
  },
  {
    id: 'ss-chinese-mechanical',
    name: 'SS – Chinese Mechanical',
    subtitle: 'Manual & auto',
    min: 16,
    max: 58,
    outlierMax: null,
    outlierLabel: '',
    color: '#A96B54',
  },
  {
    id: 'ss-japanese-mechanical',
    name: 'SS – Japanese Mechanical',
    subtitle: 'Manual & auto',
    min: 30,
    max: 78,
    outlierMax: null,
    outlierLabel: '',
    color: '#658F73',
  },
  {
    id: 'ss-swiss-mechanical',
    name: 'SS – Swiss Mechanical',
    subtitle: 'Manual & auto',
    min: 48,
    max: 92,
    outlierMax: null,
    outlierLabel: '',
    color: '#B68A3E',
  },
  {
    id: 'haute-horology',
    name: 'Haute Horology',
    subtitle: 'Hand-finished · complex in-house',
    min: 80,
    max: 100,
    outlierMax: null,
    outlierLabel: '',
    color: '#D8AD4F',
  },
];

// Initial seed data only — chart logic never checks brand names.
export const DEFAULT_WATCHES = [
  {
    id: 'seed-1',
    name: 'Tomi',
    laneId: 'alloy-mall-quartz',
    score: 10,
    classScore: 1.0,
    typicalPrice: 20,
    tags: [],
    note: 'Entry alloy / mall quartz anchor',
  },
  {
    id: 'seed-2',
    name: 'Addiesdive (Quartz)',
    laneId: 'ss-japanese-quartz',
    score: 32,
    classScore: 3.2,
    typicalPrice: 55,
    tags: ['diver'],
    note: 'Stainless steel Japanese quartz anchor',
  },
  {
    id: 'seed-3',
    name: 'San Martin',
    laneId: 'ss-japanese-mechanical',
    score: 50,
    classScore: 5.0,
    typicalPrice: 220,
    tags: ['diver'],
    note: 'High-value NH-series mechanical anchor',
  },
  {
    id: 'seed-4',
    name: 'Tudor',
    laneId: 'ss-swiss-mechanical',
    score: 66,
    classScore: 6.6,
    typicalPrice: 4000,
    tags: ['diver'],
    note: 'Industrial luxury Swiss mechanical anchor',
  },
  {
    id: 'seed-5',
    name: 'Rolex',
    laneId: 'ss-swiss-mechanical',
    score: 78,
    classScore: 7.8,
    typicalPrice: 11000,
    tags: ['sport'],
    note: 'Higher execution version of the same Swiss class as Tudor',
  },
  {
    id: 'seed-6',
    name: 'A. Lange & Söhne',
    laneId: 'haute-horology',
    score: 95,
    classScore: 9.5,
    typicalPrice: 48000,
    tags: ['dress'],
    note: 'Hand-finished complications & in-house movements',
  },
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
  const maxLog = Math.log10(50000);
  const t = Math.max(0, Math.min(1, (Math.log10(p) - minLog) / (maxLog - minLog)));
  return Math.round((1.6 + 7.7 * Math.pow(t, 0.78)) * 10) / 10;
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

  return { id, name, subtitle, min, max, outlierMax, outlierLabel, color };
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
    const name = typeof w.name === 'string' ? w.name.trim() : '';
    if (!name) continue;
    let id = typeof w.id === 'string' && w.id.trim() ? w.id.trim() : `watch-${Date.now()}-${i}`;
    while (seenWatchIds.has(id)) {
      id = `${id}-${i}`;
    }
    seenWatchIds.add(id);
    const laneId = laneIds.has(w.laneId) ? w.laneId : fallbackLaneId;
    const score = clampScore(w.score);
    const seedMatch = defaults.watches.find((d) => d.id === id);
    const fallbackClassScore =
      seedMatch?.classScore != null ? seedMatch.classScore : clampClassScore(score / 10);
    const classScore =
      w.classScore !== undefined && w.classScore !== null && w.classScore !== ''
        ? clampClassScore(w.classScore)
        : clampClassScore(fallbackClassScore);
    const fallbackPrice =
      seedMatch?.typicalPrice != null
        ? seedMatch.typicalPrice
        : Math.round(Math.pow(10, 1.2 + (score / 100) * 3.4));
    const typicalPrice = sanitizePrice(w.typicalPrice, fallbackPrice);
    const tags = sanitizeTags(w.tags);
    const note = typeof w.note === 'string' ? w.note.trim() : '';
    watches.push({ id, name, laneId, score, classScore, typicalPrice, tags, note });
  }

  return { lanes, watches };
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
  let lastScore = -999;
  let lastSlot = 0;

  for (const w of sorted) {
    let slot = 0;
    if (w.score - lastScore < 8) {
      slot = lastSlot === 0 ? -1 : lastSlot === -1 ? 1 : -1;
    }
    offsets.set(w.id, slot);
    lastScore = w.score;
    lastSlot = slot;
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

  // Palette matching RB Atelier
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
  ctx.fillText('RB ATELIER · HOROLOGICAL TAXONOMY', padX + 28, padTop + 22);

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

    laneWatches.forEach((w) => {
      const slot = offsets.get(w.id) || 0;
      const status = classifyWatchPosition(w.score, lane);
      const px = xForScore(w.score);
      const py = centerY + slot * 14;
      const dotColor = status === 'outlier' ? AMBER : status === 'out-of-range' ? ROSE : BRASS;

      // Pin dot
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = BG;
      ctx.stroke();

      // Pill label above/below
      const label = `${w.name} · ${w.score}`;
      ctx.font = '600 11px "Lato", sans-serif';
      const tw = ctx.measureText(label).width;
      const pillW = tw + 14;
      const pillH = 20;
      const placeAbove = slot <= 0;
      const pillY = placeAbove ? py - 9 - pillH : py + 9;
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
