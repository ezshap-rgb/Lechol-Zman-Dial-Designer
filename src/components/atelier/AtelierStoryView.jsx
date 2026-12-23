import React from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const AtelierStoryView = ({ atelierStory, onNavigate, onOpenStories }) => {
  const paragraphs = atelierStory?.paragraphs || [];
  const notes = atelierStory?.notes || [];

  return (
    <main className="flex-1 min-h-0 flex flex-col justify-between max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin py-gutter-lg gap-gutter-md overflow-hidden">
      {/* Quiet Header Block */}
      <header className="shrink-0 flex flex-col gap-gutter-xs">
        <span className="font-mono text-mono-sm text-sand tracking-wider">
          {atelierStory?.eyebrow || 'THE ATELIER · STUDIO NOTES'}
        </span>
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
          {atelierStory?.title || 'The Atelier'}
        </h1>
        <p className="font-body text-body-md text-sand max-w-3xl">
          {atelierStory?.subtitle}
        </p>
      </header>

      {/* TWO-COLUMN EDITORIAL SPLIT */}
      <section className="flex-1 min-h-0 flex flex-col md:flex-row gap-gutter-xl items-stretch">
        {/* Left: Framed Studio Photograph */}
        <div className="w-full md:w-[46%] flex flex-col justify-between gap-gutter-sm min-h-0">
          <div className="relative flex-1 min-h-[240px] rounded border border-outline-variant/60 bg-espresso overflow-hidden">
            {atelierStory?.image && (
              <img
                src={resolveAtelierImage(atelierStory.image)}
                alt={atelierStory.title || 'BeSimcha Atelier studio bench'}
                className="w-full h-full object-cover object-center"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-transparent pointer-events-none" />
            {atelierStory?.imageCaption && (
              <div className="absolute bottom-gutter-md left-gutter-md px-gutter-sm py-1 rounded-sm bg-espresso/85 border border-outline-variant/60">
                <span className="font-mono text-[11px] text-sand tracking-wider">
                  {atelierStory.imageCaption}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quiet Walnut Story Card */}
        <article className="w-full md:w-[54%] bg-walnut border-t border-burnished-brass/60 p-gutter-xl flex flex-col justify-between gap-gutter-lg overflow-y-auto atelier-scroll">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-burnished-brass tracking-wider">
                STUDIO JOURNAL
              </span>
              <h2 className="font-display text-headline-lg text-parchment">
                Behind the Bench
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
            {notes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm border-t border-outline-variant/60 pt-gutter-md">
                {notes.map((n, idx) => (
                  <div
                    key={idx}
                    className="bg-espresso/60 border border-outline-variant/60 rounded-sm px-gutter-sm py-gutter-xs flex flex-col gap-0.5"
                  >
                    <span className="font-mono text-[10px] text-burnished-brass tracking-wider">
                      {n.label}
                    </span>
                    <span className="font-body text-body-sm text-parchment">{n.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-outline-variant/60 pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => onNavigate('dial-studio')}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                Enter Dial Studio →
              </button>
              <button
                type="button"
                onClick={() => onNavigate('on-watches')}
                className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
              >
                Read On Watches →
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* Quiet Bottom Navigation Strip */}
      <footer className="shrink-0 border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
        >
          ← The Workbench
        </button>

        <div className="flex items-center gap-gutter-md">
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
