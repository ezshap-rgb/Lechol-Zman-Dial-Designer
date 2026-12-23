import React from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const OnWatchesView = ({ onWatches, onNavigate }) => {
  const paragraphs = onWatches?.paragraphs || [];
  const pillars = onWatches?.pillars || [];

  return (
    <main className="flex-1 min-h-0 flex flex-col justify-between max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin py-gutter-lg gap-gutter-md overflow-hidden">
      {/* Quiet Header Block */}
      <header className="shrink-0 flex flex-col gap-gutter-xs">
        <span className="font-mono text-mono-sm text-sand tracking-wider">
          {onWatches?.eyebrow || 'OUR STORY · AN ESSAY ON HOROLOGY'}
        </span>
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
          {onWatches?.title || 'On Watches'}
        </h1>
        <p className="font-body text-body-md text-sand max-w-3xl">
          {onWatches?.subtitle ||
            'Why a small mechanical instrument on the wrist still holds our attention in an age of glass screens.'}
        </p>
      </header>

      {/* TWO-COLUMN EDITORIAL SPLIT */}
      <section className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-xl items-stretch">
        {/* Left: Framed Editorial Photograph */}
        <div className="w-full md:w-[42%] flex flex-col justify-between gap-gutter-sm min-h-0">
          <div className="relative flex-1 min-h-[240px] rounded border border-outline-variant/60 bg-espresso overflow-hidden">
            {onWatches?.image && (
              <img
                src={resolveAtelierImage(onWatches.image)}
                alt={onWatches.title || 'On Watches'}
                className="w-full h-full object-cover object-center"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-transparent pointer-events-none" />
            {onWatches?.imageCaption && (
              <div className="absolute bottom-gutter-md left-gutter-md px-gutter-sm py-1 rounded-sm bg-espresso/85 border border-outline-variant/60">
                <span className="font-mono text-[11px] text-sand tracking-wider">
                  {onWatches.imageCaption}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quiet Walnut Essay Card */}
        <article className="w-full md:w-[58%] bg-walnut border-t border-burnished-brass/60 p-gutter-xl flex flex-col justify-between gap-gutter-lg overflow-y-auto atelier-scroll">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-burnished-brass tracking-wider">
                {onWatches?.essayEyebrow || 'WHY WATCHES MATTER'}
              </span>
              <h2 className="font-display text-headline-lg text-parchment">
                {onWatches?.essayHeading || 'The Quiet Beauty of the Watch Hobby'}
              </h2>
            </div>

            <div className="border-t border-outline-variant/60" />

            <div className="flex flex-col gap-gutter-md">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={`font-body text-body-md leading-relaxed ${
                    idx === 0 ? 'text-parchment' : 'text-sand'
                  }`}
                >
                  {p}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-md">
            {pillars.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm border-t border-outline-variant/60 pt-gutter-md">
                {pillars.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-espresso/60 border border-outline-variant/60 rounded-sm px-gutter-sm py-gutter-xs flex flex-col gap-0.5"
                  >
                    <span className="font-mono text-[10px] text-burnished-brass tracking-wider">
                      {item.label}
                    </span>
                    <span className="font-body text-body-sm text-parchment/90 leading-snug">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-outline-variant/60 pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate('collecting')}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                Explore Collecting →
              </button>
              <button
                type="button"
                onClick={() => onNavigate('anatomy')}
                className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
              >
                Study Watch Anatomy →
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* Quiet Bottom Navigation Strip */}
      <footer className="shrink-0 border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('atelier')}
          className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
        >
          ← The Atelier
        </button>

        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => onNavigate('collecting')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Collecting →
          </button>
          <span className="text-outline select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('anatomy')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Anatomy →
          </button>
          <span className="text-outline select-none" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
          >
            Tools →
          </button>
        </div>
      </footer>
    </main>
  );
};
