import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  RUBRIC_COMPONENTS,
  CLASS_META,
  clampNum,
  computeRubricExecutionScore,
  getCurveParams,
  evaluateWatchValue,
  enrichWatchesWithEngine,
  suggestClassId,
  getClassAverageRubric,
  findNearestClassPeers,
  getStructuralClassName,
  classIdToLaneId,
  formatPriceCompact,
  buildDerivedTags,
} from '../../utils/watchEngine.js';

const inputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-body text-[12px] text-parchment placeholder:text-sand/45 focus:border-burnished-brass outline-none';
const monoInputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2 py-1 font-mono text-[11px] text-parchment placeholder:text-sand/45 focus:border-burnished-brass outline-none';
const labelCls = 'block font-mono text-[9.5px] text-sand tracking-wider uppercase mb-0.5';

const MINI_W = 540;
const MINI_H = 250;
const MPAD = { left: 40, right: 18, top: 18, bottom: 32 };
const MPLOT_W = MINI_W - MPAD.left - MPAD.right;
const MPLOT_H = MINI_H - MPAD.top - MPAD.bottom;
const LOG_MIN = Math.log10(10);
const LOG_MAX = Math.log10(1000000);
const MX_TICKS = [
  { p: 10, label: '$10' },
  { p: 100, label: '$100' },
  { p: 1000, label: '$1k' },
  { p: 10000, label: '$10k' },
  { p: 100000, label: '$100k' },
  { p: 1000000, label: '$1M' },
];

