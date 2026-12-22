import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  Sparkles,
  Calculator,
  TrendingUp,
  Download,
  Image as ImageIcon,
  FileSpreadsheet,
} from 'lucide-react';
import {
  sanitizeChartState,
  exportChartJson,
  exportWatchChartPng,
  enrichWatchesWithEngine,
  exportWatchesToCsv,
  clampNum,
  laneIdToClassId,
  formatPriceCompact,
  formatPriceApprox,
} from '../../utils/watchClassChartStore.js';
import { WatchCalculatorView } from './WatchCalculatorView.jsx';
import { AiResearchHelperModal } from './AiResearchHelperModal.jsx';

const SVG_W = 760;
const SVG_H = 420;
const PAD = { left: 50, right: 26, top: 22, bottom: 44 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

const MIN_PRICE_DOMAIN = 10;
const MAX_PRICE_DOMAIN = 1000000;
const LOG_MIN = Math.log10(MIN_PRICE_DOMAIN);
const LOG_MAX = Math.log10(MAX_PRICE_DOMAIN);

const X_TICKS = [
  { price: 10, label: '$10' },
  { price: 50, label: '$50' },
  { price: 200, label: '$200' },
  { price: 1000, label: '$1k' },
  { price: 5000, label: '$5k' },
  { price: 25000, label: '$25k' },
  { price: 100000, label: '$100k' },
  { price: 500000, label: '$500k' },
];

const Y_TICKS = [0, 20, 40, 60, 80, 100];

function xForPrice(price) {
  const p = Math.max(MIN_PRICE_DOMAIN, Math.min(MAX_PRICE_DOMAIN, Number(price) || 10));
  return PAD.left + ((Math.log10(p) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * PLOT_W;
}

function yForExec(exec) {
  const e = clampNum(exec, 0, 100);
  return PAD.top + (1 - e / 100) * PLOT_H;
}

export const WatchValueView = ({
  chartData = null,
  userWatches = [],
  highlightedWatchId = null,
  onSelectWatch = null,
  onJumpToClasses = null,
  onSaveUserWatch = null,
  onDeleteUserWatch = null,
}) => {
  const baseState = useMemo(() => sanitizeChartState(chartData), [chartData]);
  const [subView, setSubView] = useState('curve'); // 'curve' | 'calculator'
  const [curveMode, setCurveMode] = useState('calibrated'); // 'calibrated' | 'ols'
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [entryFilter, setEntryFilter] = useState('all'); // 'all' | 'brand_line' | 'specific_watch'
  const [showOutliers, setShowOutliers] = useState(true);
  const [calcInitialWatch, setCalcInitialWatch] = useState(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const noticeTimerRef = useRef(null);

  const showNotice = (msg) => {
    setNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(''), 3200);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const combinedRawWatches = useMemo(
    () => [...baseState.watches, ...(Array.isArray(userWatches) ? userWatches : [])],
    [baseState.watches, userWatches]
  );

  const { curveParams, watches: enrichedWatches } = useMemo(
    () => enrichWatchesWithEngine(combinedRawWatches, curveMode),
    [combinedRawWatches, curveMode]
  );

  const laneMap = useMemo(
    () => new Map(baseState.lanes.map((l) => [l.id, l])),
    [baseState.lanes]
  );

  const filteredWatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedWatches
      .filter((w) => {
        if (classFilter !== 'all' && w.classId !== Number(classFilter)) return false;
        if (entryFilter !== 'all' && w.entryType !== entryFilter) return false;
        if (!showOutliers && w.outlier) return false;
        if (!q) return true;
        return (
          w.brandLine.toLowerCase().includes(q) ||
          (w.structuralClass || '').toLowerCase().includes(q) ||
          (w.group || '').toLowerCase().includes(q) ||
          (w.comments || '').toLowerCase().includes(q) ||
          (w.brandOrigin || '').toLowerCase().includes(q) ||
          (w.movementsUsed || '').toLowerCase().includes(q) ||
          (w.caseBuild || '').toLowerCase().includes(q) ||
          (w.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.typicalPrice - b.typicalPrice || b.executionScore - a.executionScore);
  }, [enrichedWatches, searchQuery, classFilter, entryFilter, showOutliers]);

  const [activeId, setActiveId] = useState(
    () => highlightedWatchId || enrichedWatches[0]?.id || null
  );

  useEffect(() => {
    if (highlightedWatchId && enrichedWatches.some((w) => w.id === highlightedWatchId)) {
      setActiveId(highlightedWatchId);
      setSubView('curve');
      setSearchQuery('');
      setClassFilter('all');
      setEntryFilter('all');
      setShowOutliers(true);
    }
  }, [highlightedWatchId, enrichedWatches]);

  const navList = filteredWatches.length ? filteredWatches : enrichedWatches;
  const activeIdx = Math.max(
    0,
    navList.findIndex((w) => w.id === activeId)
  );
  const activeItem = navList[activeIdx] || null;
  const showAllLabels = filteredWatches.length <= 12;

  const handleSelect = (id) => {
    setActiveId(id);
    onSelectWatch?.(id);
  };

  // Market value curve + shaded High Value (green) & Prestige/Markup (red) polygons
  const { curvePath, abovePoly, belowPoly, curveLabelPos } = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const logP = LOG_MIN + (i / 60) * (LOG_MAX - LOG_MIN);
      const p = Math.pow(10, logP);
      const exp = clampNum(curveParams.slope * logP + curveParams.intercept, 0, 100);
      pts.push({ x: xForPrice(p), y: yForExec(exp) });
    }
    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const topY = PAD.top;
    const botY = PAD.top + PLOT_H;
    const above = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${topY} L ${pts[0].x.toFixed(1)} ${topY} Z`;
    const below = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${botY} L ${pts[0].x.toFixed(1)} ${botY} Z`;
    const midPt = pts[Math.floor(pts.length * 0.44)];
    return { curvePath: line, abovePoly: above, belowPoly: below, curveLabelPos: midPt };
  }, [curveParams]);

  const handleOpenInCalculator = (watch) => {
    setCalcInitialWatch(watch);
    setSubView('calculator');
  };

  const handleSaveFromCalculator = (entry) => {
    onSaveUserWatch?.(entry);
    setActiveId(entry.id);
    showNotice(`Pinned "${entry.brandLine}" locally.`);
  };

  const handleAiAddDirectly = (items) => {
    items.forEach((it) => {
      const userEntry = {
        ...it,
        id: it.id.startsWith('user-') ? it.id : `user-${it.id}`,
        entryType: 'specific_watch',
      };
      onSaveUserWatch?.(userEntry);
      setActiveId(userEntry.id);
    });
    showNotice(`Pinned ${items.length} watch${items.length === 1 ? '' : 'es'} locally.`);
    setSubView('curve');
  };

  const handleExportPng = () => {
    exportWatchChartPng({
      lanes: baseState.lanes,
      watches: filteredWatches,
    });
    showNotice('Exported watch-class-execution-chart.png.');
  };

  const handleExportCsv = () => {
    exportWatchesToCsv(filteredWatches, 'grand_watch_brand_database-v3.csv');
    showNotice('Exported grand_watch_brand_database-v3.csv.');
  };

  const handleExportJson = () => {
    exportChartJson({
      lanes: baseState.lanes,
      watches: filteredWatches,
    });
    showNotice('Exported watch-class-execution-chart.json.');
  };

  const getMarkerInfo = (w) => {
    const isSpecific = w.entryType === 'specific_watch';
    const isOutlier = Boolean(w.outlier);
    const fill = isSpecific
      ? '#34D399'
      : isOutlier
      ? '#F59E0B'
      : w.valueDelta >= 0
      ? '#C89B3C'
      : '#FB7185';
    return { isSpecific, isOutlier, fill };
  };

  const getEyebrow = (item) => {
    if (!item) return '';
    const sign = item.valueDelta >= 0 ? '+' : '';
    const pos =
      Math.abs(item.valueDelta) < 1.0
        ? 'ON THE CURVE'
        : item.valueDelta > 0
        ? 'ABOVE CURVE'
        : 'BELOW CURVE';
    return `${item.valueTier.toUpperCase()} · ${sign}${item.valueDelta.toFixed(1)} ${pos}`;
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-gutter-sm overflow-hidden">
      {/* Compact Sub-View Switcher & AI Research Bar */}
      <div className="shrink-0 bg-walnut/90 border border-outline-variant/70 rounded-sm px-gutter-md py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-espresso border border-outline-variant rounded-sm p-0.5">
            <button
              type="button"
              onClick={() => setSubView('curve')}
              className={`px-2.5 py-1 rounded-xs font-label text-label-sm inline-flex items-center gap-1.5 transition-colors ${
                subView === 'curve'
                  ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                  : 'text-sand hover:text-parchment border border-transparent'
              }`}
            >
              <TrendingUp size={13} />
              <span>Market Value Curve</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView('calculator')}
              className={`px-2.5 py-1 rounded-xs font-label text-label-sm inline-flex items-center gap-1.5 transition-colors ${
                subView === 'calculator'
                  ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                  : 'text-sand hover:text-parchment border border-transparent'
              }`}
            >
              <Calculator size={13} />
              <span>Watch Calculator</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="px-2.5 py-1 rounded-sm border border-burnished-brass/60 bg-burnished-brass/10 hover:bg-burnished-brass/20 text-brass-soft font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
          >
            <Sparkles size={13} />
            <span>AI Research Helper</span>
          </button>

          {notice && (
            <span className="font-mono text-[10px] text-emerald-300 whitespace-nowrap">
              ● {notice}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Curve Mode Toggle */}
          <div
            className="inline-flex bg-espresso border border-outline-variant rounded-sm p-0.5"
            title={`y = ${curveParams.slope} × log10(price) ${curveParams.intercept >= 0 ? '+' : ''} ${curveParams.intercept}`}
          >
            <button
              type="button"
              onClick={() => setCurveMode('calibrated')}
              className={`px-2 py-0.5 rounded-xs font-mono text-[10px] transition-colors ${
                curveMode === 'calibrated'
                  ? 'bg-burnished-brass text-on-burnished-brass'
                  : 'text-sand hover:text-parchment'
              }`}
            >
              Calibrated v3
            </button>
            <button
              type="button"
              onClick={() => setCurveMode('ols')}
              className={`px-2 py-0.5 rounded-xs font-mono text-[10px] transition-colors ${
                curveMode === 'ols'
                  ? 'bg-burnished-brass text-on-burnished-brass'
                  : 'text-sand hover:text-parchment'
              }`}
            >
              Live OLS Fit
            </button>
          </div>

          {subView === 'curve' && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-2 py-1 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-parchment font-mono text-[10px] inline-flex items-center gap-1"
                title="Export CSV"
              >
                <FileSpreadsheet size={12} /> CSV
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2 py-1 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-parchment font-mono text-[10px] inline-flex items-center gap-1"
                title="Export JSON"
              >
                <Download size={12} /> JSON
              </button>
              <button
                type="button"
                onClick={handleExportPng}
                className="px-2 py-1 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-parchment font-mono text-[10px] inline-flex items-center gap-1"
                title="Export PNG"
              >
                <ImageIcon size={12} /> PNG
              </button>
            </>
          )}
        </div>
      </div>

      {subView === 'calculator' ? (
        <WatchCalculatorView
          allWatches={combinedRawWatches}
          initialWatch={calcInitialWatch}
          curveMode={curveMode}
          onCurveModeChange={setCurveMode}
          onSaveWatch={handleSaveFromCalculator}
          onDeleteUserWatch={(id) => {
            onDeleteUserWatch?.(id);
            showNotice('Removed local watch pin.');
          }}
          onOpenAiHelper={() => setAiModalOpen(true)}
          saveLabel="Pin to My Chart"
          isUserWatchEditable
        />
      ) : (
        <section
          aria-label="Market Value Curve Scatter Plot"
          className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-md items-stretch overflow-hidden"
        >
          {/* Left Column (~62%): Interactive Log-Scale Scatter Plot */}
          <div className="w-full md:w-[62%] bg-espresso border border-outline-variant/60 rounded p-gutter-sm flex flex-col justify-between gap-1.5 min-h-0">
            {/* Compact Filter Row */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-outline-variant/50">
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="relative flex items-center w-36 sm:w-44">
                  <Search size={12} className="absolute left-2 text-sand pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${enrichedWatches.length}...`}
                    aria-label="Search value curve"
                    className="w-full bg-walnut/80 border border-outline-variant rounded-sm pl-6 pr-5 py-1 font-body text-[11.5px] text-parchment placeholder:text-sand/50 focus:border-burnished-brass outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-1.5 text-sand hover:text-parchment"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>

                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  aria-label="Filter by class"
                  className="bg-walnut/80 border border-outline-variant rounded-sm px-2 py-1 font-mono text-[10px] text-parchment focus:border-burnished-brass outline-none max-w-[150px]"
                >
                  <option value="all">All Classes (1–7)</option>
                  {[...baseState.lanes].reverse().map((l) => {
                    const cid = l.classId || laneIdToClassId(l.id);
                    return (
                      <option key={l.id} value={String(cid)}>
                        C{cid} · {l.name}
                      </option>
                    );
                  })}
                </select>

                <div className="inline-flex bg-walnut/60 border border-outline-variant rounded-xs p-0.5 font-mono text-[9.5px]">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'brand_line', label: 'Brands' },
                    { id: 'specific_watch', label: 'Watches' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEntryFilter(opt.id)}
                      className={`px-1.5 py-0.5 rounded-xs transition-colors ${
                        entryFilter === opt.id
                          ? 'bg-burnished-brass/25 text-brass-soft'
                          : 'text-sand hover:text-parchment'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowOutliers((v) => !v)}
                  className={`px-2 py-0.5 rounded-xs border font-mono text-[9.5px] transition-colors ${
                    showOutliers
                      ? 'border-amber-500/60 bg-amber-950/35 text-amber-300'
                      : 'border-outline-variant bg-walnut/40 text-sand/70 line-through'
                  }`}
                >
                  ◆ Outliers
                </button>
              </div>

              <span className="font-mono text-[10px] text-sand/80 whitespace-nowrap">
                {filteredWatches.length === enrichedWatches.length
                  ? `${enrichedWatches.length} plotted`
                  : `${filteredWatches.length} / ${enrichedWatches.length}`}
              </span>
            </div>

            {/* SVG Scatter Plot */}
            <div className="flex-1 min-h-0 flex items-center justify-center">
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                role="img"
                aria-label="Log-scale typical price vs execution score scatter plot"
                className="w-full h-full max-h-full select-none"
                preserveAspectRatio="xMidYMid meet"
              >
                {/* Shaded green High Value above curve & red Prestige/Markup below */}
                <path d={abovePoly} fill="rgba(52,211,153,0.065)" />
                <path d={belowPoly} fill="rgba(251,113,133,0.055)" />

                {/* Subtle region tags */}
                <text
                  x={PAD.left + 12}
                  y={PAD.top + 16}
                  fill="#6EE7B7"
                  fillOpacity="0.55"
                  fontSize="9"
                  letterSpacing="1.2"
                  fontFamily="'Red Hat Mono', monospace"
                >
                  HIGH VALUE (ABOVE CURVE)
                </text>
                <text
                  x={SVG_W - PAD.right - 12}
                  y={PAD.top + PLOT_H - 10}
                  textAnchor="end"
                  fill="#FDA4AF"
                  fillOpacity="0.5"
                  fontSize="9"
                  letterSpacing="1.2"
                  fontFamily="'Red Hat Mono', monospace"
                >
                  PRESTIGE / MARKUP (BELOW CURVE)
                </text>

                {/* Horizontal gridlines + Y labels */}
                {Y_TICKS.map((t) => {
                  const y = yForExec(t);
                  return (
                    <g key={`y-${t}`}>
                      <line
                        x1={PAD.left}
                        x2={SVG_W - PAD.right}
                        y1={y}
                        y2={y}
                        stroke="#372F22"
                        strokeWidth="1"
                      />
                      <text
                        x={PAD.left - 10}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#B5ABA0"
                        fontSize="10"
                        fontFamily="'Red Hat Mono', monospace"
                      >
                        {t}
                      </text>
                    </g>
                  );
                })}

                {/* Vertical log-scale gridlines + X labels */}
                {X_TICKS.map((tk) => {
                  const x = xForPrice(tk.price);
                  return (
                    <g key={`x-${tk.price}`}>
                      <line
                        x1={x}
                        x2={x}
                        y1={PAD.top}
                        y2={SVG_H - PAD.bottom}
                        stroke="#372F22"
                        strokeWidth="1"
                      />
                      <text
                        x={x}
                        y={SVG_H - PAD.bottom + 17}
                        textAnchor="middle"
                        fill="#B5ABA0"
                        fontSize="10"
                        fontFamily="'Red Hat Mono', monospace"
                      >
                        {tk.label}
                      </text>
                    </g>
                  );
                })}

                {/* Axis Titles */}
                <text
                  x={PAD.left + PLOT_W / 2}
                  y={SVG_H - 8}
                  textAnchor="middle"
                  fill="#675D4D"
                  fontSize="9.5"
                  letterSpacing="1.3"
                  fontFamily="'Red Hat Mono', monospace"
                >
                  TYPICAL PRICE (USD · LOG SCALE · GEOMETRIC MEAN)
                </text>
                <text
                  x={14}
                  y={PAD.top + PLOT_H / 2}
                  textAnchor="middle"
                  fill="#675D4D"
                  fontSize="9.5"
                  letterSpacing="1.3"
                  fontFamily="'Red Hat Mono', monospace"
                  transform={`rotate(-90 14 ${PAD.top + PLOT_H / 2})`}
                >
                  EXECUTION SCORE (0–100)
                </text>

                {/* Dashed Gold Market Value Curve */}
                <path
                  d={curvePath}
                  fill="none"
                  stroke="#C89B3C"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  strokeOpacity="0.9"
                />
                {curveLabelPos && (
                  <text
                    x={curveLabelPos.x}
                    y={curveLabelPos.y + 15}
                    textAnchor="middle"
                    fill="#DEC394"
                    fillOpacity="0.7"
                    fontSize="8.5"
                    letterSpacing="1"
                    fontFamily="'Red Hat Mono', monospace"
                    style={{ paintOrder: 'stroke', stroke: '#161210', strokeWidth: 3 }}
                  >
                    {`y = ${curveParams.slope}·log₁₀(P) ${curveParams.intercept >= 0 ? '+' : '−'} ${Math.abs(curveParams.intercept)}`}
                  </text>
                )}

                {/* Active crosshairs */}
                {activeItem && filteredWatches.some((w) => w.id === activeItem.id) && (
                  <g pointerEvents="none">
                    <line
                      x1={xForPrice(activeItem.typicalPrice)}
                      x2={xForPrice(activeItem.typicalPrice)}
                      y1={yForExec(activeItem.executionScore)}
                      y2={SVG_H - PAD.bottom}
                      stroke="#C89B3C"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={PAD.left}
                      x2={xForPrice(activeItem.typicalPrice)}
                      y1={yForExec(activeItem.executionScore)}
                      y2={yForExec(activeItem.executionScore)}
                      stroke="#C89B3C"
                      strokeOpacity="0.45"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  </g>
                )}

                <rect
                  x={PAD.left}
                  y={PAD.top}
                  width={PLOT_W}
                  height={PLOT_H}
                  fill="none"
                  stroke="#372F22"
                />

                {/* Inactive Points */}
                {filteredWatches
                  .filter((w) => w.id !== activeItem?.id)
                  .map((w) => {
                    const x = xForPrice(w.typicalPrice);
                    const y = yForExec(w.executionScore);
                    const { isSpecific, isOutlier, fill } = getMarkerInfo(w);
                    const nearRight = x > SVG_W - PAD.right - 130;
                    const dy = y < PAD.top + 26 ? 16 : -10;
                    return (
                      <g
                        key={w.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${w.brandLine}: ${formatPriceCompact(w.typicalPrice)}, execution ${w.executionScore}, delta ${w.valueDelta}`}
                        onMouseEnter={() => handleSelect(w.id)}
                        onClick={() => handleOpenInCalculator(w)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelect(w.id);
                          }
                        }}
                        className="cursor-pointer focus:outline-none"
                      >
                        <circle cx={x} cy={y} r="8" fill="transparent" />
                        {isOutlier ? (
                          <polygon
                            points={`${x},${y - 5} ${x + 5},${y} ${x},${y + 5} ${x - 5},${y}`}
                            fill={fill}
                            fillOpacity="0.88"
                            stroke="#161210"
                            strokeWidth="1"
                          />
                        ) : isSpecific ? (
                          <rect
                            x={x - 4.2}
                            y={y - 4.2}
                            width="8.4"
                            height="8.4"
                            rx="1"
                            fill={fill}
                            stroke="#161210"
                            strokeWidth="1.2"
                          />
                        ) : (
                          <circle
                            cx={x}
                            cy={y}
                            r={showAllLabels ? 4.2 : 3.4}
                            fill={fill}
                            fillOpacity={showAllLabels ? 0.92 : 0.78}
                            stroke="#161210"
                            strokeWidth="0.9"
                          />
                        )}
                        {showAllLabels && (
                          <text
                            x={x + (nearRight ? -8 : 8)}
                            y={y + dy}
                            textAnchor={nearRight ? 'end' : 'start'}
                            fill="#B5ABA0"
                            fontSize="10"
                            fontFamily="'Lato', sans-serif"
                          >
                            {w.brandLine}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* Active Point on Top */}
                {activeItem && filteredWatches.some((w) => w.id === activeItem.id) && (() => {
                  const x = xForPrice(activeItem.typicalPrice);
                  const y = yForExec(activeItem.executionScore);
                  const { isSpecific, isOutlier, fill } = getMarkerInfo(activeItem);
                  const nearRight = x > SVG_W - PAD.right - 140;
                  const dy = y < PAD.top + 30 ? 18 : -13;
                  return (
                    <g
                      key={`active-${activeItem.id}`}
                      onClick={() => handleOpenInCalculator(activeItem)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={x}
                        cy={y}
                        r="12"
                        fill="rgba(200,155,60,0.22)"
                        stroke="#C89B3C"
                        strokeWidth="1.5"
                      />
                      {isOutlier ? (
                        <polygon
                          points={`${x},${y - 7} ${x + 7},${y} ${x},${y + 7} ${x - 7},${y}`}
                          fill={fill}
                          stroke="#161210"
                          strokeWidth="1.5"
                        />
                      ) : isSpecific ? (
                        <rect
                          x={x - 5.5}
                          y={y - 5.5}
                          width="11"
                          height="11"
                          rx="1.5"
                          fill={fill}
                          stroke="#161210"
                          strokeWidth="1.5"
                        />
                      ) : (
                        <circle
                          cx={x}
                          cy={y}
                          r="5.5"
                          fill={fill}
                          stroke="#161210"
                          strokeWidth="1.5"
                        />
                      )}
                      <text
                        x={x + (nearRight ? -11 : 11)}
                        y={y + dy}
                        textAnchor={nearRight ? 'end' : 'start'}
                        fill="#F0EAE1"
                        fontSize="11.5"
                        fontWeight="600"
                        fontFamily="'Lato', sans-serif"
                        style={{ paintOrder: 'stroke', stroke: '#161210', strokeWidth: 4 }}
                      >
                        {activeItem.brandLine}
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </div>

            {/* Quiet Legend Strip */}
            <div className="shrink-0 border-t border-outline-variant/50 pt-1 flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] text-sand tracking-wider">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-burnished-brass inline-block" />
                  Brand (Above)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" />
                  Brand (Below)
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rotate-45 bg-amber-400 inline-block" />
                  Outlier
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-400 inline-block" />
                  Specific Watch
                </span>
              </div>
              <span>CLICK ANY POINT → EDIT IN CALCULATOR</span>
            </div>
          </div>

          {/* Right Column (~38%): Dark Walnut Detail Card */}
          {activeItem && (
            <article
              role="region"
              aria-live="polite"
              aria-label={`Value breakdown for ${activeItem.brandLine}`}
              className="w-full md:w-[38%] bg-walnut border-t border-burnished-brass/60 p-gutter-lg flex flex-col justify-between gap-gutter-sm overflow-y-auto atelier-scroll"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-0.5">
                  <span
                    className={`font-mono text-[10.5px] tracking-wider uppercase ${
                      activeItem.valueDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {getEyebrow(activeItem)}
                  </span>
                  <h2 className="font-display text-headline-lg-mobile lg:text-headline-lg text-parchment leading-tight">
                    {activeItem.brandLine}
                  </h2>
                  <span className="font-mono text-[10.5px] text-sand tracking-wider">
                    C{activeItem.classId} · {laneMap.get(activeItem.laneId)?.name || activeItem.structuralClass}
                    {activeItem.brandOrigin ? ` · ${activeItem.brandOrigin}` : ''}
                  </span>
                  <span className="font-mono text-[9.5px] text-sand/75">
                    Class Rank #{activeItem.classRank} · Value Rank #{activeItem.valueRank}
                    {activeItem.outlier ? ' · ◆ Outlier' : ''}
                    {activeItem.entryType === 'specific_watch' ? ' · Personal Pin' : ''}
                  </span>
                </div>

                <div className="border-t border-outline-variant/60" />

                {/* 4-Stat Readout Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <div className="bg-espresso/80 border border-outline-variant/60 rounded-sm px-2 py-1.5">
                    <span className="font-mono text-[9px] text-sand/80 block">EXEC</span>
                    <span className="font-mono text-[13px] text-parchment font-medium">
                      {activeItem.executionScore}
                    </span>
                  </div>
                  <div className="bg-espresso/80 border border-outline-variant/60 rounded-sm px-2 py-1.5">
                    <span className="font-mono text-[9px] text-sand/80 block">PRICE</span>
                    <span className="font-mono text-[12px] text-parchment">
                      {formatPriceApprox(activeItem.typicalPrice)}
                    </span>
                  </div>
                  <div className="bg-espresso/80 border border-outline-variant/60 rounded-sm px-2 py-1.5">
                    <span className="font-mono text-[9px] text-sand/80 block">EXP</span>
                    <span className="font-mono text-[13px] text-sand">
                      {activeItem.expectedExecution.toFixed(1)}
                    </span>
                  </div>
                  <div
                    className={`border rounded-sm px-2 py-1.5 ${
                      activeItem.valueDelta >= 0
                        ? 'bg-emerald-950/35 border-emerald-700/60'
                        : 'bg-rose-950/35 border-rose-700/60'
                    }`}
                  >
                    <span className="font-mono text-[9px] text-sand/80 block">
                      VAL {activeItem.valueRating.toFixed(1)}
                    </span>
                    <span
                      className={`font-mono text-[13px] font-medium ${
                        activeItem.valueDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {activeItem.valueDelta >= 0 ? '+' : ''}
                      {activeItem.valueDelta.toFixed(1)}
                    </span>
                  </div>
                </div>

                {/* Bench Specs Micro-Block */}
                <div className="bg-espresso/50 border border-outline-variant/60 rounded-sm px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[10px]">
                  <div>
                    <span className="text-sand/65 block">PRICE RANGE</span>
                    <span className="text-parchment">
                      {activeItem.priceDisplay || formatPriceApprox(activeItem.typicalPrice)}
                    </span>
                  </div>
                  <div>
                    <span className="text-sand/65 block">CRYSTAL</span>
                    <span className="text-parchment">{activeItem.crystal || '—'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-sand/65 block">CASE BUILD</span>
                    <span className="text-parchment">{activeItem.caseBuild || '—'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-sand/65 block">MOVEMENTS</span>
                    <span className="text-parchment">{activeItem.movementsUsed || '—'}</span>
                  </div>
                </div>

                {/* Comments & Consensus */}
                {activeItem.comments && (
                  <p className="font-body text-body-sm text-parchment leading-relaxed">
                    {activeItem.comments}
                  </p>
                )}

                <div className="bg-espresso/60 border border-outline-variant/60 rounded-sm px-3 py-2">
                  <p className="font-body text-[11.5px] text-sand leading-relaxed">
                    Both high-value discoveries and heritage or precious-metal pieces are equally valid—this curve models execution-per-dollar economics, never personal joy.
                  </p>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="border-t border-outline-variant/60 pt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenInCalculator(activeItem)}
                    className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors"
                  >
                    Open in Calculator →
                  </button>
                  <button
                    type="button"
                    onClick={() => onJumpToClasses?.()}
                    className="font-label text-label-sm text-sand hover:text-parchment transition-colors"
                  >
                    Classes
                  </button>
                </div>

                {navList.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const prev = (activeIdx - 1 + navList.length) % navList.length;
                        handleSelect(navList[prev].id);
                      }}
                      className="font-label text-label-sm text-sand hover:text-parchment"
                    >
                      ← Prev
                    </button>
                    <span className="text-outline-variant">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = (activeIdx + 1) % navList.length;
                        handleSelect(navList[next].id);
                      }}
                      className="font-label text-label-sm text-sand hover:text-parchment"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </div>
            </article>
          )}
        </section>
      )}

      {/* AI Research Helper Modal (Available from both Curve & Calculator) */}
      <AiResearchHelperModal
        isOpen={aiModalOpen}
        defaultMode={subView === 'calculator' ? 'specific_watch' : 'brand_line'}
        allWatches={combinedRawWatches}
        curveMode={curveMode}
        canAddDirectly={Boolean(onSaveUserWatch)}
        directAddLabel="Pin to My Chart"
        onLoadIntoCalculator={(parsed) => {
          setCalcInitialWatch(parsed);
          setSubView('calculator');
        }}
        onAddDirectly={handleAiAddDirectly}
        onClose={() => setAiModalOpen(false)}
      />
    </div>
  );
};
