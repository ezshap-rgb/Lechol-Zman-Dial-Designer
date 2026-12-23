import React, { useState, useRef, useEffect } from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const HomeWorkbench = ({
  workbench,
  collectionBox,
  watchStories,
  onNavigate,
  onOpenStoryById,
}) => {
  const [activeWatchIdx, setActiveWatchIdx] = useState(2);
  const [activeBoxIdx, setActiveBoxIdx] = useState(0);
  const [detailIndex, setDetailIndex] = useState(null);

  const tableTrackRef = useRef(null);

  const primaryScene = workbench?.scenes?.[0] || null;
  const featured = workbench?.featuredWatches || [];
  const boxWatches = collectionBox?.watches || [];
  const pinnedBoxWatches = boxWatches.filter((w) => w.showOnBox !== false);

  const safeWatchIdx =
    featured.length > 0 ? Math.min(activeWatchIdx, featured.length - 1) : 0;
  const safeBoxIdx =
    pinnedBoxWatches.length > 0
      ? Math.min(activeBoxIdx, pinnedBoxWatches.length - 1)
      : 0;

  const activeWatch = featured[safeWatchIdx];
  const activeBoxWatch = pinnedBoxWatches[safeBoxIdx];

  useEffect(() => {
    const track = tableTrackRef.current;
    if (!track) return;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        track.scrollLeft += e.deltaY;
      }
    };
    track.addEventListener('wheel', onWheel, { passive: false });
    return () => track.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && detailIndex !== null) {
        setDetailIndex(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailIndex]);

  const scrollToPanel = (panelIdx) => {
    const track = tableTrackRef.current;
    if (!track) return;
    track.scrollTo({ left: panelIdx * track.clientWidth, behavior: 'smooth' });
  };

  const getWatchCoord = (watch) => {
    const c = watch?.coords?.[0] || { left: '50%', top: '50%' };
    return {
      left: c.left || '50%',
      top: c.top || '50%',
    };
  };

  const activeCoord = activeWatch ? getWatchCoord(activeWatch) : { left: '50%', top: '50%' };
  const activeLeftPct = parseFloat(activeCoord.left) || 50;

  const boxLeftPct = activeBoxWatch ? parseFloat(activeBoxWatch.boxLeft) || 50 : 50;
  const detailWatch = detailIndex !== null && boxWatches[detailIndex] ? boxWatches[detailIndex] : null;

  return (
    <main className="flex-1 min-h-0 flex flex-col">
      {/* ABOVE-THE-FOLD HERO: THE MAHOGANY WORKBENCH (HORIZONTAL TABLE PAN) */}
      <section
        aria-label="The Mahogany Workbench"
        className="relative w-full flex-1 min-h-0 overflow-hidden bg-espresso"
      >
        <div
          ref={tableTrackRef}
          className="w-full h-full flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar"
        >
          {/* PANEL 1: FEATURED WORKBENCH (SINGLE VIEW) */}
          <div className="relative w-full h-full shrink-0 snap-start flex flex-col justify-end overflow-hidden">
            {primaryScene?.image && (
              <img
                src={resolveAtelierImage(primaryScene.image)}
                alt={primaryScene.label || 'Mahogany watchmaker workbench'}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            )}

            {/* Subtle edge scrims for calm text legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/20 to-espresso/35 pointer-events-none" />

            {/* Interactive Watch Hotspots Layer */}
            <div className="absolute inset-0 z-20">
              {featured.map((w, idx) => {
                const coord = getWatchCoord(w);
                const isActive = idx === safeWatchIdx;
                return (
                  <button
                    key={w.id || idx}
                    type="button"
                    aria-label={`Inspect ${w.title}`}
                    onClick={() => setActiveWatchIdx(idx)}
                    style={{ left: coord.left, top: coord.top }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center focus-visible:outline focus-visible:outline-1 focus-visible:outline-parchment transition-colors duration-state-change ${
                      isActive
                        ? 'bg-burnished-brass border border-brass-soft text-on-burnished-brass'
                        : 'bg-espresso/60 border border-burnished-brass/70 text-burnished-brass hover:bg-burnished-brass hover:text-on-burnished-brass'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-current" aria-hidden="true" />
                  </button>
                );
              })}

              {/* Active Floating Tooltip */}
              {activeWatch && (
                <div
                  role="tooltip"
                  style={{
                    left: `${Math.max(12, Math.min(88, activeLeftPct))}%`,
                    top: `calc(${activeCoord.top} - 22px)`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-full px-gutter-md py-gutter-sm rounded bg-espresso/90 backdrop-blur-md border border-outline/45 flex flex-col gap-gutter-xs max-w-[240px] z-30 transition-all duration-state-change whitespace-nowrap"
                >
                  <span className="font-headline text-title-md text-parchment leading-tight">
                    {activeWatch.title}
                  </span>
                  <span className="font-body text-body-sm text-sand">
                    {activeWatch.spec}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const fallbackId = watchStories?.[0]?.id;
                      onOpenStoryById?.(activeWatch.storyId || fallbackId);
                    }}
                    className="text-left font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change inline-flex items-center gap-gutter-xs"
                  >
                    <span>Read Story →</span>
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Whisper-Quiet Hero Bar */}
            <div className="relative z-20 max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pb-gutter-xl pt-gutter-lg flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg pointer-events-none">
              <div className="flex flex-col gap-gutter-xs max-w-xl pointer-events-auto">
                <div className="flex flex-wrap items-baseline gap-x-gutter-md gap-y-gutter-xs">
                  <h1 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
                    {workbench?.title || 'The Atelier'}
                  </h1>
                  <span className="font-mono text-mono-sm text-sand">
                    {workbench?.pronunciation || 'a·te·lier · /ˌatəlˈyā/'}
                  </span>
                </div>
                <p className="font-body text-body-md text-sand text-pretty">
                  {workbench?.subtitle ||
                    'A studio where an artist or craftsman creates and brings ideas to life.'}
                </p>
                <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                  <span className="font-mono text-mono-sm text-sand/80 tracking-wider uppercase">
                    Our Story
                  </span>
                  <span className="text-outline select-none" aria-hidden="true">
                    —
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('atelier')}
                    className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                  >
                    The Atelier
                  </button>
                  <span className="text-outline select-none" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('on-watches')}
                    className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                  >
                    On Watches
                  </button>
                </div>
              </div>
            </div>

            {/* Middle-Right Horizontal Scroll Arrow */}
            <button
              type="button"
              onClick={() => scrollToPanel(1)}
              aria-label="Scroll right on the table to the collection box"
              className="absolute right-gutter-lg top-1/2 -translate-y-1/2 z-30 h-10 px-gutter-md rounded-full inline-flex items-center gap-gutter-xs bg-espresso/75 backdrop-blur-md border border-outline/50 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-sm whitespace-nowrap hidden sm:inline">
                Full Collection
              </span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          {/* PANEL 2: OPEN COLLECTION BOX ON THE TABLE (SINGLE VIEW) */}
          <div className="relative w-full h-full shrink-0 snap-start flex flex-col justify-end overflow-hidden">
            {collectionBox?.boxImage && (
              <img
                src={resolveAtelierImage(collectionBox.boxImage)}
                alt="Dark mahogany workbench with open collector watch display box"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/20 to-espresso/35 pointer-events-none" />

            {/* Middle-Left Horizontal Scroll Arrow */}
            <button
              type="button"
              onClick={() => scrollToPanel(0)}
              aria-label="Scroll left on the table back to the workbench"
              className="absolute left-gutter-lg top-1/2 -translate-y-1/2 z-30 h-10 px-gutter-md rounded-full inline-flex items-center gap-gutter-xs bg-espresso/75 backdrop-blur-md border border-outline/50 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_left
              </span>
              <span className="font-label text-label-sm whitespace-nowrap hidden sm:inline">
                Workbench
              </span>
            </button>

            {/* Interactive Box Watch Hotspots (all collection watches directly clickable) */}
            <div className="absolute inset-0 z-20">
              {pinnedBoxWatches.map((item, idx) => {
                const isActive = idx === safeBoxIdx;
                return (
                  <button
                    key={item.id || idx}
                    type="button"
                    aria-label={`Inspect ${item.title} in Box`}
                    onClick={() => setActiveBoxIdx(idx)}
                    style={{ left: item.boxLeft || '50%', top: item.boxTop || '50%' }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center focus-visible:outline focus-visible:outline-1 focus-visible:outline-parchment transition-colors duration-state-change ${
                      isActive
                        ? 'bg-burnished-brass border border-brass-soft text-on-burnished-brass'
                        : 'bg-espresso/60 border border-burnished-brass/70 text-burnished-brass hover:bg-burnished-brass hover:text-on-burnished-brass'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-current" aria-hidden="true" />
                  </button>
                );
              })}

              {activeBoxWatch && (
                <div
                  role="tooltip"
                  style={{
                    left: `${Math.max(12, Math.min(88, boxLeftPct))}%`,
                    top: `calc(${activeBoxWatch.boxTop || '50%'} - 22px)`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-full px-gutter-md py-gutter-sm rounded bg-espresso/90 backdrop-blur-md border border-outline/45 flex flex-col gap-gutter-xs max-w-[240px] z-30 transition-all duration-state-change whitespace-nowrap"
                >
                  <span className="font-headline text-title-md text-parchment leading-tight">
                    {activeBoxWatch.title}
                  </span>
                  <span className="font-body text-body-sm text-sand">
                    {activeBoxWatch.boxSpec || activeBoxWatch.dialSpec}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = boxWatches.findIndex((w) => w.id === activeBoxWatch.id);
                      if (idx >= 0) setDetailIndex(idx);
                    }}
                    className="text-left font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change inline-flex items-center gap-gutter-xs"
                  >
                    <span>Inspect Watch →</span>
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Whisper-Quiet Bar (Box Panel) */}
            <div className="relative z-20 max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pb-gutter-xl pt-gutter-lg flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg pointer-events-none">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
                  {collectionBox?.title || 'The Collection'}
                </h2>
                <p className="font-body text-body-md text-sand">
                  {collectionBox?.subtitle || 'Pieces in dark mahogany & brass.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT BOTTOM DOCK: TWO PROMINENT ROOM DOORWAYS (NO FOOTER) */}
      <section aria-label="Atelier Rooms" className="shrink-0 bg-surface py-gutter-md">
        <div className="max-w-6xl mx-auto px-gutter-lg md:px-page-margin">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-xl items-stretch">
            {/* Room 1: THE WORKBENCH */}
            <article className="bg-transparent border-t border-burnished-brass px-gutter-xl py-gutter-md flex flex-col items-center text-center justify-between gap-gutter-md h-full">
              <div className="flex flex-col items-center gap-gutter-xs">
                <h2 className="font-headline text-headline-lg text-parchment">
                  The Workbench
                </h2>
                <p className="font-body text-body-md text-sand text-pretty">
                  Imagine, design, assemble, and pair.
                </p>
              </div>
              <nav aria-label="Workbench Studios" className="flex flex-wrap items-center justify-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => onNavigate('imagine')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Imagine →
                </button>
                <span className="text-outline select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('dial-studio')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Dial Studio →
                </button>
                <span className="text-outline select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('watch-builder')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Watch Builder →
                </button>
                <span className="text-outline select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('strap-lab')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Strap Lab →
                </button>
              </nav>
            </article>

            {/* Room 2: THE LIBRARY */}
            <article className="bg-transparent border-t border-outline/70 px-gutter-xl py-gutter-md flex flex-col items-center text-center justify-between gap-gutter-md h-full">
              <div className="flex flex-col items-center gap-gutter-xs">
                <h2 className="font-headline text-headline-lg text-parchment">
                  The Library
                </h2>
                <p className="font-body text-body-md text-sand text-pretty">
                  Understanding collecting, watch anatomy, and the tools of the bench.
                </p>
              </div>
              <nav aria-label="Library Sections" className="flex flex-wrap items-center justify-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => onNavigate('collecting')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Collecting
                </button>
                <span className="text-outline select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('anatomy')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Anatomy
                </button>
                <span className="text-outline select-none" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('tools')}
                  className="whitespace-nowrap tracking-normal font-label text-label-lg text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change"
                >
                  Tools
                </button>
              </nav>
            </article>
          </div>
        </div>
      </section>

      {/* INDIVIDUAL WATCH DETAIL MODAL */}
      {detailWatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-watch-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailIndex(null);
          }}
          className="fixed inset-0 z-[60] bg-espresso/90 backdrop-blur-md flex items-center justify-center p-gutter-lg"
        >
          <div className="w-full max-w-2xl bg-surface-container border border-outline/50 rounded-md overflow-hidden flex flex-col">
            <div className="px-gutter-xl py-gutter-md border-b border-outline-variant/60 flex items-center justify-between gap-gutter-md">
              <span className="font-mono text-mono-sm text-burnished-brass uppercase tracking-wider">
                {detailWatch.slot || `Slot ${detailIndex + 1}`} · Collector Box
              </span>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() =>
                    setDetailIndex((prev) => (prev - 1 + boxWatches.length) % boxWatches.length)
                  }
                  aria-label="Previous watch in box"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-outline-variant text-sand hover:border-burnished-brass hover:text-parchment transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailIndex((prev) => (prev + 1) % boxWatches.length)}
                  aria-label="Next watch in box"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-outline-variant text-sand hover:border-burnished-brass hover:text-parchment transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailIndex(null)}
                  aria-label="Close watch detail"
                  className="ml-gutter-xs w-8 h-8 rounded-full flex items-center justify-center border border-outline-variant text-parchment hover:border-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>

            <div className="px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
              <div className="flex items-start gap-gutter-lg">
                {detailWatch.photo && (
                  <img
                    src={resolveAtelierImage(detailWatch.photo)}
                    alt={detailWatch.title}
                    className="w-24 h-24 rounded-sm object-cover border border-outline-variant shrink-0"
                  />
                )}
                <div className="flex flex-col gap-gutter-xs">
                  <h3 id="detail-watch-title" className="font-display text-headline-lg text-parchment">
                    {detailWatch.title}
                  </h3>
                  <p className="font-body text-body-md text-sand">{detailWatch.subtitle}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md border-y border-outline-variant/60 py-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-sand">Case</span>
                  <span className="font-body text-body-md text-parchment">
                    {detailWatch.caseSpec}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-sand">Dial</span>
                  <span className="font-body text-body-md text-parchment">
                    {detailWatch.dialSpec}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-sand">Movement</span>
                  <span className="font-body text-body-md text-parchment">
                    {detailWatch.movementSpec}
                  </span>
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-sand">Strap</span>
                  <span className="font-body text-body-md text-parchment">
                    {detailWatch.strapSpec}
                  </span>
                </div>
              </div>

              <p className="font-body text-body-md text-sand leading-relaxed">
                {detailWatch.story}
              </p>
            </div>

            <div className="px-gutter-xl py-gutter-md bg-walnut/60 border-t border-outline-variant/60 flex items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => setDetailIndex(null)}
                className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
              >
                ← Back to Collector Box
              </button>
              <button
                type="button"
                onClick={() => {
                  setDetailIndex(null);
                  onNavigate('watch-builder');
                }}
                className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                Open in Watch Builder →
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
