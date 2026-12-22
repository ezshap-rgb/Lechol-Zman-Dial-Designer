import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Plus,
  SlidersHorizontal,
  Search,
  X,
  Download,
  Upload,
  RotateCcw,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import {
  EXECUTION_ZONES,
  SUGGESTED_TAGS,
  clampScore,
  clampClassScore,
  sanitizePrice,
  getZoneForScore,
  classifyWatchPosition,
  getDefaultChartState,
  sanitizeChartState,
  loadChartState,
  saveChartState,
  exportChartJson,
  parseImportedChartJson,
  exportWatchChartPng,
  computeLanePinOffsets,
  enrichWatchesWithEngine,
  evaluateWatchValue,
  getCurveParams,
  parseCsvFileToWatches,
  exportWatchesToCsv,
  formatPriceApprox,
  laneIdToClassId,
  getStructuralClassName,
  WATCH_CHART_SEED_VERSION,
} from '../../utils/watchClassChartStore.js';
import { AiResearchHelperModal } from './AiResearchHelperModal.jsx';

const inputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none';
const monoInputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-mono text-mono-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none';
const labelCls = 'block font-mono text-[10px] text-sand tracking-wider uppercase mb-1';
const toolbarBtnCls =
  'px-2.5 py-1 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-parchment font-label text-label-sm transition-colors duration-state-change whitespace-nowrap inline-flex items-center gap-1.5';

const STATUS_META = {
  normal: { label: 'In range', badgeCls: 'text-emerald-300 border-emerald-700/60 bg-emerald-950/50' },
  outlier: { label: 'Outlier tail', badgeCls: 'text-amber-300 border-amber-600/70 bg-amber-950/50' },
  'out-of-range': { label: 'Outside range', badgeCls: 'text-rose-300 border-rose-700/70 bg-rose-950/50' },
};