const xMini = (price) => {
  const p = Math.max(10, Math.min(1000000, Number(price) || 10));
  return MPAD.left + ((Math.log10(p) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * MPLOT_W;
};

const yMini = (exec) => {
  const e = clampNum(exec, 0, 100);
  return MPAD.top + (1 - e / 100) * MPLOT_H;
};

const DEFAULT_CALC_STATE = () => ({
  editingId: null,
  brandLine: '',
  streetPrice: 650,
  caseBuild: '316L Stainless Steel',
  movementOrigin: 'Japan',
  movementType: 'Automatic',
  movementsUsed: '',
  crystal: 'Sapphire',
  classId: 5,
  outlier: false,
  group: 'Major',
  brandOrigin: '',
  comments: '',
  rubric: { ...CLASS_META[5].defaultRubric },
  manualExecOverride: '',
});

export const WatchCalculatorView = ({
  allWatches = [],
  initialWatch = null,
  curveMode = 'calibrated',
  onCurveModeChange,
  onSaveWatch,
  onDeleteUserWatch = null,
  onOpenAiHelper,
  saveLabel = 'Pin to My Chart',
  isUserWatchEditable = false,
}) => {
  const [form, setForm] = useState(() => DEFAULT_CALC_STATE());
  const [manualClassLocked, setManualClassLocked] = useState(false);

  // Load watch into calculator when passed from Curve or AI Research Helper
  useEffect(() => {
    if (!initialWatch) return;
    const cid = Math.round(clampNum(initialWatch.classId || 5, 1, 7));
    const defaultRub = getClassAverageRubric(cid, allWatches);
    const hasRub = initialWatch.rubricScores && typeof initialWatch.rubricScores === 'object';
    const nextRub = hasRub ? { ...defaultRub, ...initialWatch.rubricScores } : defaultRub;
    const price = Math.max(
      1,
      Math.round(Number(initialWatch.typicalPrice || initialWatch.priceLow || 650))
    );
    setForm({
      editingId: initialWatch.entryType === 'specific_watch' ? initialWatch.id : null,
      brandLine: initialWatch.brandLine || initialWatch.name || '',
      streetPrice: price,
      caseBuild: initialWatch.caseBuild || '316L Stainless Steel',
      movementOrigin: initialWatch.movementOrigin || 'Japan',
      movementType: initialWatch.movementType || 'Automatic',
      movementsUsed: initialWatch.movementsUsed || '',
      crystal: initialWatch.crystal || 'Sapphire',
      classId: cid,
      outlier: Boolean(initialWatch.outlier ?? initialWatch.isOutlier),
      group: initialWatch.group || 'Major',
      brandOrigin: initialWatch.brandOrigin || initialWatch.origin || '',
      comments: initialWatch.comments || initialWatch.note || '',
      rubric: nextRub,
      manualExecOverride: hasRub ? '' : String(initialWatch.executionScore ?? initialWatch.score ?? ''),
    });
    setManualClassLocked(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWatch]);

  const rubricExecScore = useMemo(() => computeRubricExecutionScore(form.rubric), [form.rubric]);
  const effectiveExec = useMemo(() => {
    const ov = String(form.manualExecOverride ?? '').trim();
    if (ov !== '' && Number.isFinite(Number(ov))) {
      return Math.round(clampNum(ov, 0, 100));
    }
    return rubricExecScore;
  }, [form.manualExecOverride, rubricExecScore]);

  // Auto-suggest structural class when case/origin/type change (unless manually overridden)
  useEffect(() => {
    if (manualClassLocked) return;
    const { classId, suggestedOutlier } = suggestClassId({
      caseBuild: form.caseBuild,
      movementType: form.movementType,
      movementOrigin: form.movementOrigin,
      executionScore: effectiveExec,
    });
    setForm((prev) =>
      prev.classId === classId && prev.outlier === suggestedOutlier
        ? prev
        : { ...prev, classId, outlier: suggestedOutlier }
    );
  }, [form.caseBuild, form.movementType, form.movementOrigin, effectiveExec, manualClassLocked]);

  const { curveParams, watches: enrichedPeers } = useMemo(
    () => enrichWatchesWithEngine(allWatches, curveMode),
    [allWatches, curveMode]
  );

  const safePrice = Math.max(1, Math.round(Number(form.streetPrice) || 100));
  const evaluation = useMemo(
    () =>
      evaluateWatchValue(
        {
          executionScore: effectiveExec,
          priceLow: safePrice,
          priceHigh: safePrice,
          typicalPrice: safePrice,
        },
        curveParams
      ),
    [effectiveExec, safePrice, curveParams]
  );

  const classPeers = useMemo(
    () => enrichedPeers.filter((w) => w.classId === form.classId),
    [enrichedPeers, form.classId]
  );

  const nearestPeers = useMemo(
    () =>
      findNearestClassPeers(
        {
          id: form.editingId || '__calc__',
          classId: form.classId,
          executionScore: effectiveExec,
          typicalPrice: safePrice,
        },
        enrichedPeers,
        3
      ),
    [form.editingId, form.classId, effectiveExec, safePrice, enrichedPeers]
  );

  // Curve line + above/below tint paths for mini-chart
  const { curveLinePath, abovePoly, belowPoly } = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 50; i++) {
      const logP = LOG_MIN + (i / 50) * (LOG_MAX - LOG_MIN);
      const p = Math.pow(10, logP);
      const exp = clampNum(curveParams.slope * logP + curveParams.intercept, 0, 100);
      pts.push({ x: xMini(p), y: yMini(exp) });
    }
    const line = pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const topY = MPAD.top;
    const botY = MPAD.top + MPLOT_H;
    const above = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${topY} L ${pts[0].x.toFixed(1)} ${topY} Z`;
    const below = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${botY} L ${pts[0].x.toFixed(1)} ${botY} Z`;
    return { curveLinePath: line, abovePoly: above, belowPoly: below };
  }, [curveParams]);

  const handleLoadClassAverage = () => {
    const avgRubric = getClassAverageRubric(form.classId, allWatches);
    setForm((prev) => ({
      ...prev,
      rubric: avgRubric,
      manualExecOverride: '',
    }));
  };

  const handleSave = () => {
    const trimmedName = form.brandLine.trim() || `Calculated Watch ($${safePrice})`;
    const cid = Math.round(clampNum(form.classId, 1, 7));
    const entry = {
      id: form.editingId || `user-${Date.now()}`,
      entryType: 'specific_watch',
      classId: cid,
      laneId: classIdToLaneId(cid),
      structuralClass: getStructuralClassName(cid),
      outlier: Boolean(form.outlier),
      isOutlier: Boolean(form.outlier),
      brandLine: trimmedName,
      name: trimmedName,
      brandOrigin: form.brandOrigin.trim(),
      origin: form.brandOrigin.trim(),
      group: form.group || 'Major',
      caseBuild: form.caseBuild.trim(),
      movementType: form.movementType.trim(),
      movementOrigin: form.movementOrigin,
      movementsUsed: form.movementsUsed.trim() || 'Unspecified',
      crystal: form.crystal.trim(),
      priceLow: safePrice,
      priceHigh: safePrice,
      typicalPrice: safePrice,
      priceDisplay: `~$${safePrice.toLocaleString('en-US')}`,
      comments: form.comments.trim(),
      note: form.comments.trim(),
      rubricScores: { ...form.rubric },
      executionScore: effectiveExec,
      score: effectiveExec,
      classScore: Math.max(1.0, Math.min(10.0, Math.round((effectiveExec / 10) * 10) / 10)),
      tags: buildDerivedTags(form.group, form.movementType, form.outlier, 'specific_watch'),
    };
    onSaveWatch?.(entry);
    setForm((prev) => ({ ...prev, editingId: entry.id, brandLine: trimmedName }));
  };

  const targetX = xMini(safePrice);
  const targetY = yMini(effectiveExec);
  const deltaSign = evaluation.valueDelta >= 0 ? '+' : '';
  const canDeleteCurrent = Boolean(
    form.editingId && isUserWatchEditable && onDeleteUserWatch && form.editingId.startsWith('user-')
  );

  return (
    <section
      aria-label="Specific Watch Value Calculator"
      className="flex-1 min-h-0 flex flex-col lg:flex-row gap-gutter-md overflow-hidden"
    >
      {/* Left Panel (~48%): Inputs & 7-Component Rubric */}
      <div className="w-full lg:w-[48%] bg-walnut border border-outline-variant/70 rounded-sm flex flex-col min-h-0 overflow-hidden">
        <div className="shrink-0 px-gutter-md py-2 bg-espresso/80 border-b border-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10.5px] text-burnished-brass tracking-wider uppercase">
            Specific Watch Calculator
          </span>
          <div className="flex items-center gap-1.5">
            {onOpenAiHelper && (
              <button
                type="button"
                onClick={onOpenAiHelper}
                className="px-2 py-1 rounded-xs border border-burnished-brass/60 bg-burnished-brass/10 text-brass-soft hover:bg-burnished-brass/20 font-mono text-[10px] inline-flex items-center gap-1 transition-colors"
              >
                <Sparkles size={11} />
                <span>AI Research</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadClassAverage}
              className="px-2 py-1 rounded-xs border border-outline-variant bg-espresso text-sand hover:text-parchment hover:border-burnished-brass font-mono text-[10px] transition-colors"
            >
              Load Class Avg
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(DEFAULT_CALC_STATE());
                setManualClassLocked(false);
              }}
              className="px-2 py-1 rounded-xs border border-outline-variant bg-espresso text-sand hover:text-parchment font-mono text-[10px] inline-flex items-center gap-1"
              title="Reset calculator"
            >
              <RotateCcw size={11} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-md flex flex-col gap-2.5">
          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-7">
              <label htmlFor="calc-name" className={labelCls}>
                Watch Name / Reference
              </label>
              <input
                id="calc-name"
                type="text"
                value={form.brandLine}
                onChange={(e) => setForm((p) => ({ ...p, brandLine: e.target.value }))}
                placeholder="e.g., Seiko Alpinist SPB121"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="calc-price" className={labelCls}>
                Street Price (USD)
              </label>
              <input
                id="calc-price"
                type="number"
                min={1}
                step={10}
                value={form.streetPrice}
                onChange={(e) => setForm((p) => ({ ...p, streetPrice: e.target.value }))}
                className={monoInputCls}
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="calc-class" className={labelCls}>
                Structural Class {manualClassLocked ? '(Manual)' : '(Auto)'}
              </label>
              <select
                id="calc-class"
                value={form.classId}
                onChange={(e) => {
                  const nextId = Number(e.target.value);
                  setManualClassLocked(true);
                  setForm((p) => ({ ...p, classId: nextId }));
                }}
                className={monoInputCls}
              >
                {Object.values(CLASS_META).map((m) => (
                  <option key={m.classId} value={m.classId}>
                    {m.classId} · {m.structuralClass}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="calc-case" className={labelCls}>
                Case Material
              </label>
              <input
                id="calc-case"
                type="text"
                value={form.caseBuild}
                onChange={(e) => setForm((p) => ({ ...p, caseBuild: e.target.value }))}
                placeholder="316L Stainless Steel"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="calc-crystal" className={labelCls}>
                Crystal
              </label>
              <select
                id="calc-crystal"
                value={form.crystal}
                onChange={(e) => setForm((p) => ({ ...p, crystal: e.target.value }))}
                className={inputCls}
              >
                <option value="Sapphire">Sapphire</option>
                <option value="Sapphire + AR">Sapphire + AR</option>
                <option value="Hardlex">Hardlex</option>
                <option value="Mineral">Mineral</option>
                <option value="Acrylic">Acrylic</option>
                <option value="Flame Fusion">Flame Fusion</option>
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="calc-morigin" className={labelCls}>
                Movement Origin
              </label>
              <select
                id="calc-morigin"
                value={form.movementOrigin}
                onChange={(e) => setForm((p) => ({ ...p, movementOrigin: e.target.value }))}
                className={inputCls}
              >
                <option value="Japan">Japan</option>
                <option value="Swiss">Swiss</option>
                <option value="China">China</option>
                <option value="German">German</option>
                <option value="Varies">Varies</option>
              </select>
            </div>
            <div className="sm:col-span-5">
              <label htmlFor="calc-mtype" className={labelCls}>
                Movement Type
              </label>
              <select
                id="calc-mtype"
                value={form.movementType}
                onChange={(e) => setForm((p) => ({ ...p, movementType: e.target.value }))}
                className={inputCls}
              >
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
                <option value="Spring Drive">Spring Drive</option>
                <option value="Quartz">Quartz</option>
                <option value="Solar Quartz">Solar Quartz</option>
                <option value="Quartz (High-Accuracy)">Quartz (HAQ)</option>
                <option value="Quartz (Swiss)">Quartz (Swiss)</option>
              </select>
            </div>
            <div className="sm:col-span-3 flex items-end pb-1">
              <label className="inline-flex items-center gap-1.5 font-mono text-[10px] text-amber-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.outlier}
                  onChange={(e) => setForm((p) => ({ ...p, outlier: e.target.checked }))}
                  className="accent-amber-400"
                />
                <span>◆ Outlier</span>
              </label>
            </div>
          </div>

          {/* 7-Component Weighted Rubric */}
          <div className="border-t border-outline-variant/60 pt-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
                Execution Rubric (Weighted = {rubricExecScore})
              </span>
              <div className="flex items-center gap-1.5">
                <label htmlFor="calc-exec-override" className="font-mono text-[9.5px] text-sand">
                  Override:
                </label>
                <input
                  id="calc-exec-override"
                  type="number"
                  min={0}
                  max={100}
                  placeholder="Auto"
                  value={form.manualExecOverride}
                  onChange={(e) => setForm((p) => ({ ...p, manualExecOverride: e.target.value }))}
                  className="w-14 bg-espresso border border-outline-variant rounded-xs px-1.5 py-0.5 font-mono text-[10.5px] text-parchment text-center focus:border-burnished-brass outline-none"
                />
              </div>
            </div>

            {RUBRIC_COMPONENTS.map((comp) => {
              const val = form.rubric[comp.key] ?? 50;
              return (
                <div
                  key={comp.key}
                  title={comp.desc}
                  className="grid grid-cols-12 items-center gap-2"
                >
                  <div className="col-span-4 flex items-center justify-between gap-1 min-w-0">
                    <span className="font-body text-[11.5px] text-parchment truncate">
                      {comp.label}
                    </span>
                    <span className="font-mono text-[9.5px] text-sand/75 shrink-0">
                      {comp.weightLabel}
                    </span>
                  </div>
                  <div className="col-span-6 flex items-center">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={val}
                      aria-label={`${comp.label} slider`}
                      onChange={(e) => {
                        const nextVal = Math.round(clampNum(e.target.value, 0, 100));
                        setForm((p) => ({
                          ...p,
                          manualExecOverride: '',
                          rubric: { ...p.rubric, [comp.key]: nextVal },
                        }));
                      }}
                      className="atelier-slider w-full"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={val}
                      aria-label={`${comp.label} score`}
                      onChange={(e) => {
                        const nextVal = Math.round(clampNum(e.target.value, 0, 100));
                        setForm((p) => ({
                          ...p,
                          manualExecOverride: '',
                          rubric: { ...p.rubric, [comp.key]: nextVal },
                        }));
                      }}
                      className="w-full bg-espresso border border-outline-variant rounded-xs px-1 py-0.5 font-mono text-[10.5px] text-parchment text-center focus:border-burnished-brass outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 px-gutter-md py-2 bg-espresso/80 border-t border-outline-variant/60 flex items-center justify-between gap-2">
          {canDeleteCurrent ? (
            <button
              type="button"
              onClick={() => {
                onDeleteUserWatch(form.editingId);
                setForm(DEFAULT_CALC_STATE());
                setManualClassLocked(false);
              }}
              className="px-2.5 py-1 rounded-sm border border-rose-900/70 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 font-label text-label-sm inline-flex items-center gap-1"
            >
              <Trash2 size={12} />
              <span>Delete Pin</span>
            </button>
          ) : (
            <span className="font-mono text-[9.5px] text-sand/75">
              Saved locally to your browser
            </span>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="px-3.5 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
          >
            <Save size={13} />
            <span>{saveLabel}</span>
          </button>
        </div>
      </div>

      {/* Right Panel (~52%): 5 KPIs, Live Mini-Graph, Nearest Peers */}
      <div className="w-full lg:w-[52%] flex flex-col gap-gutter-sm min-h-0 overflow-hidden">
        {/* 5-KPI Strip */}
        <div className="shrink-0 grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          <div className="bg-espresso border border-outline-variant/70 rounded-sm px-2.5 py-2">
            <span className="font-mono text-[9px] text-sand tracking-wider block">EXECUTION</span>
            <span className="font-mono text-[15px] text-parchment font-medium">
              {effectiveExec}
            </span>
          </div>
          <div className="bg-espresso border border-outline-variant/70 rounded-sm px-2.5 py-2 min-w-0">
            <span className="font-mono text-[9px] text-sand tracking-wider block">CLASS</span>
            <span className="font-mono text-[11px] text-parchment truncate block mt-0.5">
              C{form.classId} · {getStructuralClassName(form.classId).replace(/^SS – /, '')}
            </span>
          </div>
          <div className="bg-espresso border border-outline-variant/70 rounded-sm px-2.5 py-2">
            <span className="font-mono text-[9px] text-sand tracking-wider block">EXPECTED</span>
            <span className="font-mono text-[15px] text-sand">
              {evaluation.expectedExecution.toFixed(1)}
            </span>
          </div>
          <div
            className={`border rounded-sm px-2.5 py-2 ${
              evaluation.valueDelta >= 0
                ? 'bg-emerald-950/35 border-emerald-700/60'
                : 'bg-rose-950/35 border-rose-700/60'
            }`}
          >
            <span className="font-mono text-[9px] text-sand tracking-wider block">VALUE DELTA</span>
            <span
              className={`font-mono text-[15px] font-medium ${
                evaluation.valueDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {deltaSign}
              {evaluation.valueDelta.toFixed(1)}
            </span>
          </div>
          <div className="bg-burnished-brass/10 border border-burnished-brass/60 rounded-sm px-2.5 py-2">
            <span className="font-mono text-[9px] text-brass-soft tracking-wider block">RATING</span>
            <span className="font-mono text-[15px] text-burnished-brass font-medium">
              {evaluation.valueRating.toFixed(1)}
              <span className="text-[10px] text-sand">/10</span>
            </span>
          </div>
        </div>

        {/* Live Value Curve Mini-Chart */}
        <div className="flex-1 min-h-0 bg-espresso border border-outline-variant/70 rounded-sm p-2.5 flex flex-col gap-1">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] text-sand tracking-wider uppercase">
              Live Position vs. Market Value Curve ({curveParams.mode === 'ols' ? 'Live OLS Fit' : 'Calibrated v3'})
            </span>
            {onCurveModeChange && (
              <div className="inline-flex bg-walnut border border-outline-variant rounded-xs p-0.5">
                <button
                  type="button"
                  onClick={() => onCurveModeChange('calibrated')}
                  className={`px-2 py-0.5 rounded-xs font-mono text-[9px] transition-colors ${
                    curveMode === 'calibrated'
                      ? 'bg-burnished-brass text-on-burnished-brass'
                      : 'text-sand hover:text-parchment'
                  }`}
                >
                  Calibrated v3
                </button>
                <button
                  type="button"
                  onClick={() => onCurveModeChange('ols')}
                  className={`px-2 py-0.5 rounded-xs font-mono text-[9px] transition-colors ${
                    curveMode === 'ols'
                      ? 'bg-burnished-brass text-on-burnished-brass'
                      : 'text-sand hover:text-parchment'
                  }`}
                >
                  Live OLS
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${MINI_W} ${MINI_H}`}
              className="w-full h-full max-h-full select-none"
              preserveAspectRatio="xMidYMid meet"
            >
              {/* Above/Below tint */}
              <path d={abovePoly} fill="rgba(52,211,153,0.06)" />
              <path d={belowPoly} fill="rgba(251,113,133,0.05)" />

              {/* Gridlines */}
              {[0, 25, 50, 75, 100].map((t) => (
                <g key={t}>
                  <line
                    x1={MPAD.left}
                    x2={MINI_W - MPAD.right}
                    y1={yMini(t)}
                    y2={yMini(t)}
                    stroke="#372F22"
                    strokeWidth="0.8"
                  />
                  <text
                    x={MPAD.left - 6}
                    y={yMini(t) + 3}
                    textAnchor="end"
                    fill="#B5ABA0"
                    fontSize="9"
                    fontFamily="'Red Hat Mono', monospace"
                  >
                    {t}
                  </text>
                </g>
              ))}
              {MX_TICKS.map((tk) => (
                <g key={tk.p}>
                  <line
                    x1={xMini(tk.p)}
                    x2={xMini(tk.p)}
                    y1={MPAD.top}
                    y2={MPAD.top + MPLOT_H}
                    stroke="#372F22"
                    strokeWidth="0.8"
                  />
                  <text
                    x={xMini(tk.p)}
                    y={MINI_H - 12}
                    textAnchor="middle"
                    fill="#B5ABA0"
                    fontSize="9"
                    fontFamily="'Red Hat Mono', monospace"
                  >
                    {tk.label}
                  </text>
                </g>
              ))}

              {/* Market Value Curve */}
              <path
                d={curveLinePath}
                fill="none"
                stroke="#C89B3C"
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />

              {/* Class Peers */}
              {classPeers.map((w) => (
                <circle
                  key={w.id}
                  cx={xMini(w.typicalPrice)}
                  cy={yMini(w.executionScore)}
                  r="3"
                  fill={w.valueDelta >= 0 ? '#6EE7B7' : '#FDA4AF'}
                  fillOpacity="0.65"
                >
                  <title>{`${w.brandLine} — ${formatPriceCompact(w.typicalPrice)} · EXEC ${w.executionScore}`}</title>
                </circle>
              ))}

              {/* Pulsing Target Watch Pin */}
              <g pointerEvents="none">
                <circle cx={targetX} cy={targetY} r="10" fill="rgba(200,155,60,0.22)">
                  <animate
                    attributeName="r"
                    values="7;15;7"
                    dur="2s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.9;0.2;0.9"
                    dur="2s"
                    repeatCount="indefinite"
                  />
                </circle>
                <circle
                  cx={targetX}
                  cy={targetY}
                  r="5"
                  fill="#C89B3C"
                  stroke="#161210"
                  strokeWidth="1.5"
                />
              </g>

              <rect
                x={MPAD.left}
                y={MPAD.top}
                width={MPLOT_W}
                height={MPLOT_H}
                fill="none"
                stroke="#372F22"
              />
            </svg>
          </div>
        </div>

        {/* Nearest Class Peers (3 rows) */}
        <div className="shrink-0 bg-walnut border border-outline-variant/70 rounded-sm overflow-hidden">
          <div className="px-3 py-1.5 bg-espresso/75 border-b border-outline-variant/60 flex items-center justify-between">
            <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
              Nearest Class Peers (Class {form.classId})
            </span>
            <span className="font-mono text-[9px] text-sand">{evaluation.valueTier}</span>
          </div>
          <div className="divide-y divide-outline-variant/50">
            {nearestPeers.map((p) => (
              <div
                key={p.id}
                className="px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[10.5px]"
              >
                <span className="font-body text-[12px] text-parchment truncate min-w-0 flex-1">
                  {p.outlier ? '◆ ' : ''}
                  {p.brandLine}
                </span>
                <span className="text-sand shrink-0">{formatPriceCompact(p.typicalPrice)}</span>
                <span className="text-parchment shrink-0 w-10 text-right">E {p.executionScore}</span>
                <span
                  className={`shrink-0 w-12 text-right ${
                    p.valueDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {p.valueDelta >= 0 ? '+' : ''}
                  {p.valueDelta.toFixed(1)}
                </span>
                <span className="text-burnished-brass shrink-0 w-9 text-right">
                  {p.valueRating.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
