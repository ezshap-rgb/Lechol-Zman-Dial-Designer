import React, { useState, useRef, useEffect } from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const HomeWorkbench = ({
  workbench,
  collectionBox,
  watchStories,
  onNavigate,
  onOpenStoryById,
}) => {
  const [currentScene, setCurrentScene] = useState(0);
  const [activeWatchIdx, setActiveWatchIdx] = useState(2);
  const [activeBoxIdx, setActiveBoxIdx] = useState(0);
  const [closeupOpen, setCloseupOpen] = useState(false);
  const [detailIndex, setDetailIndex] = useState(null);

  const tableTrackRef = useRef(null);

  const scenes = workbench?.scenes || [];
  const featured = workbench?.featuredWatches || [];
  const boxWatches = collectionBox?.watches || [];
  const pinnedBoxWatches = boxWatches.filter((w) => w.showOnBox);

  const safeSceneIdx = scenes.length > 0 ? currentScene % scenes.length : 0;
  const safeWatchIdx =
    featured.length > 0 ? Math.min(activeWatchIdx, featured.length - 1) : 0;
  const safeBoxIdx =
    pinnedBoxWatches.length > 0
      ? Math.min(activeBoxIdx, pinnedBoxWatches.length - 1)
      : 0;

  const activeScene = scenes[safeSceneIdx];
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
      if (e.key === 'Escape') {
        if (detailIndex !== null) setDetailIndex(null);
        else if (closeupOpen) setCloseupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailIndex, closeupOpen]);

  const scrollToPanel = (panelIdx) => {
    const track = tableTrackRef.current;
    if (!track) return;
    track.scrollTo({ left: panelIdx * track.clientWidth, behavior: 'smooth' });
  };

  const getWatchCoord = (watch, sIdx) => {
    const c = watch?.coords?.[sIdx] || watch?.coords?.[0] || { left: '50%', top: '50%' };
    return {
      left: c.left || '50%',
      top: c.top || '50%',
    };
  };

  const activeCoord = activeWatch ? getWatchCoord(activeWatch, safeSceneIdx) : { left: '50%', top: '50%' };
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
          {/* PANEL 1: FEATURED WORKBENCH */}
          <div className="relative w-full h-full shrink-0 snap-start flex flex-col justify-end overflow-hidden">
            {activeScene?.image && (
              <img
                src={resolveAtelierImage(activeScene.image)}
                alt={activeScene.label || 'Mahogany watchmaker workbench'}
                className="absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-surface-enter ease-surface-enter"
              />
            )}

            {/* Subtle edge scrims */}
            <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/20 to-espresso/35 pointer-events-none" />

            {/* Interactive Watch Hotspots Layer */}
            <div className="absolute inset-0 z-20">
              {featured.map((w, idx) => {
                const coord = getWatchCoord(w, safeSceneIdx);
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

              {/* Active Floating Tooltip (positioned cleanly above the dot) */}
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
            <div className="relative z-20 max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pb-gutter-lg pt-gutter-lg flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg pointer-events-none">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
                  {workbench?.title || 'The Workbench'}
                </h1>
                <p className="font-body text-body-md text-sand">
                  {workbench?.subtitle || 'Craft, form, and story.'}
                </p>
              </div>

              {scenes.length > 1 && (
                <div className="pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => setCurrentScene((prev) => (prev + 1) % scenes.length)}
                    className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-espresso/75 backdrop-blur-md border border-outline/40 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
                  >
                    <span className="font-label text-label-lg">Rotate Scene ↻</span>
                  </button>
                </div>
              )}
            </div>

            {/* Middle-Right Horizontal Scroll Pill */}
            <button
              type="button"
              onClick={() => scrollToPanel(1)}
              aria-label="Scroll right on the table to the full collection box"
              className="absolute right-gutter-lg top-1/2 -translate-y-1/2 z-30 h-10 px-gutter-md rounded-full inline-flex items-center gap-gutter-xs bg-espresso/75 backdrop-blur-md border border-outline/50 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-sm whitespace-nowrap">Full Collection</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          {/* PANEL 2: OPEN COLLECTION BOX ON THE TABLE */}
          <div className="relative w-full h-full shrink-0 snap-start flex flex-col justify-end overflow-hidden">
            {collectionBox?.boxImage && (
              <img
                src={resolveAtelierImage(collectionBox.boxImage)}
                alt="Dark mahogany workbench with open collector watch display box"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-espresso via-espresso/20 to-espresso/35 pointer-events-none" />

            {/* Middle-Left Horizontal Scroll Pill */}
            <button
              type="button"
              onClick={() => scrollToPanel(0)}
              aria-label="Scroll left on the table back to the workbench"
              className="absolute left-gutter-lg top-1/2 -translate-y-1/2 z-30 h-10 px-gutter-md rounded-full inline-flex items-center gap-gutter-xs bg-espresso/75 backdrop-blur-md border border-outline/50 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                chevron_left
              </span>
              <span className="font-label text-label-sm whitespace-nowrap">Workbench</span>
            </button>

            {/* Interactive Box Watch Hotspots */}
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
            <div className="relative z-20 max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pb-gutter-lg pt-gutter-lg flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-lg pointer-events-none">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-display text-display-lg-mobile md:text-display-lg text-parchment">
                  {collectionBox?.title || 'The Collection'}
                </h2>
                <p className="font-body text-body-md text-sand">
                  {collectionBox?.subtitle || 'Ten pieces in dark mahogany & brass.'}
                </p>
              </div>

              <div className="pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setCloseupOpen(true)}
                  className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-espresso/75 backdrop-blur-md border border-outline/40 text-parchment hover:border-burnished-brass hover:text-brass-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change ease-state-change"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    zoom_in
                  </span>
                  <span className="font-label text-label-lg">Close-up View</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT BOTTOM DOCK: STUDIO ENTRY CARDS + LIBRARY STRIP */}
      <section aria-label="Atelier Studios and Library" className="shrink-0 bg-surface pt-gutter-md pb-gutter-sm">
        <div className="max-w-7xl mx-auto px-gutter-lg md:px-page-margin flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <article className="bg-surface-container border-t border-outline-variant px-gutter-lg py-gutter-md flex flex-col justify-between gap-gutter-sm h-full hover:border-burnished-brass/50 transition-colors duration-state-change">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-title-md text-parchment">Dial Studio</h2>
                <p className="font-body text-body-sm text-sand text-pretty">
                  Design layered dials, textures, indices, and light.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('dial-studio')}
                className="self-start inline-flex items-center gap-gutter-xs text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change font-label text-label-sm"
              >
                Enter →
              </button>
            </article>

            <article className="bg-surface-container border-t border-outline-variant px-gutter-lg py-gutter-md flex flex-col justify-between gap-gutter-sm h-full hover:border-burnished-brass/50 transition-colors duration-state-change">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-title-md text-parchment">Watch Builder</h2>
                <p className="font-body text-body-sm text-sand text-pretty">
                  Pair dials with cases, hands, and proportions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('watch-builder')}
                className="self-start inline-flex items-center gap-gutter-xs text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change font-label text-label-sm"
              >
                Enter →
              </button>
            </article>

            <article className="bg-surface-container border-t border-outline-variant px-gutter-lg py-gutter-md flex flex-col justify-between gap-gutter-sm h-full hover:border-burnished-brass/50 transition-colors duration-state-change">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-title-md text-parchment">Strap Lab</h2>
                <p className="font-body text-body-sm text-sand text-pretty">
                  Swap straps and bracelets to test the silhouette.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('strap-lab')}
                className="self-start inline-flex items-center gap-gutter-xs text-burnished-brass hover:text-brass-soft transition-colors duration-state-change ease-state-change font-label text-label-sm"
              >
                Enter →
              </button>
            </article>
          </div>

          <nav
            aria-label="Reading and Learning Library"
            className="border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center justify-center gap-gutter-md"
          >
            <button
              type="button"
              onClick={() => onOpenStoryById?.(watchStories?.[2]?.id || watchStories?.[0]?.id)}
              className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
            >
              On Watches
            </button>
            <span className="text-outline-variant select-none" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('collecting')}
              className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
            >
              Collecting
            </button>
            <span className="text-outline-variant select-none" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('anatomy')}
              className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
            >
              Anatomy
            </button>
            <span className="text-outline-variant select-none" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
            >
              Tools
            </button>
            <span className="text-outline-variant select-none" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={() => onNavigate('atelier')}
              className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
            >
              The Atelier
            </button>
          </nav>
        </div>
      </section>

      {/* CLOSE-UP VIEW OF COLLECTOR BOX MODAL */}
      {closeupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="closeup-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCloseupOpen(false);
          }}
          className="fixed inset-0 z-50 bg-espresso/95 backdrop-blur-md flex flex-col justify-center p-gutter-lg md:p-page-margin"
        >
          <div className="max-w-5xl w-full mx-auto flex flex-col gap-gutter-md">
            <div className="flex items-end justify-between gap-gutter-lg border-b border-outline-variant/60 pb-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h2
                  id="closeup-modal-title"
                  className="font-display text-headline-lg-mobile md:text-headline-lg text-parchment"
                >
                  The Collector Box — Close-up
                </h2>
                <p className="font-body text-body-sm text-sand">
                  Select any timepiece in the mahogany tray to inspect its craft and story.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCloseupOpen(false)}
                aria-label="Close close-up view"
                className="w-10 h-10 rounded-full flex items-center justify-center bg-walnut border border-outline/50 text-parchment hover:border-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="relative w-full aspect-video max-h-[72vh] rounded-md overflow-hidden border border-outline-variant bg-surface-container">
              {collectionBox?.closeupImage && (
                <img
                  src={resolveAtelierImage(collectionBox.closeupImage)}
                  alt="Close-up view of the open mahogany watch collector box"
                  className="w-full h-full object-cover object-center"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/50 via-transparent to-transparent pointer-events-none" />
              <div className="absolute inset-0 z-10">
                {boxWatches.map((w, idx) => (
                  <button
                    key={w.id || idx}
                    type="button"
                    aria-label={`${w.slot}: ${w.title}`}
                    onClick={() => setDetailIndex(idx)}
                    style={{ left: w.closeupLeft || '50%', top: w.closeupTop || '50%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center bg-espresso/80 border border-burnished-brass text-parchment hover:bg-burnished-brass hover:text-on-burnished-brass transition-colors duration-state-change"
                  >
                    <span className="font-mono text-mono-sm">{idx + 1}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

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
                  setCloseupOpen(false);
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
