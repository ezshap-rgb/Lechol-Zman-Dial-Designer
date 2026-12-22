import React, { useState } from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const AnatomyView = ({ anatomy, onNavigate }) => {
  const elements = anatomy?.elements || [];
  const [selectedIdx, setSelectedIdx] = useState(0);

  const safeIdx = Math.min(selectedIdx, Math.max(0, elements.length - 1));
  const item = elements[safeIdx];

  return (
    <main className="flex-1 min-h-0 flex flex-col justify-between max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin py-gutter-lg gap-gutter-md overflow-hidden">
      {/* Quiet Header Block */}
      <header className="shrink-0 flex flex-col gap-gutter-xs">
        <span className="font-mono text-mono-sm text-sand tracking-wider">
          {anatomy?.eyebrow || 'THE LIBRARY · ELEMENTS OF A WATCH'}
        </span>
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
          {anatomy?.title || 'Anatomy'}
        </h1>
        <p className="font-body text-body-md text-sand max-w-2xl">
          {anatomy?.intro}
        </p>
      </header>

      {/* TWO-COLUMN INTERACTIVE SPLIT */}
      <section
        aria-label="Elements of a Wristwatch"
        className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-xl items-stretch"
      >
        {/* Left Column (~50%): Watch Diagram with Callout Dots + Pill Strip */}
        <div className="w-full md:w-1/2 flex flex-col justify-between gap-gutter-md min-h-0">
          <div className="relative flex-1 min-h-0 bg-espresso border border-outline-variant/50 rounded flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_46%,rgba(200,155,60,0.08),transparent_65%)]" />

            <div className="relative h-full max-h-[540px] aspect-square max-w-full flex items-center justify-center">
              {anatomy?.diagramImage && (
                <img
                  src={resolveAtelierImage(anatomy.diagramImage)}
                  alt="Exploded mechanical wristwatch anatomy diagram"
                  className="w-full h-full object-contain select-none"
                />
              )}

              {elements.map((el, idx) => {
                const active = idx === safeIdx;
                const labelSideClass = el.labelSide === 'left' ? 'right-7' : 'left-6';
                return (
                  <button
                    key={el.id || idx}
                    type="button"
                    aria-label={el.dotLabel || el.heading}
                    title={el.dotLabel || el.heading}
                    onClick={() => setSelectedIdx(idx)}
                    style={{ left: el.left || '50%', top: el.top || '50%' }}
                    className={`group absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center transition-all duration-state-change focus-visible:outline focus-visible:outline-1 focus-visible:outline-parchment ${
                      active
                        ? 'w-6 h-6 bg-burnished-brass text-on-burnished-brass ring-4 ring-burnished-brass/25 border border-burnished-brass z-20'
                        : 'w-5 h-5 bg-espresso/85 text-burnished-brass border border-burnished-brass/70 hover:border-burnished-brass hover:bg-walnut z-10'
                    }`}
                  >
                    <span
                      className={`${active ? 'w-2 h-2' : 'w-1.5 h-1.5'} rounded-full bg-current`}
                      aria-hidden="true"
                    />
                    <span
                      className={`pointer-events-none absolute ${labelSideClass} whitespace-nowrap px-gutter-sm py-0.5 rounded-sm bg-espresso/90 border border-outline-variant/70 font-mono text-mono-sm transition-opacity duration-state-change ${
                        active
                          ? 'text-parchment opacity-100'
                          : 'text-sand opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {el.dotLabel || el.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Watch Elements"
            className="shrink-0 flex flex-wrap items-center justify-between gap-gutter-xs bg-espresso border border-outline-variant/60 rounded p-gutter-xs"
          >
            {elements.map((el, idx) => {
              const active = idx === safeIdx;
              return (
                <button
                  key={el.id || idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedIdx(idx)}
                  className={`flex-1 px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change text-center whitespace-nowrap ${
                    active
                      ? 'text-on-burnished-brass bg-burnished-brass'
                      : 'text-sand hover:text-parchment hover:bg-walnut/60'
                  }`}
                >
                  {el.shortLabel || el.heading}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column (~50%): Calm Reading Card on Dark Walnut */}
        {item && (
          <article
            role="tabpanel"
            className="w-full md:w-1/2 bg-walnut border-t border-burnished-brass/60 p-gutter-xl flex flex-col justify-between gap-gutter-md overflow-y-auto atelier-scroll"
          >
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-mono text-mono-sm text-burnished-brass tracking-wider">
                  {item.eyebrow}
                </span>
                <h2 className="font-display text-headline-lg text-parchment">
                  {item.heading}
                </h2>
              </div>

              <div className="border-t border-outline-variant/60" />

              <div className="flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-parchment leading-relaxed text-balance">
                  {item.p1}
                </p>
                <p className="font-body text-body-md text-sand leading-relaxed">
                  {item.p2}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm pt-gutter-xs">
                {[item.tax1, item.tax2, item.tax3].filter(Boolean).map((t, i) => (
                  <div
                    key={i}
                    className="bg-espresso/60 border border-outline-variant/60 rounded-sm px-gutter-sm py-gutter-xs"
                  >
                    <span className="font-mono text-mono-sm text-sand block">{t}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-outline-variant/60 pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate(item.ctaView || 'dial-studio')}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                {item.ctaText || 'Open Studio →'}
              </button>

              {elements.length > 1 && (
                <div className="flex items-center gap-gutter-md">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIdx((prev) => (prev - 1 + elements.length) % elements.length)
                    }
                    className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                  >
                    ← Previous
                  </button>
                  <span className="text-outline-variant select-none" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedIdx((prev) => (prev + 1) % elements.length)}
                    className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                  >
                    Next Element →
                  </button>
                </div>
              )}
            </div>
          </article>
        )}
      </section>

      {/* Quiet Bottom Navigation Strip */}
      <footer className="shrink-0 border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('collecting')}
          className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
        >
          ← Collecting
        </button>

        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
          >
            Tools →
          </button>
          <span className="text-outline-variant select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('dial-studio')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Dial Studio →
          </button>
          <span className="text-outline-variant select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('watch-builder')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Watch Builder →
          </button>
          <span className="text-outline-variant select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('strap-lab')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Strap Lab →
          </button>
        </div>
      </footer>
    </main>
  );
};
