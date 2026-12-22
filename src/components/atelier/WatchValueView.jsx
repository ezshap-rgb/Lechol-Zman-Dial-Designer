import React, { useState, useEffect, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import {
  sanitizeChartState,
  computeValueIndex,
  getValueLabel,
  getExpectedClassForPrice,
  formatUsd,
} from '../../utils/watchClassChartStore.js';

const SVG_W = 760;
const SVG_H = 420;
const PAD = { left: 56, right: 30, top: 24, bottom: 46 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

const MIN_PRICE_DOMAIN = 15;
const MAX_PRICE_DOMAIN = 1200000;
const LOG_MIN = Math.log10(MIN_PRICE_DOMAIN);
const LOG_MAX = Math.log10(MAX_PRICE_DOMAIN);

const X_TICKS = [
  { price: 20, label: '$20' },
  { price: 100, label: '$100' },
  { price: 500, label: '$500' },
  { price: 2000, label: '$2k' },
  { price: 10000, label: '$10k' },
  { price: 50000, label: '$50k' },
  { price: 500000, label: '$500k' },
];

const Y_MAJOR_TICKS = [2, 4, 6, 8, 10];
const Y_MINOR_TICKS = [1, 3, 5, 7, 9];

function xForPrice(price) {
  const p = Math.max(MIN_PRICE_DOMAIN, Math.min(MAX_PRICE_DOMAIN, Number(price) || 20));
  const t = (Math.log10(p) - LOG_MIN) / (LOG_MAX - LOG_MIN);
  return PAD.left + t * PLOT_W;
}

function yForClass(classScore) {
  const cs = Math.max(1, Math.min(10, Number(classScore) || 1));
  const t = (cs - 1) / 9;
  return PAD.top + (1 - t) * PLOT_H;
}

export const WatchValueView = ({
  chartData = null,
  highlightedWatchId = null,
  onSelectWatch = null,
  onJumpToClasses = null,
}) => {
  const { lanes, watches } = useMemo(() => sanitizeChartState(chartData), [chartData]);
  const [searchQuery, setSearchQuery] = useState('');
  const [laneFilter, setLaneFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all'); // 'all' | 'above' | 'outliers'

  const enrichedWatches = useMemo(() => {
    const laneMap = new Map(lanes.map((l) => [l.id, l]));
    return watches
      .map((w) => {
        const lane = laneMap.get(w.laneId) || null;
        const valueIndex = computeValueIndex(w.classScore, w.typicalPrice);
        const valueLabel = getValueLabel(valueIndex);
        const expectedClass = getExpectedClassForPrice(w.typicalPrice);
        const delta = Math.round((w.classScore - expectedClass) * 10) / 10;
        const isAboveCurve = delta >= 0;
        const x = xForPrice(w.typicalPrice);
        const y = yForClass(w.classScore);
        return {
          ...w,
          lane,
          valueIndex,
          valueLabel,
          expectedClass,
          delta,
          isAboveCurve,
          x,
          y,
        };
      })
      .sort((a, b) => a.typicalPrice - b.typicalPrice || a.classScore - b.classScore);
  }, [lanes, watches]);

  const filteredWatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedWatches.filter((w) => {
      if (laneFilter !== 'all' && w.laneId !== laneFilter) return false;
      if (modeFilter === 'above' && !w.isAboveCurve) return false;
      if (modeFilter === 'outliers' && !w.isOutlier) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.note || '').toLowerCase().includes(q) ||
        (w.origin || '').toLowerCase().includes(q) ||
        (w.movementsUsed || '').toLowerCase().includes(q) ||
        (w.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [enrichedWatches, searchQuery, laneFilter, modeFilter]);

  const [activeId, setActiveId] = useState(
    () => highlightedWatchId || enrichedWatches[0]?.id || null
  );

  useEffect(() => {
    if (highlightedWatchId && enrichedWatches.some((w) => w.id === highlightedWatchId)) {
      setActiveId(highlightedWatchId);
      setSearchQuery('');
      setLaneFilter('all');
      setModeFilter('all');
    }
  }, [highlightedWatchId, enrichedWatches]);

  const activeIdx = useMemo(() => {
    const list = filteredWatches.length ? filteredWatches : enrichedWatches;
    const found = list.findIndex((w) => w.id === activeId);
    return found >= 0 ? found : 0;
  }, [filteredWatches, enrichedWatches, activeId]);

  const navList = filteredWatches.length ? filteredWatches : enrichedWatches;
  const activeItem = navList[activeIdx] || null;
  const showAllLabels = filteredWatches.length <= 12;

  const handleSelect = (id) => {
    setActiveId(id);
    onSelectWatch?.(id);
  };

  // Sample smooth diminishing-returns curve across log-price $20 → $500k
  const { curvePath, areaPath, curveLabelPos } = useMemo(() => {
    const samples = 56;
    const minLog = Math.log10(20);
    const maxLog = Math.log10(500000);
    const pts = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const price = Math.pow(10, minLog + t * (maxLog - minLog));
      const expected = getExpectedClassForPrice(price);
      pts.push({ x: xForPrice(price), y: yForClass(expected) });
    }
    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const baselineY = yForClass(1);
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
    const midPt = pts[Math.floor(pts.length * 0.56)];
    return { curvePath: line, areaPath: area, curveLabelPos: midPt };
  }, []);

  const labelPlacement = useMemo(() => {
    const map = new Map();
    for (let i = 0; i < filteredWatches.length; i++) {
      const w = filteredWatches[i];
      const nearRight = w.x > SVG_W - PAD.right - 135;
      const prev = i > 0 ? filteredWatches[i - 1] : null;
      const closeToPrev = showAllLabels && prev && Math.hypot(w.x - prev.x, w.y - prev.y) < 38;
      const dy = closeToPrev ? 18 : w.y < PAD.top + 28 ? 18 : -13;
      map.set(w.id, {
        anchor: nearRight ? 'end' : 'start',
        dx: nearRight ? -11 : 11,
        dy,
      });
    }
    return map;
  }, [filteredWatches, showAllLabels]);

  const buildCurveExplanation = (item) => {
    if (!item) return '';
    if (item.delta >= 0.4) {
      return `Sits ${item.delta.toFixed(1)} class points above the diminishing-returns guide for ${formatUsd(item.typicalPrice)} — delivering tactile casework and execution that punch well past its ticket price.`;
    }
    if (item.delta <= -0.4) {
      return `Sits ${Math.abs(item.delta).toFixed(1)} class points below the straight economics line for ${formatUsd(item.typicalPrice)} — reflecting heritage, brand provenance, in-house engineering, or small-batch hand finishing beyond raw industrial cost.`;
    }
    return `Rests tightly along the diminishing-returns guide for ${formatUsd(item.typicalPrice)} — a balanced expression of build refinement and engineering relative to what the market typically asks.`;
  };

  const getEyebrowText = (item) => {
    if (!item) return '';
    const positionPhrase = item.isAboveCurve
      ? item.delta < 0.25
        ? 'NEAR THE CURVE'
        : 'ABOVE THE CURVE'
      : Math.abs(item.delta) < 0.25
      ? 'NEAR THE CURVE'
      : 'BELOW THE CURVE';
    return `${item.valueLabel.toUpperCase()} · ${positionPhrase}`;
  };

  return (
    <section
      aria-label="Watch Value Index Curve"
      className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-xl items-stretch overflow-hidden"
    >
      {/* Left Column (~60%): Interactive Minimal SVG Log-Scale Price-vs.-Class Curve */}
      <div className="w-full md:w-[60%] bg-espresso border border-outline-variant/60 rounded p-gutter-md flex flex-col justify-between gap-gutter-xs min-h-0">
        {/* Compact Filter Strip */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-outline-variant/50">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <div className="relative flex items-center w-40 sm:w-44">
              <Search size={12} className="absolute left-2 text-sand pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${enrichedWatches.length} brands...`}
                aria-label="Search value chart"
                className="w-full bg-walnut/80 border border-outline-variant rounded-sm pl-6 pr-5 py-1 font-body text-[12px] text-parchment placeholder:text-sand/50 focus:border-burnished-brass outline-none"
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
              value={laneFilter}
              onChange={(e) => setLaneFilter(e.target.value)}
              aria-label="Filter by structural class"
              className="bg-walnut/80 border border-outline-variant rounded-sm px-2 py-1 font-mono text-[10px] text-parchment focus:border-burnished-brass outline-none max-w-[165px]"
            >
              <option value="all">All Classes</option>
              {[...lanes].reverse().map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            {[
              { id: 'all', label: 'All' },
              { id: 'above', label: 'Above Curve' },
              { id: 'outliers', label: 'Outliers' },
            ].map((chip) => {
              const active = modeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setModeFilter(chip.id)}
                  className={`px-2 py-0.5 rounded-xs font-mono text-[10px] border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-burnished-brass/20 border-burnished-brass text-brass-soft'
                      : 'bg-walnut/50 border-outline-variant text-sand hover:text-parchment'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[10px] text-sand/80 whitespace-nowrap">
            {filteredWatches.length === enrichedWatches.length
              ? `${enrichedWatches.length} plotted`
              : `${filteredWatches.length} / ${enrichedWatches.length} shown`}
          </span>
        </div>

        {/* SVG Chart */}
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            role="img"
            aria-label="Log-scale chart plotting typical price in USD against watch class score"
            className="w-full h-full max-h-full select-none"
            preserveAspectRatio="xMidYMid meet"
          >
            <defs>
              <linearGradient id="rb-value-curve-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C89B3C" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#C89B3C" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Minor horizontal gridlines */}
            {Y_MINOR_TICKS.map((t) => {
              const y = yForClass(t);
              return (
                <line
                  key={`yminor-${t}`}
                  x1={PAD.left}
                  x2={SVG_W - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="#372F22"
                  strokeOpacity="0.32"
                  strokeWidth="1"
                />
              );
            })}

            {/* Major horizontal gridlines + Y labels */}
            {Y_MAJOR_TICKS.map((t) => {
              const y = yForClass(t);
              return (
                <g key={`ymajor-${t}`}>
                  <line
                    x1={PAD.left}
                    x2={SVG_W - PAD.right}
                    y1={y}
                    y2={y}
                    stroke="#372F22"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD.left - 12}
                    y={y + 4}
                    textAnchor="end"
                    fill="#B5ABA0"
                    fontSize="11"
                    fontFamily="'Red Hat Mono', monospace"
                  >
                    {t}
                  </text>
                </g>
              );
            })}

            {/* Vertical log-scale gridlines + X labels */}
            {X_TICKS.map((tick) => {
              const x = xForPrice(tick.price);
              return (
                <g key={`x-${tick.price}`}>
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
                    y={SVG_H - PAD.bottom + 20}
                    textAnchor="middle"
                    fill="#B5ABA0"
                    fontSize="10.5"
                    fontFamily="'Red Hat Mono', monospace"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Axis labels */}
            <text
              x={PAD.left + PLOT_W / 2}
              y={SVG_H - 8}
              textAnchor="middle"
              fill="#675D4D"
              fontSize="10"
              letterSpacing="1.4"
              fontFamily="'Red Hat Mono', monospace"
            >
              TYPICAL PRICE (USD · LOG SCALE)
            </text>
            <text
              x={16}
              y={PAD.top + PLOT_H / 2}
              textAnchor="middle"
              fill="#675D4D"
              fontSize="10"
              letterSpacing="1.4"
              fontFamily="'Red Hat Mono', monospace"
              transform={`rotate(-90 16 ${PAD.top + PLOT_H / 2})`}
            >
              CLASS SCORE (1–10)
            </text>

            {/* Subtle area fill & smooth burnished-brass diminishing-returns curve */}
            <path d={areaPath} fill="url(#rb-value-curve-fill)" />
            <path
              d={curvePath}
              fill="none"
              stroke="#C89B3C"
              strokeWidth="1.75"
              strokeOpacity="0.65"
            />
            {curveLabelPos && (
              <text
                x={curveLabelPos.x}
                y={curveLabelPos.y + 18}
                textAnchor="middle"
                fill="#C89B3C"
                fillOpacity="0.55"
                fontSize="9"
                letterSpacing="1.2"
                fontFamily="'Red Hat Mono', monospace"
              >
                DIMINISHING RETURNS
              </text>
            )}

            {/* Active item crosshairs */}
            {activeItem && (
              <g pointerEvents="none">
                <line
                  x1={activeItem.x}
                  x2={activeItem.x}
                  y1={activeItem.y}
                  y2={SVG_H - PAD.bottom}
                  stroke="#C89B3C"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <line
                  x1={PAD.left}
                  x2={activeItem.x}
                  y1={activeItem.y}
                  y2={activeItem.y}
                  stroke="#C89B3C"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
              </g>
            )}

            {/* Plot frame border */}
            <rect
              x={PAD.left}
              y={PAD.top}
              width={PLOT_W}
              height={PLOT_H}
              fill="none"
              stroke="#372F22"
              strokeWidth="1"
            />

            {/* Inactive watch dots first */}
            {filteredWatches
              .filter((w) => w.id !== activeItem?.id)
              .map((w) => {
                const lp = labelPlacement.get(w.id) || { anchor: 'start', dx: 11, dy: -10 };
                return (
                  <g
                    key={w.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${w.name}: class ${w.classScore.toFixed(1)}, cost ${formatUsd(w.typicalPrice)}, value ${w.valueIndex.toFixed(1)}`}
                    onMouseEnter={() => handleSelect(w.id)}
                    onClick={() => handleSelect(w.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelect(w.id);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <circle cx={w.x} cy={w.y} r="9" fill="transparent" />
                    {w.isAboveCurve && (
                      <circle
                        cx={w.x}
                        cy={w.y}
                        r={showAllLabels ? 9 : 6.5}
                        fill="rgba(200,155,60,0.12)"
                        stroke="#C89B3C"
                        strokeOpacity="0.42"
                        strokeWidth="1"
                      />
                    )}
                    <circle
                      cx={w.x}
                      cy={w.y}
                      r={showAllLabels ? 4.2 : 3.2}
                      fill={w.isAboveCurve ? '#C89B3C' : w.lane?.color || '#B5ABA0'}
                      fillOpacity={showAllLabels ? 0.95 : 0.78}
                      stroke="#161210"
                      strokeWidth="1"
                    />
                    {showAllLabels && (
                      <text
                        x={w.x + lp.dx}
                        y={w.y + lp.dy}
                        textAnchor={lp.anchor}
                        fill="#B5ABA0"
                        fontSize="10.5"
                        fontFamily="'Lato', sans-serif"
                      >
                        {w.name}
                      </text>
                    )}
                  </g>
                );
              })}

            {/* Active watch dot on top with crisp halo & label */}
            {activeItem && filteredWatches.some((w) => w.id === activeItem.id) && (() => {
              const w = activeItem;
              const lp = labelPlacement.get(w.id) || { anchor: 'start', dx: 11, dy: -12 };
              return (
                <g
                  key={`active-${w.id}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${w.name} (selected)`}
                  onClick={() => handleSelect(w.id)}
                  className="cursor-pointer focus:outline-none"
                >
                  <circle
                    cx={w.x}
                    cy={w.y}
                    r="13"
                    fill="rgba(200,155,60,0.22)"
                    stroke="#C89B3C"
                    strokeOpacity="0.92"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={w.x}
                    cy={w.y}
                    r="5.5"
                    fill="#C89B3C"
                    stroke="#161210"
                    strokeWidth="1.5"
                  />
                  <text
                    x={w.x + lp.dx}
                    y={w.y + lp.dy}
                    textAnchor={lp.anchor}
                    fill="#F0EAE1"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="'Lato', sans-serif"
                    style={{ paintOrder: 'stroke', stroke: '#161210', strokeWidth: 4 }}
                  >
                    {w.name}
                  </text>
                </g>
              );
            })()}
          </svg>
        </div>

        {/* Quiet Legend Strip */}
        <div className="shrink-0 border-t border-outline-variant/50 pt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-sm font-mono text-[10px] text-sand tracking-wider">
          <div className="flex flex-wrap items-center gap-gutter-md">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-burnished-brass/20 border border-burnished-brass/70 inline-flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-burnished-brass" />
              </span>
              ABOVE THE CURVE
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-px bg-burnished-brass/75 inline-block" />
              DIMINISHING RETURNS
            </span>
          </div>
          <span>LOG₁₀ USD · HOVER OR CLICK ANY DOT</span>
        </div>
      </div>

      {/* Right Column (~40%): Dark Walnut Detail Card */}
      {activeItem && (
        <article
          role="region"
          aria-live="polite"
          aria-label={`Value breakdown for ${activeItem.name}`}
          className="w-full md:w-[40%] bg-walnut border-t border-burnished-brass/60 p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-sm overflow-y-auto atelier-scroll"
        >
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase">
                {getEyebrowText(activeItem)}
              </span>
              <h2 className="font-display text-headline-lg-mobile lg:text-headline-lg text-parchment leading-tight">
                {activeItem.name}
              </h2>
              <span className="font-mono text-[11px] text-sand tracking-wider">
                {activeItem.lane?.name}
                {activeItem.origin ? ` · ${activeItem.origin}` : ''}
                {activeItem.group ? ` · ${activeItem.group}` : ''}
              </span>
            </div>

            <div className="border-t border-outline-variant/60" />

            {/* Compact 3-Stat Readout Row */}
            <div className="grid grid-cols-3 gap-gutter-xs">
              <div className="bg-espresso/80 border border-outline-variant/60 rounded-sm px-2.5 py-2 flex flex-col gap-0.5">
                <span className="font-mono text-[10px] text-sand/80 tracking-wider">CLASS</span>
                <span className="font-mono text-mono-sm text-parchment">
                  {activeItem.classScore.toFixed(1)}/10
                </span>
              </div>
              <div className="bg-espresso/80 border border-outline-variant/60 rounded-sm px-2.5 py-2 flex flex-col gap-0.5">
                <span className="font-mono text-[10px] text-sand/80 tracking-wider">COST</span>
                <span className="font-mono text-mono-sm text-parchment">
                  {formatUsd(activeItem.typicalPrice)}
                </span>
              </div>
              <div
                className={`border rounded-sm px-2.5 py-2 flex flex-col gap-0.5 ${
                  activeItem.valueIndex >= 8.0
                    ? 'bg-burnished-brass/10 border-burnished-brass/60'
                    : 'bg-espresso/80 border-outline-variant/60'
                }`}
              >
                <span className="font-mono text-[10px] text-sand/80 tracking-wider">VALUE</span>
                <span
                  className={`font-mono text-mono-sm ${
                    activeItem.valueIndex >= 8.0 ? 'text-burnished-brass' : 'text-parchment'
                  }`}
                >
                  {activeItem.valueIndex.toFixed(1)}/10
                </span>
              </div>
            </div>

            {/* Bench Specs Micro-Block */}
            {(activeItem.priceDisplay || activeItem.caseBuild || activeItem.movementsUsed || activeItem.crystal) && (
              <div className="bg-espresso/50 border border-outline-variant/60 rounded-sm px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono text-[10px]">
                {activeItem.priceDisplay && (
                  <div>
                    <span className="text-sand/65 block">PRICE RANGE</span>
                    <span className="text-parchment">{activeItem.priceDisplay}</span>
                  </div>
                )}
                {activeItem.crystal && (
                  <div>
                    <span className="text-sand/65 block">CRYSTAL</span>
                    <span className="text-parchment">{activeItem.crystal}</span>
                  </div>
                )}
                {activeItem.caseBuild && (
                  <div className="col-span-2">
                    <span className="text-sand/65 block">CASE BUILD</span>
                    <span className="text-parchment">{activeItem.caseBuild}</span>
                  </div>
                )}
                {activeItem.movementsUsed && (
                  <div className="col-span-2">
                    <span className="text-sand/65 block">MOVEMENTS</span>
                    <span className="text-parchment">{activeItem.movementsUsed}</span>
                  </div>
                )}
              </div>
            )}

            {/* Editorial Explanation */}
            <div className="flex flex-col gap-2">
              {activeItem.note && (
                <p className="font-body text-body-sm text-parchment leading-relaxed">
                  {activeItem.note}
                </p>
              )}
              <p className="font-body text-body-sm text-sand leading-relaxed">
                {buildCurveExplanation(activeItem)}
              </p>
            </div>

            {/* Equal-Validity Note */}
            <div className="bg-espresso/60 border border-outline-variant/60 rounded-sm px-3 py-2">
              <p className="font-body text-[12px] text-sand leading-relaxed">
                Both high-value studio experiments and heritage pieces are equally valid—this curve maps economics and diminishing returns, never personal joy or meaning.
              </p>
            </div>
          </div>

          {/* Card Footer Actions */}
          <div className="border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
            <button
              type="button"
              onClick={() => onJumpToClasses?.()}
              className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
            >
              View on Classes →
            </button>

            {navList.length > 1 && (
              <div className="flex items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (activeIdx - 1 + navList.length) % navList.length;
                    handleSelect(navList[nextIdx].id);
                  }}
                  className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                >
                  ← Previous
                </button>
                <span className="text-outline-variant select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (activeIdx + 1) % navList.length;
                    handleSelect(navList[nextIdx].id);
                  }}
                  className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </article>
      )}
    </section>
  );
};