const WatchEditorModal = ({ mode, initialWatch, lanes, onSave, onDelete, onClose }) => {
  const [name, setName] = useState(initialWatch?.brandLine || initialWatch?.name || '');
  const [laneId, setLaneId] = useState(initialWatch?.laneId || lanes[0]?.id || '');
  const [score, setScore] = useState(initialWatch?.executionScore ?? initialWatch?.score ?? 50);
  const [classScore, setClassScore] = useState(
    initialWatch?.classScore ?? clampClassScore((initialWatch?.executionScore ?? initialWatch?.score ?? 50) / 10)
  );
  const [typicalPrice, setTypicalPrice] = useState(initialWatch?.typicalPrice ?? 250);
  const [priceLow, setPriceLow] = useState(initialWatch?.priceLow ?? initialWatch?.typicalPrice ?? 250);
  const [priceHigh, setPriceHigh] = useState(initialWatch?.priceHigh ?? initialWatch?.typicalPrice ?? 250);
  const [outlier, setOutlier] = useState(Boolean(initialWatch?.outlier ?? initialWatch?.isOutlier));
  const [entryType, setEntryType] = useState(
    initialWatch?.entryType === 'specific_watch' ? 'specific_watch' : 'brand_line'
  );
  const [priceDisplay, setPriceDisplay] = useState(initialWatch?.priceDisplay || '');
  const [origin, setOrigin] = useState(initialWatch?.brandOrigin || initialWatch?.origin || '');
  const [caseBuild, setCaseBuild] = useState(initialWatch?.caseBuild || '');
  const [movementsUsed, setMovementsUsed] = useState(initialWatch?.movementsUsed || '');
  const [crystal, setCrystal] = useState(initialWatch?.crystal || '');
  const [tagsText, setTagsText] = useState((initialWatch?.tags || []).join(', '));
  const [note, setNote] = useState(initialWatch?.comments || initialWatch?.note || '');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const parsedTags = useMemo(() => {
    const seen = new Set();
    return tagsText
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter((t) => {
        if (!t || seen.has(t)) return false;
        seen.add(t);
        return true;
      });
  }, [tagsText]);

  const toggleSuggestedTag = (tag) => {
    const next = parsedTags.includes(tag)
      ? parsedTags.filter((t) => t !== tag)
      : [...parsedTags, tag];
    setTagsText(next.join(', '));
  };

  const selectedLane = lanes.find((l) => l.id === laneId) || lanes[0];
  const numericScore = clampScore(score);
  const numericClassScore = clampClassScore(classScore);
  const numericLow = Math.max(1, Math.round(Number(priceLow) || Number(typicalPrice) || 250));
  const numericHigh = Math.max(numericLow, Math.round(Number(priceHigh) || numericLow));
  const numericPrice = Math.max(1, Math.round(Math.sqrt(numericLow * numericHigh)));
  const evalResult = evaluateWatchValue(
    { executionScore: numericScore, priceLow: numericLow, priceHigh: numericHigh, typicalPrice: numericPrice },
    getCurveParams([], 'calibrated')
  );
  const isHighValueLive = evalResult.valueDelta >= 0;
  const zone = getZoneForScore(numericScore);
  const posStatus = classifyWatchPosition(numericScore, selectedLane);
  const statusInfo = STATUS_META[posStatus];

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const cid = selectedLane?.classId || laneIdToClassId(selectedLane?.id);
    onSave({
      ...(initialWatch || {}),
      id: initialWatch?.id || `watch-${Date.now()}`,
      entryType,
      classId: cid,
      laneId: selectedLane?.id || lanes[0]?.id,
      structuralClass: getStructuralClassName(cid),
      outlier,
      isOutlier: outlier,
      brandLine: trimmedName,
      name: trimmedName,
      brandOrigin: origin.trim() || undefined,
      origin: origin.trim() || undefined,
      score: numericScore,
      executionScore: numericScore,
      classScore: numericClassScore,
      priceLow: numericLow,
      priceHigh: numericHigh,
      typicalPrice: numericPrice,
      priceDisplay:
        priceDisplay.trim() ||
        (numericLow === numericHigh
          ? `~$${numericLow.toLocaleString('en-US')}`
          : `$${numericLow.toLocaleString('en-US')}–$${numericHigh.toLocaleString('en-US')}`),
      caseBuild: caseBuild.trim() || undefined,
      movementsUsed: movementsUsed.trim() || undefined,
      crystal: crystal.trim() || undefined,
      tags: parsedTags,
      comments: note.trim(),
      note: note.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-espresso/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'edit' ? 'Edit Watch Pin' : 'Add Watch Pin'}
        className="w-full max-w-md bg-walnut border border-burnished-brass/40 rounded-md overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-gutter-lg py-3 bg-espresso/80 border-b border-outline-variant/60 flex items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
              {mode === 'edit' ? 'Edit Anchor / Watch' : 'New Anchor / Watch'}
            </span>
            <h3 className="font-display text-headline-sm text-parchment leading-tight">
              {mode === 'edit' ? initialWatch?.name : 'Add Watch to Chart'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-gutter-lg overflow-y-auto atelier-scroll flex flex-col gap-gutter-md">
          <div>
            <label htmlFor="wc-watch-name" className={labelCls}>
              Brand / Model Name
            </label>
            <input
              id="wc-watch-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Seiko SPB143"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="wc-watch-lane" className={labelCls}>
              Structural Class
            </label>
            <select
              id="wc-watch-lane"
              value={laneId}
              onChange={(e) => setLaneId(e.target.value)}
              className={inputCls}
            >
              {[...lanes].reverse().map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.min}–{l.max}
                  {l.outlierMax ? `, tail → ${l.outlierMax}` : ''})
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="wc-watch-score" className="font-mono text-[10px] text-sand tracking-wider uppercase">
                Execution Score (0–100)
              </label>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-sand">{zone.label}</span>
                <span className={`font-mono text-[10px] px-1.5 py-0.5 rounded-xs border ${statusInfo.badgeCls}`}>
                  {statusInfo.label}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={numericScore}
                onChange={(e) => {
                  const next = clampScore(e.target.value);
                  setScore(next);
                  setClassScore(clampClassScore(next / 10));
                }}
                className="atelier-slider flex-1"
                aria-label="Execution score slider"
              />
              <input
                id="wc-watch-score"
                type="number"
                min={0}
                max={100}
                step={1}
                value={score}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '') {
                    setScore('');
                  } else {
                    const next = clampScore(val);
                    setScore(next);
                    setClassScore(clampClassScore(next / 10));
                  }
                }}
                onBlur={() => {
                  const next = clampScore(score);
                  setScore(next);
                  setClassScore(clampClassScore(next / 10));
                }}
                className="w-16 bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-mono text-mono-sm text-parchment text-center focus:border-burnished-brass outline-none"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label htmlFor="wc-watch-low" className={labelCls}>
                  Price Low ($)
                </label>
                <input
                  id="wc-watch-low"
                  type="number"
                  min={1}
                  step={10}
                  value={priceLow}
                  onChange={(e) => {
                    setPriceLow(e.target.value);
                    setTypicalPrice(e.target.value);
                  }}
                  className={monoInputCls}
                />
              </div>
              <div>
                <label htmlFor="wc-watch-high" className={labelCls}>
                  Price High ($)
                </label>
                <input
                  id="wc-watch-high"
                  type="number"
                  min={1}
                  step={10}
                  value={priceHigh}
                  onChange={(e) => setPriceHigh(e.target.value)}
                  className={monoInputCls}
                />
              </div>
              <div>
                <label htmlFor="wc-watch-entry-type" className={labelCls}>
                  Entry Type
                </label>
                <select
                  id="wc-watch-entry-type"
                  value={entryType}
                  onChange={(e) => setEntryType(e.target.value)}
                  className={monoInputCls}
                >
                  <option value="brand_line">Brand Line</option>
                  <option value="specific_watch">Specific Watch</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={outlier}
                    onChange={(e) => setOutlier(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>◆ Outlier</span>
                </label>
              </div>
            </div>
            <div
              className={`px-2 py-1 rounded-xs border font-mono text-[10px] tracking-wider flex flex-wrap items-center justify-between gap-2 ${
                isHighValueLive
                  ? 'border-emerald-700/60 bg-emerald-950/35 text-emerald-300'
                  : 'border-rose-700/60 bg-rose-950/35 text-rose-300'
              }`}
            >
              <span>
                TYP {formatPriceApprox(evalResult.typicalPrice)} · EXP{' '}
                {evalResult.expectedExecution.toFixed(1)} · Δ {evalResult.valueDelta >= 0 ? '+' : ''}
                {evalResult.valueDelta.toFixed(1)}
              </span>
              <span className="text-burnished-brass">
                VAL {evalResult.valueRating.toFixed(1)}/10 · {evalResult.valueTier.toUpperCase()}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="wc-watch-tags" className={labelCls}>
              Tags (Optional, comma-separated)
            </label>
            <input
              id="wc-watch-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g., diver, dress, chrono, haq"
              className={monoInputCls}
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {SUGGESTED_TAGS.map((tag) => {
                const active = parsedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleSuggestedTag(tag)}
                    className={`px-2 py-0.5 rounded-xs font-mono text-[10px] border transition-colors ${
                      active
                        ? 'bg-burnished-brass/20 border-burnished-brass text-brass-soft'
                        : 'bg-espresso/60 border-outline-variant/70 text-sand hover:text-parchment'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="wc-watch-origin" className={labelCls}>
                Brand Origin
              </label>
              <input
                id="wc-watch-origin"
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g., Switzerland"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="wc-watch-price-display" className={labelCls}>
                Price Range Display
              </label>
              <input
                id="wc-watch-price-display"
                type="text"
                value={priceDisplay}
                onChange={(e) => setPriceDisplay(e.target.value)}
                placeholder="e.g., $1,500–$5,000"
                className={monoInputCls}
              />
            </div>
            <div>
              <label htmlFor="wc-watch-case" className={labelCls}>
                Case Build
              </label>
              <input
                id="wc-watch-case"
                type="text"
                value={caseBuild}
                onChange={(e) => setCaseBuild(e.target.value)}
                placeholder="e.g., 316L Stainless Steel"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="wc-watch-crystal" className={labelCls}>
                Crystal
              </label>
              <input
                id="wc-watch-crystal"
                type="text"
                value={crystal}
                onChange={(e) => setCrystal(e.target.value)}
                placeholder="e.g., Sapphire"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="wc-watch-movements" className={labelCls}>
                Movements Used
              </label>
              <input
                id="wc-watch-movements"
                type="text"
                value={movementsUsed}
                onChange={(e) => setMovementsUsed(e.target.value)}
                placeholder="e.g., Seiko NH35 / Miyota 9015"
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="wc-watch-note" className={labelCls}>
              Comments &amp; Consensus
            </label>
            <textarea
              id="wc-watch-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Finishing details, movement notes, clasp feel..."
              className={`${inputCls} resize-y`}
            />
          </div>
        </div>

        <div className="px-gutter-lg py-3 bg-espresso/80 border-t border-outline-variant/60 flex items-center justify-between gap-2">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => onDelete?.(initialWatch.id)}
              className="px-2.5 py-1.5 rounded-sm border border-rose-900/70 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className={toolbarBtnCls}>
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors"
            >
              {mode === 'edit' ? 'Save Changes' : 'Add Watch'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

const CustomizeLanesModal = ({ lanes, onSave, onResetLanes, onClose }) => {
  // Edit in top-to-bottom visual order matching the chart
  const [draft, setDraft] = useState(() =>
    [...lanes].reverse().map((l) => ({
      ...l,
      outlierMaxText: l.outlierMax == null ? '' : String(l.outlierMax),
    }))
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const updateField = (idx, field, value) => {
    setDraft((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const handleSave = (e) => {
    e.preventDefault();
    // Convert back to bottom-to-top logical storage order
    const normalized = [...draft]
      .reverse()
      .map((item, idx) => {
        const minRaw = clampScore(item.min);
        const maxRaw = clampScore(item.max);
        const min = Math.min(minRaw, maxRaw);
        const max = Math.max(minRaw, maxRaw);
        const trimmedOutlier = String(item.outlierMaxText ?? '').trim();
        let outlierMax = null;
        if (trimmedOutlier !== '') {
          const parsed = clampScore(trimmedOutlier);
          if (parsed > max) outlierMax = parsed;
        }
        return {
          id: item.id,
          classId: item.classId || laneIdToClassId(item.id),
          name: item.name.trim() || `Class ${idx + 1}`,
          subtitle: item.subtitle.trim(),
          min,
          max,
          outlierMax,
          outlierLabel: item.outlierLabel.trim(),
          color: item.color,
        };
      });
    onSave(normalized);
  };

  const handleResetClick = () => {
    const defaults = getDefaultChartState().lanes;
    setDraft(
      [...defaults].reverse().map((l) => ({
        ...l,
        outlierMaxText: l.outlierMax == null ? '' : String(l.outlierMax),
      }))
    );
    onResetLanes?.();
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-espresso/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <form
        onSubmit={handleSave}
        role="dialog"
        aria-modal="true"
        aria-label="Customize Class Swimlanes"
        className="w-full max-w-3xl bg-walnut border border-burnished-brass/40 rounded-md overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-gutter-lg py-3 bg-espresso/80 border-b border-outline-variant/60 flex items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
              Structural Class Definitions
            </span>
            <h3 className="font-display text-headline-sm text-parchment leading-tight">
              Customize Swimlanes
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-gutter-lg overflow-y-auto atelier-scroll flex flex-col gap-3">
          <p className="font-body text-body-sm text-sand">
            Adjust each lane&apos;s label and normal execution range (
            <code className="font-mono text-[11px] text-brass-soft">min</code>–
            <code className="font-mono text-[11px] text-brass-soft">max</code>). Leave{' '}
            <code className="font-mono text-[11px] text-brass-soft">Outlier Max</code> blank to disable a dashed tail.
          </p>

          {draft.map((lane, idx) => (
            <div
              key={lane.id}
              className="p-3 rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label className={labelCls}>
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                      style={{ backgroundColor: lane.color }}
                    />
                    Class Name
                  </label>
                  <input
                    type="text"
                    value={lane.name}
                    onChange={(e) => updateField(idx, 'name', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className={labelCls}>Subtitle</label>
                  <input
                    type="text"
                    value={lane.subtitle}
                    onChange={(e) => updateField(idx, 'subtitle', e.target.value)}
                    placeholder="e.g., Manual & auto"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className={labelCls}>Min</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={lane.min}
                    onChange={(e) => updateField(idx, 'min', e.target.value)}
                    className={`${monoInputCls} text-center`}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className={labelCls}>Max</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={lane.max}
                    onChange={(e) => updateField(idx, 'max', e.target.value)}
                    className={`${monoInputCls} text-center`}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className={labelCls} title="Optional dashed outlier tail end (must exceed Max)">
                    Tail
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={lane.outlierMaxText}
                    onChange={(e) => updateField(idx, 'outlierMaxText', e.target.value)}
                    placeholder="—"
                    className={`${monoInputCls} text-center`}
                  />
                </div>
              </div>

              {String(lane.outlierMaxText ?? '').trim() !== '' && (
                <div>
                  <label className={labelCls}>Outlier Tail Tooltip Label</label>
                  <input
                    type="text"
                    value={lane.outlierLabel}
                    onChange={(e) => updateField(idx, 'outlierLabel', e.target.value)}
                    placeholder="e.g., HAQ / Luxury Quartz"
                    className={monoInputCls}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="px-gutter-lg py-3 bg-espresso/80 border-t border-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={handleResetClick} className={toolbarBtnCls}>
            <RotateCcw size={13} />
            <span>Reset Lanes to Default</span>
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className={toolbarBtnCls}>
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors"
            >
              Save Lanes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export const WatchClassChart = ({
  chartData = null,
  extraWatches = [],
  onChange = null,
  readOnly = false,
  onInspectValue = null,
}) => {
  const isControlled = chartData !== null && chartData !== undefined;
  const [localState, setLocalState] = useState(() => loadChartState());
  const [searchQuery, setSearchQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState('all');
  const [activeTag, setActiveTag] = useState(null);
  const [dragState, setDragState] = useState(null);
  const [hoveredWatchId, setHoveredWatchId] = useState(null);
  const [selectedWatchId, setSelectedWatchId] = useState(null);
  const [watchModal, setWatchModal] = useState(null);
  const [lanesModalOpen, setLanesModalOpen] = useState(false);
  const [aiHelperOpen, setAiHelperOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const plotAreaRef = useRef(null);
  const laneRowRefs = useRef({});
  const importInputRef = useRef(null);
  const noticeTimerRef = useRef(null);

  const chartState = useMemo(
    () => (isControlled ? sanitizeChartState(chartData) : localState),
    [isControlled, chartData, localState]
  );

  const commitChartState = useCallback(
    (updater) => {
      if (readOnly) return;
      const next = typeof updater === 'function' ? updater(chartState) : updater;
      if (onChange) {
        onChange(next);
      } else {
        setLocalState(next);
      }
    },
    [readOnly, chartState, onChange]
  );

  const showNotice = useCallback((msg) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(''), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Auto-save to localStorage only when running uncontrolled (standalone)
  useEffect(() => {
    if (!isControlled && !readOnly) {
      saveChartState(localState);
    }
  }, [isControlled, readOnly, localState]);

  const { lanes, watches: masterWatches } = chartState;
  const watches = useMemo(() => {
    const merged = [...masterWatches, ...(Array.isArray(extraWatches) ? extraWatches : [])];
    return enrichWatchesWithEngine(merged, 'calibrated').watches;
  }, [masterWatches, extraWatches]);
  // Render top-to-bottom so Haute Horology sits at the top
  const displayLanes = useMemo(() => [...lanes].reverse(), [lanes]);

  const allTags = useMemo(() => {
    const set = new Set();
    watches.forEach((w) => (w.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [watches]);

  const filteredWatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return watches.filter((w) => {
      if (laneFilter !== 'all' && w.laneId !== laneFilter) return false;
      if (activeTag && !(w.tags || []).includes(activeTag)) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.note || '').toLowerCase().includes(q) ||
        (w.origin || '').toLowerCase().includes(q) ||
        (w.group || '').toLowerCase().includes(q) ||
        (w.movementsUsed || '').toLowerCase().includes(q) ||
        (w.caseBuild || '').toLowerCase().includes(q) ||
        (w.crystal || '').toLowerCase().includes(q) ||
        (w.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [watches, searchQuery, laneFilter, activeTag]);

  const badgeStripWatches = useMemo(() => {
    const laneOrder = new Map(displayLanes.map((l, idx) => [l.id, idx]));
    return [...filteredWatches]
      .sort((a, b) => {
        const la = laneOrder.get(a.laneId) ?? 99;
        const lb = laneOrder.get(b.laneId) ?? 99;
        if (la !== lb) return la - lb;
        return b.score - a.score;
      })
      .slice(0, 40);
  }, [filteredWatches, displayLanes]);

  // Clear active tag or selected watch if it no longer exists
  useEffect(() => {
    if (activeTag && !allTags.includes(activeTag)) {
      setActiveTag(null);
    }
  }, [activeTag, allTags]);

  useEffect(() => {
    if (selectedWatchId && !filteredWatches.some((w) => w.id === selectedWatchId)) {
      setSelectedWatchId(null);
    }
  }, [selectedWatchId, filteredWatches]);

  // Resolve lane + score from client pointer coords
  const resolvePointerTarget = useCallback(
    (clientX, clientY, fallbackLaneId) => {
      const plotEl = plotAreaRef.current;
      let score = 50;
      if (plotEl) {
        const rect = plotEl.getBoundingClientRect();
        if (rect.width > 0) {
          score = clampScore(((clientX - rect.left) / rect.width) * 100);
        }
      }

      let laneId = fallbackLaneId;
      let closestDist = Infinity;
      for (const lane of lanes) {
        const el = laneRowRefs.current[lane.id];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (clientY >= rect.top && clientY <= rect.bottom) {
          laneId = lane.id;
          closestDist = 0;
          break;
        }
        const mid = (rect.top + rect.bottom) / 2;
        const dist = Math.abs(clientY - mid);
        if (dist < closestDist) {
          closestDist = dist;
          laneId = lane.id;
        }
      }
      return { laneId, score };
    },
    [lanes]
  );

  // Global pointer drag handling (mouse + touch, editable mode only)
  useEffect(() => {
    if (!dragState || readOnly) return;

    const handleMove = (e) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const hasDragged = dragState.hasDragged || Math.hypot(dx, dy) >= 5;
      if (!hasDragged) {
        setDragState((prev) => (prev ? { ...prev, currentX: e.clientX, currentY: e.clientY } : null));
        return;
      }
      const { laneId, score } = resolvePointerTarget(e.clientX, e.clientY, dragState.laneId);
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
              hasDragged: true,
              laneId,
              score,
            }
          : null
      );
    };

    const handleUp = () => {
      const current = dragState;
      setDragState(null);
      if (!current.hasDragged) {
        setWatchModal({ mode: 'edit', watchId: current.watchId });
        return;
      }
      commitChartState((prev) => ({
        ...prev,
        watches: prev.watches.map((w) =>
          w.id === current.watchId
            ? {
                ...w,
                laneId: current.laneId,
                score: current.score,
                classScore: clampClassScore(current.score / 10),
              }
            : w
        ),
      }));
      const lane = lanes.find((l) => l.id === current.laneId);
      if (lane) {
        const status = classifyWatchPosition(current.score, lane);
        if (status === 'outlier') {
          showNotice(`Placed in outlier tail (${lane.name} · ${current.score})`);
        } else if (status === 'out-of-range') {
          showNotice(`Outside normal lane range (${lane.name} · ${current.score})`);
        }
      }
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [dragState, readOnly, lanes, resolvePointerTarget, showNotice, commitChartState]);

  const handlePinPointerDown = (e, watch) => {
    if (readOnly) return;
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setHoveredWatchId(null);
    setDragState({
      watchId: watch.id,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      hasDragged: false,
      laneId: watch.laneId,
      score: watch.score,
    });
  };

  const handlePinClick = (e, watch) => {
    if (!readOnly) return;
    e.stopPropagation();
    setSelectedWatchId((cur) => (cur === watch.id ? null : watch.id));
  };

  const handleSaveWatch = (savedWatch) => {
    commitChartState((prev) => {
      const exists = prev.watches.some((w) => w.id === savedWatch.id);
      return {
        ...prev,
        watches: exists
          ? prev.watches.map((w) => (w.id === savedWatch.id ? savedWatch : w))
          : [...prev.watches, savedWatch],
      };
    });
    setWatchModal(null);
    showNotice(`Saved "${savedWatch.name}".`);
  };

  const handleDeleteWatch = (watchId) => {
    commitChartState((prev) => ({
      ...prev,
      watches: prev.watches.filter((w) => w.id !== watchId),
    }));
    setWatchModal(null);
    showNotice('Watch removed from chart.');
  };

  const handleSaveLanes = (nextLanes) => {
    commitChartState((prev) => ({ ...prev, lanes: nextLanes }));
    setLanesModalOpen(false);
    showNotice('Swimlanes updated.');
  };

  const handleResetAll = () => {
    if (
      window.confirm(
        'Reset all watch pins and custom class ranges back to the built-in defaults?'
      )
    ) {
      commitChartState(getDefaultChartState());
      setSearchQuery('');
      setActiveTag(null);
      showNotice('Chart reset to defaults.');
    }
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.csv') || file.type === 'text/csv') {
        const importedWatches = await parseCsvFileToWatches(file);
        commitChartState((prev) => ({
          ...prev,
          seedVersion: WATCH_CHART_SEED_VERSION,
          watches: importedWatches,
        }));
        showNotice(`Imported ${importedWatches.length} entries from CSV.`);
      } else {
        const next = await parseImportedChartJson(file);
        commitChartState({ ...next, seedVersion: WATCH_CHART_SEED_VERSION });
        showNotice(`Imported ${next.watches.length} watches & ${next.lanes.length} lanes.`);
      }
    } catch (err) {
      showNotice(err.message || 'Could not import file.');
    }
    e.target.value = '';
  };

  const handleAiAddDirectly = (items) => {
    commitChartState((prev) => ({
      ...prev,
      seedVersion: WATCH_CHART_SEED_VERSION,
      watches: [...prev.watches, ...items],
    }));
    showNotice(`Added ${items.length} researched entr${items.length === 1 ? 'y' : 'ies'} to chart.`);
  };

  const handleAiLoadIntoEditor = (item) => {
    setWatchModal({ mode: 'add', draftWatch: item });
  };

  const handleExportPng = () => {
    exportWatchChartPng({ lanes, watches: filteredWatches });
    showNotice('Exported watch-class-execution-chart.png.');
  };

  const editingWatch =
    !readOnly && watchModal?.mode === 'edit'
      ? watches.find((w) => w.id === watchModal.watchId) || null
      : !readOnly && watchModal?.draftWatch
      ? watchModal.draftWatch
      : null;

  const draggedLane = dragState ? lanes.find((l) => l.id === dragState.laneId) : null;
  const draggedWatch = dragState ? watches.find((w) => w.id === dragState.watchId) : null;
  const draggedStatus =
    dragState && draggedLane ? classifyWatchPosition(dragState.score, draggedLane) : 'normal';

  const inspectedWatchId = readOnly ? selectedWatchId || hoveredWatchId : hoveredWatchId;
  const inspectedWatch =
    inspectedWatchId && !dragState?.hasDragged
      ? watches.find((w) => w.id === inspectedWatchId) || null
      : null;
  const isPinnedInspect = Boolean(readOnly && selectedWatchId && inspectedWatch?.id === selectedWatchId);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-gutter-sm overflow-hidden">
      {/* Compact Sticky Toolbar */}
      <div className="shrink-0 bg-walnut/90 border border-outline-variant/70 rounded-sm px-gutter-md py-2 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Search & Tag Chips */}
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <div className="relative flex items-center w-48 sm:w-56">
            <Search size={13} className="absolute left-2.5 text-sand pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search watch or note..."
              aria-label="Search watches"
              className="w-full bg-espresso border border-outline-variant rounded-sm pl-7 pr-6 py-1 font-body text-body-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 text-sand hover:text-parchment"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <select
            value={laneFilter}
            onChange={(e) => setLaneFilter(e.target.value)}
            aria-label="Filter by structural class"
            className="bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-mono text-[10px] text-parchment focus:border-burnished-brass outline-none max-w-[180px]"
          >
            <option value="all">All Classes</option>
            {displayLanes.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          {allTags.length > 0 && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`px-2 py-0.5 rounded-xs font-mono text-[10px] border transition-colors whitespace-nowrap ${
                  activeTag === null
                    ? 'bg-burnished-brass/20 border-burnished-brass text-brass-soft'
                    : 'bg-espresso/70 border-outline-variant text-sand hover:text-parchment'
                }`}
              >
                All
              </button>
              {allTags.map((tag) => {
                const active = activeTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(active ? null : tag)}
                    className={`px-2 py-0.5 rounded-xs font-mono text-[10px] border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-burnished-brass/20 border-burnished-brass text-brass-soft'
                        : 'bg-espresso/70 border-outline-variant text-sand hover:text-parchment'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          )}

          <span className="font-mono text-[10px] text-sand/80 whitespace-nowrap">
            {notice
              ? `● ${notice}`
              : filteredWatches.length === watches.length
              ? `${watches.length} watch${watches.length === 1 ? '' : 'es'}`
              : `${filteredWatches.length} / ${watches.length} shown`}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {!readOnly && (
            <>
              <button
                type="button"
                onClick={() => setWatchModal({ mode: 'add' })}
                className="px-3 py-1 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus size={14} />
                <span>Add Watch</span>
              </button>

              <button
                type="button"
                onClick={() => setAiHelperOpen(true)}
                className="px-2.5 py-1 rounded-sm border border-burnished-brass/60 bg-burnished-brass/10 hover:bg-burnished-brass/20 text-brass-soft font-label text-label-sm inline-flex items-center gap-1 whitespace-nowrap"
                title="Generate AI research prompt & paste JSON"
              >
                <Sparkles size={13} />
                <span>AI Research</span>
              </button>

              <button
                type="button"
                onClick={() => setLanesModalOpen(true)}
                className={toolbarBtnCls}
              >
                <SlidersHorizontal size={13} />
                <span>Lanes</span>
              </button>

              <button
                type="button"
                onClick={() => exportWatchesToCsv(watches, 'grand_watch_brand_database-v3.csv')}
                className={toolbarBtnCls}
                title="Export chart data as CSV"
              >
                <FileSpreadsheet size={13} />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={() => exportChartJson({ ...chartState, watches: masterWatches })}
                className={toolbarBtnCls}
                title="Export chart data as JSON"
              >
                <Download size={13} />
                <span>JSON</span>
              </button>

              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className={toolbarBtnCls}
                title="Import grand_watch_brand_database-v3.csv or JSON"
              >
                <Upload size={13} />
                <span>Import</span>
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="hidden"
                onChange={handleImportJson}
              />
            </>
          )}

          <button
            type="button"
            onClick={handleExportPng}
            className={toolbarBtnCls}
            title="Download high-resolution PNG of the chart"
          >
            <ImageIcon size={13} />
            <span className="hidden xl:inline">Export PNG</span>
            <span className="xl:hidden">PNG</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              onClick={handleResetAll}
              className={toolbarBtnCls}
              title="Reset watches and lanes to defaults"
            >
              <RotateCcw size={13} />
              <span className="hidden xl:inline">Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Restrained Value Index Badge Strip (jumps to Value tab when clicked) */}
      {filteredWatches.length > 0 && (
        <div
          aria-label="Watch value index badges"
          className="shrink-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
        >
          {badgeStripWatches.map((w) => {
            const isAbove = w.valueDelta >= 0;
            const isHighlighted = inspectedWatchId === w.id;
            const sign = isAbove ? '+' : '';
            return (
              <button
                key={w.id}
                type="button"
                onMouseEnter={() => {
                  if (!dragState) setHoveredWatchId(w.id);
                }}
                onMouseLeave={() => {
                  setHoveredWatchId((cur) => (cur === w.id ? null : cur));
                }}
                onClick={() => {
                  if (onInspectValue) onInspectValue(w.id);
                  else if (!readOnly && !w.id.startsWith('user-')) setWatchModal({ mode: 'edit', watchId: w.id });
                  else setSelectedWatchId((cur) => (cur === w.id ? null : w.id));
                }}
                title={
                  onInspectValue
                    ? `${w.valueTier} — click to view ${w.name} on the Value curve`
                    : `${w.name} — ${w.valueTier}`
                }
                className={`shrink-0 px-2.5 py-1 rounded-sm border transition-colors duration-state-change flex items-center gap-2 ${
                  isHighlighted
                    ? 'bg-walnut border-burnished-brass text-parchment'
                    : isAbove
                    ? 'bg-emerald-950/25 border-emerald-700/45 hover:border-burnished-brass text-parchment'
                    : 'bg-espresso/85 border-outline-variant/70 hover:border-outline text-parchment/90'
                }`}
              >
                <span className="font-label text-[11px] font-medium whitespace-nowrap">
                  {w.outlier ? '◆ ' : w.entryType === 'specific_watch' ? '■ ' : ''}
                  {w.name}
                </span>
                <span className="font-mono text-[10px] tracking-wider whitespace-nowrap text-sand">
                  E{w.executionScore} · {formatPriceApprox(w.typicalPrice)} ·{' '}
                  <span className={isAbove ? 'text-emerald-300' : 'text-rose-300'}>
                    {sign}
                    {w.valueDelta.toFixed(1)}
                  </span>{' '}
                  · <span className="text-burnished-brass">V{w.valueRating.toFixed(1)}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Single-Screen Chart Canvas */}
      <div className="flex-1 min-h-0 flex flex-col bg-walnut/85 border border-outline-variant/70 rounded-sm overflow-x-auto overflow-y-hidden atelier-scroll">
        <div className="flex-1 min-h-0 min-w-[760px] flex flex-col">
          {/* Top Zone Axis Header */}
          <div className="shrink-0 flex border-b border-outline-variant/70 bg-espresso/75">
            <div className="w-48 lg:w-60 shrink-0 px-3 py-1.5 flex flex-col justify-center border-r border-outline-variant/60">
              <span className="font-mono text-[10px] text-sand tracking-wider uppercase">
                Structural Class
              </span>
              <div className="flex items-center gap-2.5 mt-0.5 font-mono text-[9px] text-sand/80">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-burnished-brass" /> Normal
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full border border-dashed border-amber-400" /> Tail
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-400" /> Out
                </span>
              </div>
            </div>

            <div className="flex-1 relative h-11">
              {EXECUTION_ZONES.map((zone, idx) => (
                <div
                  key={zone.id}
                  style={{ left: `${zone.min}%`, width: `${zone.max - zone.min}%` }}
                  className={`absolute inset-y-0 flex flex-col items-center justify-center border-l border-outline-variant/50 ${
                    idx % 2 === 0 ? 'bg-espresso/40' : 'bg-transparent'
                  }`}
                >
                  <span className="font-label text-label-sm text-parchment leading-none">
                    {zone.label}
                  </span>
                  <span className="font-mono text-[10px] text-sand/75 mt-0.5 leading-none">
                    {zone.min}–{zone.max}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Swimlane Rows (Top-to-Bottom) */}
          <div className="flex-1 min-h-0 flex flex-col relative divide-y divide-outline-variant/60">
            {displayLanes.map((lane) => {
              const isDropTarget = dragState?.hasDragged && dragState.laneId === lane.id;

              // Determine watches displayed in this lane (accounting for live drag preview)
              const laneWatches = filteredWatches
                .filter((w) => {
                  if (dragState?.hasDragged && w.id === dragState.watchId) {
                    return dragState.laneId === lane.id;
                  }
                  return w.laneId === lane.id;
                })
                .map((w) =>
                  dragState?.hasDragged && w.id === dragState.watchId
                    ? { ...w, score: dragState.score, laneId: dragState.laneId }
                    : w
                );

              const pinOffsets = computeLanePinOffsets(laneWatches);
              const isDenseLane = laneWatches.length > 6;

              return (
                <div
                  key={lane.id}
                  ref={(el) => {
                    laneRowRefs.current[lane.id] = el;
                  }}
                  className={`flex-1 min-h-[46px] flex items-stretch transition-colors duration-150 ${
                    isDropTarget ? 'bg-burnished-brass/10' : ''
                  }`}
                >
                  {/* Y-Axis Class Gutter */}
                  <div
                    className={`w-48 lg:w-60 shrink-0 px-3 py-1 border-r border-outline-variant/60 flex flex-col justify-center border-l-2 transition-colors ${
                      isDropTarget
                        ? 'border-l-burnished-brass bg-espresso/60'
                        : 'border-l-transparent bg-espresso/30'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: lane.color }}
                      />
                      <span className="font-label text-[13px] font-medium text-parchment truncate">
                        {lane.name}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-sand/75 truncate pl-3.5">
                      {lane.subtitle ? `${lane.subtitle} · ` : ''}
                      {lane.min}–{lane.max}
                      {lane.outlierMax != null && lane.outlierMax > lane.max
                        ? ` (+${lane.outlierMax})`
                        : ''}
                    </span>
                  </div>

                  {/* X-Axis Swimlane Plot Track */}
                  <div
                    ref={lane.id === displayLanes[0]?.id ? plotAreaRef : undefined}
                    onClick={() => {
                      if (readOnly && selectedWatchId) setSelectedWatchId(null);
                    }}
                    className="flex-1 relative select-none"
                  >
                    {/* Zone background bands */}
                    {EXECUTION_ZONES.map((zone, idx) => (
                      <div
                        key={zone.id}
                        style={{ left: `${zone.min}%`, width: `${zone.max - zone.min}%` }}
                        className={`absolute inset-y-0 border-l border-outline-variant/40 pointer-events-none ${
                          idx % 2 === 0 ? 'bg-espresso/35' : 'bg-espresso/15'
                        }`}
                      />
                    ))}

                    {/* Dashed Outlier Tail */}
                    {lane.outlierMax != null && lane.outlierMax > lane.max && (
                      <div
                        style={{
                          left: `${lane.max}%`,
                          width: `${lane.outlierMax - lane.max}%`,
                        }}
                        title={lane.outlierLabel || 'Outlier range'}
                        className="absolute top-1/2 -translate-y-1/2 h-6 sm:h-7 rounded-r-sm border border-l-0 border-dashed border-amber-400/75 bg-amber-500/10 flex items-center justify-center px-2 overflow-hidden"
                      >
                        <span className="font-mono text-[9px] text-amber-200/85 truncate pointer-events-none">
                          {(lane.outlierLabel || 'HAQ / Outlier').split('(')[0].trim()}
                        </span>
                      </div>
                    )}

                    {/* Solid Range Bar */}
                    <div
                      style={{
                        left: `${lane.min}%`,
                        width: `${Math.max(1, lane.max - lane.min)}%`,
                        backgroundColor: `${lane.color}38`,
                        borderColor: `${lane.color}CC`,
                      }}
                      className="absolute top-1/2 -translate-y-1/2 h-6 sm:h-7 rounded-sm border pointer-events-none flex items-center justify-between px-1.5"
                    >
                      <span className="font-mono text-[9px] text-parchment/60 leading-none">
                        {lane.min}
                      </span>
                      <span className="font-mono text-[9px] text-parchment/60 leading-none">
                        {lane.max}
                      </span>
                    </div>

                    {/* Watch Pins */}
                    {laneWatches.map((w) => {
                      const slot = pinOffsets.get(w.id) || 0;
                      const isDragging = dragState?.hasDragged && dragState.watchId === w.id;
                      const status = classifyWatchPosition(w.score, lane);
                      const placeAbove = slot <= 0;
                      const translateY = slot * (isDenseLane ? 9 : 11);
                      const isActivePin =
                        isDragging ||
                        hoveredWatchId === w.id ||
                        (readOnly && selectedWatchId === w.id);
                      const showLabel = !isDenseLane || isActivePin;

                      const isOutlierPin = Boolean(w.outlier ?? w.isOutlier);
                      const isSpecificPin = w.entryType === 'specific_watch';
                      const dotCls =
                        isOutlierPin || status === 'outlier'
                          ? 'bg-amber-400 ring-amber-400/40'
                          : isSpecificPin
                          ? 'bg-emerald-400 ring-emerald-400/50'
                          : status === 'out-of-range'
                          ? 'bg-rose-400 ring-rose-400/40'
                          : 'bg-burnished-brass ring-burnished-brass/35';

                      const shapeCls = isOutlierPin
                        ? 'rotate-45 rounded-[1px]'
                        : isSpecificPin
                        ? 'rounded-[2px]'
                        : 'rounded-full';

                      const pillBorderCls =
                        isOutlierPin || status === 'outlier'
                          ? 'border-dashed border-amber-400/90 text-amber-100'
                          : isSpecificPin
                          ? 'border-emerald-400/90 text-emerald-100'
                          : status === 'out-of-range'
                          ? 'border-rose-400/90 text-rose-100'
                          : 'border-burnished-brass/70 text-parchment';

                      return (
                        <button
                          key={w.id}
                          type="button"
                          onPointerDown={(e) => handlePinPointerDown(e, w)}
                          onClick={(e) => handlePinClick(e, w)}
                          onMouseEnter={() => {
                            if (!dragState) setHoveredWatchId(w.id);
                          }}
                          onMouseLeave={() => {
                            setHoveredWatchId((cur) => (cur === w.id ? null : cur));
                          }}
                          style={{
                            left: `${w.score}%`,
                            top: `calc(50% + ${translateY}px)`,
                          }}
                          aria-label={`${w.name}, ${lane.name}, score ${w.score}`}
                          className={`group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none ${
                            readOnly
                              ? selectedWatchId === w.id
                                ? 'z-30 cursor-pointer scale-105'
                                : hoveredWatchId === w.id
                                ? 'z-30 cursor-pointer'
                                : 'z-20 cursor-pointer'
                              : isDragging
                              ? 'z-40 touch-none cursor-grabbing scale-105'
                              : hoveredWatchId === w.id
                              ? 'z-30 touch-none cursor-grab'
                              : 'z-20 touch-none cursor-grab'
                          }`}
                        >
                          {/* Pin Marker (◆ Outlier, ■ Specific Watch, ● Brand Line) */}
                          <span
                            className={`block border border-espresso ring-1 transition-transform group-hover:scale-125 ${shapeCls} ${
                              isDenseLane && !isActivePin ? 'w-2.5 h-2.5' : 'w-3 h-3 border-2 ring-2'
                            } ${dotCls}`}
                          />

                          {/* Compact Pill Label (always shown for <=6 in lane; on hover/select/drag when dense) */}
                          {showLabel && (
                            <span
                              className={`absolute left-1/2 -translate-x-1/2 ${
                                placeAbove ? 'bottom-full mb-1' : 'top-full mt-1'
                              } px-1.5 py-0.5 rounded-xs bg-espresso/95 border whitespace-nowrap font-label text-[10px] leading-none shadow-md flex items-center gap-1 ${pillBorderCls}`}
                            >
                              {status === 'out-of-range' && (
                                <span className="text-rose-400 font-mono">!</span>
                              )}
                              {status === 'outlier' && (
                                <span className="text-amber-400 font-mono">✦</span>
                              )}
                              <span>{w.name}</span>
                              <span className="font-mono text-[9px] text-sand">· {w.score}</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom X-Axis Footer */}
          <div className="shrink-0 flex border-t border-outline-variant/70 bg-espresso/80">
            <div className="w-48 lg:w-60 shrink-0 px-3 py-1.5 border-r border-outline-variant/60 flex items-center">
              <span className="font-mono text-[10px] text-sand tracking-wider uppercase">
                Execution (0–100)
              </span>
            </div>
            <div className="flex-1 flex flex-col">
              <div className="relative h-5">
                {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((tick) => (
                  <div
                    key={tick}
                    style={{ left: `${tick}%` }}
                    className={`absolute top-0 flex flex-col items-center ${
                      tick === 0
                        ? 'translate-x-0'
                        : tick === 100
                        ? '-translate-x-full'
                        : '-translate-x-1/2'
                    }`}
                  >
                    <span className="w-px h-1.5 bg-sand/50" />
                    <span className="font-mono text-[10px] text-sand leading-tight">{tick}</span>
                  </div>
                ))}
              </div>
              <div className="px-2 pb-1 text-center font-body text-[11px] text-sand/75 truncate">
                {readOnly
                  ? 'Overall Execution & Refinement — Hover or click any watch pin to inspect details'
                  : 'Drag pins horizontally for execution score or vertically between classes · Click any pin to edit'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Drag Readout Tooltip */}
      {!readOnly && dragState?.hasDragged && draggedWatch && draggedLane && (
        <div
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 240 : dragState.currentX,
              dragState.currentX + 16
            ),
            top: Math.max(12, dragState.currentY - 56),
          }}
          className="fixed z-[85] pointer-events-none px-3 py-2 rounded-sm bg-espresso/95 border border-burnished-brass shadow-xl flex flex-col gap-0.5 min-w-[180px]"
        >
          <span className="font-label text-[12px] font-medium text-parchment">
            {draggedWatch.name}
          </span>
          <span className="font-mono text-[11px] text-brass-soft">
            {draggedLane.name} | {dragState.score}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="font-mono text-[10px] text-sand">
              {getZoneForScore(dragState.score).label}
            </span>
            {draggedStatus !== 'normal' && (
              <span
                className={`font-mono text-[9px] px-1.5 py-0.5 rounded-xs border ${STATUS_META[draggedStatus].badgeCls}`}
              >
                {STATUS_META[draggedStatus].label}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Compact Hover / Inspect Info Card */}
      {inspectedWatch && (() => {
        const lane = lanes.find((l) => l.id === inspectedWatch.laneId);
        const status = classifyWatchPosition(inspectedWatch.score, lane);
        const zone = getZoneForScore(inspectedWatch.score);
        const isAbove = inspectedWatch.valueDelta >= 0;
        const sign = isAbove ? '+' : '';
        return (
          <div
            className={`fixed bottom-12 right-6 z-[75] max-w-xs px-3.5 py-2.5 rounded-sm bg-espresso/95 border border-burnished-brass/60 shadow-xl flex flex-col gap-1.5 ${
              isPinnedInspect ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-label text-[13px] font-semibold text-parchment">
                {inspectedWatch.outlier ? '◆ ' : inspectedWatch.entryType === 'specific_watch' ? '■ ' : ''}
                {inspectedWatch.name}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-burnished-brass">
                  {inspectedWatch.score} / 100
                </span>
                {isPinnedInspect && (
                  <button
                    type="button"
                    onClick={() => setSelectedWatchId(null)}
                    aria-label="Close watch details"
                    className="text-sand hover:text-parchment transition-colors"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] text-sand">
                {lane?.name || 'Unknown'} · {zone.label}
              </span>
              <span className={`font-mono text-[9px] px-1.5 py-0.5 rounded-xs border ${STATUS_META[status].badgeCls}`}>
                {STATUS_META[status].label}
              </span>
            </div>
            {(inspectedWatch.origin || inspectedWatch.group || inspectedWatch.qualitativeTier) && (
              <div className="font-mono text-[9px] text-sand/80">
                {[inspectedWatch.origin, inspectedWatch.group, inspectedWatch.qualitativeTier]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
            {onInspectValue ? (
              <button
                type="button"
                onClick={() => onInspectValue(inspectedWatch.id)}
                className={`pointer-events-auto self-start px-2 py-0.5 rounded-xs border font-mono text-[10px] tracking-wider transition-colors ${
                  isAbove
                    ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-300 hover:bg-emerald-950/55'
                    : 'border-rose-700/70 bg-rose-950/35 text-rose-300 hover:bg-rose-950/55'
                }`}
              >
                {formatPriceApprox(inspectedWatch.typicalPrice)} · Δ {sign}
                {inspectedWatch.valueDelta.toFixed(1)} · VAL {inspectedWatch.valueRating.toFixed(1)} →
              </button>
            ) : (
              <span
                className={`self-start px-2 py-0.5 rounded-xs border font-mono text-[10px] tracking-wider ${
                  isAbove
                    ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-300'
                    : 'border-rose-700/70 bg-rose-950/35 text-rose-300'
                }`}
              >
                {formatPriceApprox(inspectedWatch.typicalPrice)} · Δ {sign}
                {inspectedWatch.valueDelta.toFixed(1)} · VAL {inspectedWatch.valueRating.toFixed(1)}/10
              </span>
            )}
            {(inspectedWatch.priceDisplay || inspectedWatch.caseBuild || inspectedWatch.movementsUsed || inspectedWatch.crystal) && (
              <div className="pt-1 border-t border-outline-variant/50 flex flex-col gap-0.5 font-mono text-[9.5px] text-sand/90">
                {inspectedWatch.priceDisplay && (
                  <span>
                    <strong className="text-sand/60 font-normal">RANGE:</strong> {inspectedWatch.priceDisplay}
                  </span>
                )}
                {inspectedWatch.caseBuild && (
                  <span>
                    <strong className="text-sand/60 font-normal">CASE:</strong> {inspectedWatch.caseBuild}
                  </span>
                )}
                {inspectedWatch.movementsUsed && (
                  <span>
                    <strong className="text-sand/60 font-normal">MVMT:</strong> {inspectedWatch.movementsUsed}
                  </span>
                )}
                {inspectedWatch.crystal && (
                  <span>
                    <strong className="text-sand/60 font-normal">CRYSTAL:</strong> {inspectedWatch.crystal}
                  </span>
                )}
              </div>
            )}
            {inspectedWatch.note && (
              <p className="font-body text-[12px] text-sand/90 leading-snug">{inspectedWatch.note}</p>
            )}
            {(inspectedWatch.tags || []).length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {inspectedWatch.tags.map((t) => (
                  <span
                    key={t}
                    className="font-mono text-[9px] text-brass-soft bg-walnut px-1.5 py-0.5 rounded-xs border border-outline-variant/60"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* AI Research Helper Modal (Site Manager) */}
      {!readOnly && (
        <AiResearchHelperModal
          isOpen={aiHelperOpen}
          defaultMode="brand_line"
          allWatches={masterWatches}
          curveMode="calibrated"
          canAddDirectly
          directAddLabel="Add Directly to Chart"
          onLoadIntoCalculator={handleAiLoadIntoEditor}
          onAddDirectly={handleAiAddDirectly}
          onClose={() => setAiHelperOpen(false)}
        />
      )}

      {/* Add / Edit Watch Modal (Manager only) */}
      {!readOnly && watchModal && (
        <WatchEditorModal
          mode={watchModal.mode}
          initialWatch={editingWatch}
          lanes={lanes}
          onSave={handleSaveWatch}
          onDelete={handleDeleteWatch}
          onClose={() => setWatchModal(null)}
        />
      )}

      {/* Customize Lanes Modal (Manager only) */}
      {!readOnly && lanesModalOpen && (
        <CustomizeLanesModal
          lanes={lanes}
          onSave={handleSaveLanes}
          onResetLanes={() => showNotice('Lanes reset to defaults — click Save Lanes to apply.')}
          onClose={() => setLanesModalOpen(false)}
        />
      )}
    </div>
  );
};
