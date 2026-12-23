import React, { useState, useEffect, useCallback } from 'react';
import { WatchClassChart } from './WatchClassChart.jsx';
import { WatchValueView } from './WatchValueView.jsx';
import {
  loadUserSpecificWatches,
  saveUserSpecificWatches,
} from '../../utils/watchEngine.js';

export const CollectingView = ({ collecting, onNavigate, onOpenStories }) => {
  const lenses = collecting?.lenses || [];
  const [activeSection, setActiveSection] = useState('preferences'); // 'preferences' | 'classes' | 'value'
  const [highlightedWatchId, setHighlightedWatchId] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [customDotPos, setCustomDotPos] = useState(null);
  const [userWatches, setUserWatches] = useState(() => loadUserSpecificWatches());

  useEffect(() => {
    saveUserSpecificWatches(userWatches);
  }, [userWatches]);

  const handleSaveUserWatch = useCallback((entry) => {
    setUserWatches((prev) => {
      const exists = prev.some((w) => w.id === entry.id);
      return exists ? prev.map((w) => (w.id === entry.id ? entry : w)) : [...prev, entry];
    });
  }, []);

  const handleDeleteUserWatch = useCallback((watchId) => {
    setUserWatches((prev) => prev.filter((w) => w.id !== watchId));
  }, []);

  const safeIdx = Math.min(selectedIdx, Math.max(0, lenses.length - 1));
  const lens = lenses[safeIdx];

  const handleSelectLens = (idx) => {
    setSelectedIdx(idx);
    setCustomDotPos(null);
  };

  const handleTrackClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    setCustomDotPos(`${pct.toFixed(0)}%`);
  };

  const handleInspectValue = (watchId) => {
    setHighlightedWatchId(watchId);
    setActiveSection('value');
  };

  const isClasses = activeSection === 'classes';
  const isValue = activeSection === 'value';
  const isPreferences = activeSection === 'preferences';

  const eyebrow = isClasses
    ? 'THE LIBRARY · EXECUTION CHART'
    : isValue
    ? 'THE LIBRARY · VALUE ENGINE & CALCULATOR'
    : collecting?.eyebrow || 'THE LIBRARY · ON TASTE';

  const title = isClasses
    ? 'Watch Class & Execution Range Chart'
    : isValue
    ? 'Value Curve & Watch Calculator'
    : collecting?.title || 'Collecting';

  return (
    <main
      className={`flex-1 min-h-0 flex flex-col justify-between w-full mx-auto px-gutter-lg md:px-page-margin overflow-hidden ${
        isClasses || isValue
          ? 'max-w-[1480px] py-gutter-sm gap-gutter-xs'
          : 'max-w-7xl py-gutter-lg gap-gutter-lg'
      }`}
    >
      {/* Header Block with Three-Tab Section Switcher */}
      <header className="shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <span className="font-mono text-mono-sm text-sand tracking-wider">
            {eyebrow}
          </span>
          <h1
            className={`font-display text-parchment ${
              isPreferences
                ? 'text-display-lg-mobile md:text-display-lg'
                : 'text-headline-lg-mobile md:text-headline-lg leading-tight'
            }`}
          >
            {title}
          </h1>
          {isPreferences && (
            <p className="font-body text-body-md text-sand max-w-3xl">
              {collecting?.intro}
            </p>
          )}
        </div>

        {/* Three Cohesive Tabs */}
        <div
          role="tablist"
          aria-label="Collecting Sections"
          className="shrink-0 inline-flex items-center bg-espresso border border-outline-variant/70 rounded-sm p-0.5 self-start md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isPreferences}
            onClick={() => setActiveSection('preferences')}
            className={`px-3 py-1.5 rounded-xs font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
              isPreferences
                ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                : 'text-sand hover:text-parchment border border-transparent'
            }`}
          >
            Preferences
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isClasses}
            onClick={() => setActiveSection('classes')}
            className={`px-3 py-1.5 rounded-xs font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
              isClasses
                ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                : 'text-sand hover:text-parchment border border-transparent'
            }`}
          >
            Classes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isValue}
            onClick={() => setActiveSection('value')}
            className={`px-3 py-1.5 rounded-xs font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
              isValue
                ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                : 'text-sand hover:text-parchment border border-transparent'
            }`}
          >
            Value
          </button>
        </div>
      </header>

      {isClasses && (
        <WatchClassChart
          chartData={collecting?.watchClassChart}
          extraWatches={userWatches}
          readOnly
          onInspectValue={handleInspectValue}
        />
      )}

      {isValue && (
        <WatchValueView
          chartData={collecting?.watchClassChart}
          userWatches={userWatches}
          highlightedWatchId={highlightedWatchId}
          onSelectWatch={setHighlightedWatchId}
          onJumpToClasses={() => setActiveSection('classes')}
          onSaveUserWatch={handleSaveUserWatch}
          onDeleteUserWatch={handleDeleteUserWatch}
        />
      )}

      {isPreferences && (
        /* TWO-COLUMN INTERACTIVE SPLIT */
        <section
          aria-label="Lenses of Preference"
          className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-xl items-stretch"
        >
          {/* Left Column (~38%): Vertical Selector List */}
          <div
            role="tablist"
            aria-label="Lenses of Preference"
            className="w-full md:w-[38%] bg-espresso border-y border-outline-variant/60 divide-y divide-outline-variant/60 flex flex-col justify-between overflow-y-auto atelier-scroll"
          >
            {lenses.map((l, idx) => {
              const active = idx === safeIdx;
              return (
                <button
                  key={l.id || idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectLens(idx)}
                  className={`flex-1 text-left px-gutter-md py-gutter-sm border-l-2 flex flex-col justify-center gap-gutter-xs transition-colors duration-state-change ${
                    active
                      ? 'border-burnished-brass bg-walnut/40'
                      : 'border-transparent hover:bg-walnut/20'
                  }`}
                >
                  <span
                    className={`font-mono text-mono-sm ${
                      active ? 'text-parchment' : 'text-sand'
                    }`}
                  >
                    {l.title}
                  </span>
                  <span className="font-body text-body-sm text-sand">{l.shortDesc}</span>
                </button>
              );
            })}
          </div>

          {/* Right Column (~62%): Refined Reading Card on Dark Walnut */}
          {lens && (
            <article
              role="tabpanel"
              className="w-full md:w-[62%] bg-walnut border-t border-burnished-brass/60 p-gutter-xl flex flex-col justify-between gap-gutter-lg overflow-y-auto atelier-scroll"
            >
              <div className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-burnished-brass tracking-wider">
                    {lens.eyebrow}
                  </span>
                  <h2 className="font-display text-headline-lg text-parchment">
                    {lens.heading}
                  </h2>
                </div>

                <div className="border-t border-outline-variant/60" />

                <div className="flex flex-col gap-gutter-md">
                  <p className="font-body text-body-md text-parchment leading-relaxed">
                    {lens.p1}
                  </p>
                  <p className="font-body text-body-md text-sand leading-relaxed">
                    {lens.p2}
                  </p>
                </div>
              </div>

              {/* Subtle Horizontal Spectrum Bar */}
              <div className="border-t border-outline-variant/60 pt-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-md">
                  <span className="font-mono text-mono-sm text-sand">{lens.poleLeft}</span>
                  <span className="font-mono text-mono-sm text-sand text-right">
                    {lens.poleRight}
                  </span>
                </div>

                <div
                  onClick={handleTrackClick}
                  className="relative h-6 flex items-center cursor-pointer"
                  title="Every point along this line is equally valid"
                >
                  <div className="w-full h-px bg-outline/70" />
                  <span
                    style={{ left: customDotPos || lens.dotPos || '50%' }}
                    className="absolute -translate-x-1/2 w-3 h-3 rounded-full bg-burnished-brass ring-4 ring-walnut transition-all duration-state-change"
                  />
                </div>
              </div>
            </article>
          )}
        </section>
      )}

      {/* Quiet Bottom Action Strip */}
      <footer className="shrink-0 border-t border-outline-variant/60 pt-gutter-xs flex flex-wrap items-center justify-between gap-gutter-md">
        {isPreferences ? (
          <button
            type="button"
            onClick={() => onNavigate('on-watches')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            ← On Watches
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveSection(isValue ? 'classes' : 'preferences')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            {isValue ? '← Classes' : '← Preferences'}
          </button>
        )}

        <span className="font-body text-body-sm text-sand hidden sm:inline">
          {isClasses
            ? 'Structural class (Y) vs. execution score (X) · ◆ Outlier · ■ Specific Watch'
            : isValue
            ? 'Calibrated v3 log-price execution curve · Click any point to calculate'
            : 'Ready to test what catches your eye?'}
        </span>

        <div className="flex items-center gap-gutter-md">
          {isPreferences && (
            <>
              <button
                type="button"
                onClick={() => setActiveSection('classes')}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                Classes →
              </button>
              <span className="text-outline-variant select-none" aria-hidden="true">
                ·
              </span>
            </>
          )}
          {isClasses && (
            <>
              <button
                type="button"
                onClick={() => setActiveSection('value')}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                Value Curve →
              </button>
              <span className="text-outline-variant select-none" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <button
            type="button"
            onClick={() => onNavigate('dial-studio')}
            className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
          >
            Open Dial Studio →
          </button>
          <span className="text-outline-variant select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('anatomy')}
            className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
          >
            Explore Anatomy →
          </button>
        </div>
      </footer>
    </main>
  );
};
