import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Check, Sparkles, RotateCcw } from 'lucide-react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';
import { DEFAULT_IMAGINE_CONTENT } from '../../utils/imagineUtils.js';
import { ImagineExportModal } from './ImagineExportModal.jsx';

const BATCH_SIZE = 8;

export const ImagineView = ({
  imagine,
  seed,
  onChangeSeed,
  onBringToDialStudio,
}) => {
  const data = imagine || DEFAULT_IMAGINE_CONTENT;
  const sparkCategories = data.sparkCategories || DEFAULT_IMAGINE_CONTENT.sparkCategories;
  const galleryItems = data.galleryItems || DEFAULT_IMAGINE_CONTENT.galleryItems;

  const [stage, setStage] = useState(1); // 1: Spark, 2: Image (no Stage III)
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [exportOpen, setExportOpen] = useState(false);

  const sparkScrollRef = useRef(null);
  const galleryScrollRef = useRef(null);
  const sentinelRef = useRef(null);

  const selectedWords = seed?.words || [];
  const selectedImageIds = seed?.imageIds || [];
  const note = seed?.note || '';

  const selectedImages = useMemo(
    () =>
      selectedImageIds
        .map((id) => galleryItems.find((g) => g.id === id))
        .filter(Boolean),
    [selectedImageIds, galleryItems]
  );

  const visibleItems = useMemo(
    () => galleryItems.slice(0, visibleCount),
    [galleryItems, visibleCount]
  );

  const hasMore = visibleItems.length < galleryItems.length;

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
    if (sparkScrollRef.current) {
      sparkScrollRef.current.scrollTop = 0;
    }
    if (galleryScrollRef.current) {
      galleryScrollRef.current.scrollTop = 0;
    }
  }, [stage]);

  // Progressive batch loading via IntersectionObserver inside the scrollable gallery container
  useEffect(() => {
    if (stage !== 2 || !hasMore) return;
    const rootEl = galleryScrollRef.current;
    const targetEl = sentinelRef.current;
    if (!rootEl || !targetEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(galleryItems.length, prev + BATCH_SIZE));
        }
      },
      { root: rootEl, rootMargin: '120px' }
    );
    observer.observe(targetEl);
    return () => observer.disconnect();
  }, [stage, hasMore, galleryItems.length, visibleCount]);

  const toggleWord = (word) => {
    const exists = selectedWords.includes(word);
    const nextWords = exists
      ? selectedWords.filter((w) => w !== word)
      : [...selectedWords, word];
    onChangeSeed?.({ ...seed, words: nextWords });
  };

  const toggleImage = (id) => {
    const exists = selectedImageIds.includes(id);
    const nextIds = exists
      ? selectedImageIds.filter((x) => x !== id)
      : [...selectedImageIds, id];
    onChangeSeed?.({ ...seed, imageIds: nextIds });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-surface">
      {/* SUB-HEADER: STRICT 2-STEP PROGRESSION BAR */}
      <div className="shrink-0 h-11 bg-walnut border-b border-outline-variant/60">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-full relative flex items-center justify-center">
          <nav aria-label="Imagine Stages" className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setStage(1)}
              aria-current={stage === 1 ? 'step' : undefined}
              className={`inline-flex items-center gap-gutter-xs pb-0.5 transition-colors duration-state-change cursor-pointer ${
                stage === 1
                  ? 'text-burnished-brass border-b border-burnished-brass'
                  : 'text-sand hover:text-parchment border-b border-transparent'
              }`}
            >
              {stage === 1 && (
                <span className="w-1.5 h-1.5 rounded-full bg-burnished-brass" aria-hidden="true" />
              )}
              <span className={`font-label ${stage === 1 ? 'text-label-lg' : 'text-label-sm'}`}>
                I. Spark
              </span>
              <span className="hidden sm:inline font-body text-body-sm text-sand/70">
                (words &amp; seeds)
              </span>
            </button>

            <span className="w-10 h-px bg-outline/60 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setStage(2)}
              aria-current={stage === 2 ? 'step' : undefined}
              className={`inline-flex items-center gap-gutter-xs pb-0.5 transition-colors duration-state-change cursor-pointer ${
                stage === 2
                  ? 'text-burnished-brass border-b border-burnished-brass'
                  : 'text-sand hover:text-parchment border-b border-transparent'
              }`}
            >
              {stage === 2 && (
                <span className="w-1.5 h-1.5 rounded-full bg-burnished-brass" aria-hidden="true" />
              )}
              <span className={`font-label ${stage === 2 ? 'text-label-lg' : 'text-label-sm'}`}>
                II. Image
              </span>
              <span className="hidden sm:inline font-body text-body-sm text-sand/70">
                (visual mood)
              </span>
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onBringToDialStudio?.()}
            className="hidden sm:inline-block absolute right-gutter-md md:right-page-margin font-label text-label-sm text-sand hover:text-brass-soft transition-colors duration-state-change"
          >
            Skip →
          </button>
        </div>
      </div>

      {/* MAIN CREATIVE WORKSPACE */}
      {stage === 1 ? (
        <main className="flex-1 min-h-0 flex flex-col max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pt-gutter-lg gap-gutter-md overflow-hidden">
          <div className="shrink-0 flex flex-col items-center text-center gap-gutter-xs">
            <span className="font-mono text-mono-sm text-burnished-brass tracking-[0.2em] uppercase">
              Imagine · Stage I of II
            </span>
            <h1 className="font-headline italic text-headline-lg-mobile md:text-headline-lg text-parchment text-balance max-w-3xl leading-snug">
              {data.stage1Prompt || DEFAULT_IMAGINE_CONTENT.stage1Prompt}
            </h1>
          </div>

          <div
            ref={sparkScrollRef}
            data-testid="imagine-spark-scroll"
            className="flex-1 min-h-0 overflow-y-auto atelier-scroll pr-2"
          >
            <section
              aria-label="Seed word constellations"
              className="grid grid-cols-1 md:grid-cols-3 gap-x-gutter-xl gap-y-gutter-lg items-start pb-gutter-lg"
            >
              {sparkCategories.map((cat) => (
                <article
                  key={cat.id}
                  className="border-t border-outline-variant/70 pt-gutter-md flex flex-col gap-gutter-sm min-w-0"
                >
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-headline text-title-md text-parchment">
                      {cat.heading}
                    </h2>
                    <div className="flex items-baseline justify-between gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-burnished-brass tracking-widest uppercase">
                        {cat.label}
                      </span>
                      <span className="font-headline italic text-body-md text-sand truncate">
                        {cat.question}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
                    {(cat.words || []).map((word) => {
                      const active = selectedWords.includes(word);
                      return (
                        <button
                          key={word}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleWord(word)}
                          className={`px-gutter-sm py-gutter-xs rounded-sm border transition-colors duration-state-change cursor-pointer font-label text-label-sm ${
                            active
                              ? 'border-burnished-brass bg-walnut/85 text-parchment'
                              : 'border-outline-variant/70 text-sand hover:text-parchment hover:border-outline'
                          }`}
                        >
                          {word}
                        </button>
                      );
                    })}
                  </div>
                </article>
              ))}
            </section>
          </div>
        </main>
      ) : (
        <main className="flex-1 min-h-0 flex flex-col max-w-7xl w-full mx-auto px-gutter-lg md:px-page-margin pt-gutter-md gap-gutter-sm overflow-hidden">
          <div className="shrink-0 flex flex-col items-center text-center gap-gutter-xs">
            <span className="font-mono text-mono-sm text-burnished-brass tracking-[0.2em] uppercase">
              Imagine · Stage II of II
            </span>
            <h1 className="font-headline italic text-headline-sm text-parchment text-balance max-w-2xl">
              {data.stage2Prompt || DEFAULT_IMAGINE_CONTENT.stage2Prompt}
            </h1>
          </div>

          {/* Independently Scrollable Gallery with Quiet Sticky Status Strip */}
          <div
            ref={galleryScrollRef}
            data-testid="imagine-gallery-scroll"
            className="flex-1 min-h-0 overflow-y-auto atelier-scroll pr-2"
          >
            <div className="sticky top-0 z-20 bg-espresso/95 backdrop-blur-sm py-2 mb-3 flex items-center justify-between border-b border-outline-variant/40 font-mono text-[10.5px] text-sand/75">
              <span>{selectedImages.length} selected</span>
              <span>
                {visibleItems.length} / {galleryItems.length}
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md pb-gutter-lg">
              {visibleItems.map((item) => {
                const active = selectedImageIds.includes(item.id);
                const resolved = resolveAtelierImage(item.imageUrl);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleImage(item.id)}
                    className={`group flex flex-col text-left bg-walnut rounded border overflow-hidden transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass ${
                      active
                        ? 'border-burnished-brass ring-1 ring-burnished-brass/60'
                        : 'border-outline-variant/70 hover:border-outline'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-espresso shrink-0">
                      {resolved ? (
                        <img
                          src={resolved}
                          alt={item.label || item.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-surface-enter"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-mono text-[10px] text-sand/50">
                          No Image
                        </div>
                      )}

                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 right-2 w-6 h-6 rounded-full bg-burnished-brass text-on-burnished-brass flex items-center justify-center shadow"
                        >
                          <Check size={13} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>

                    <div
                      className={`shrink-0 px-gutter-md py-gutter-sm border-t flex flex-col gap-0.5 flex-1 ${
                        active ? 'border-burnished-brass/40' : 'border-outline-variant/50'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`font-headline text-label-lg tracking-widest uppercase truncate ${
                            active ? 'text-burnished-brass' : 'text-parchment'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.label && (
                          <span className="font-mono text-[9.5px] text-sand/70 shrink-0 hidden sm:inline">
                            {item.label}
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-body text-body-sm text-pretty leading-snug ${
                          active ? 'text-parchment' : 'text-sand'
                        }`}
                      >
                        {item.aphorism}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {hasMore && (
              <div
                ref={sentinelRef}
                className="py-4 flex items-center justify-center gap-3"
              >
                <span className="font-mono text-[10.5px] text-sand/70">
                  Loading more references…
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(galleryItems.length, prev + BATCH_SIZE))
                  }
                  className="px-3 py-1 rounded-sm border border-outline-variant text-sand hover:text-parchment hover:border-burnished-brass font-label text-label-sm transition-colors"
                >
                  Load more ({galleryItems.length - visibleItems.length} left)
                </button>
              </div>
            )}
          </div>
        </main>
      )}

      {/* ANCHORED BOTTOM DOCK */}
      <footer className="shrink-0 min-h-[64px] py-2 bg-walnut/95 border-t border-burnished-brass/35 shadow-[0_-8px_24px_rgba(0,0,0,0.35)]">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-full flex flex-wrap sm:flex-nowrap items-center justify-between gap-gutter-sm md:gap-gutter-md">
          {/* Left / Primary: Prominent Ideas Basket */}
          <div className="flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 rounded bg-espresso/95 border border-burnished-brass/60 ring-1 ring-burnished-brass/20 shadow-md min-w-0 flex-1 max-w-2xl">
            <div className="flex items-center gap-1.5 shrink-0 pr-2 border-r border-outline-variant/70">
              <Sparkles size={14} className="text-burnished-brass shrink-0" />
              <span className="font-mono text-[10.5px] tracking-[0.14em] uppercase text-burnished-brass font-medium whitespace-nowrap">
                Ideas Basket
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-burnished-brass/20 border border-burnished-brass/50 text-parchment leading-none">
                {selectedWords.length + selectedImages.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setStage(1)}
              className="px-2.5 py-1 rounded-sm bg-walnut border border-burnished-brass/35 hover:border-burnished-brass text-[12px] font-mono text-parchment truncate max-w-[180px] sm:max-w-[230px] transition-colors cursor-pointer"
              title={selectedWords.join(' · ') || 'Choose Spark words'}
            >
              Words:{' '}
              <span className="text-burnished-brass">
                {selectedWords.length > 0 ? selectedWords.join(' · ') : 'Pick words'}
              </span>
            </button>

            <span className="hidden md:inline text-outline shrink-0" aria-hidden="true">+</span>

            <button
              type="button"
              onClick={() => setStage(2)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-walnut border border-burnished-brass/35 hover:border-burnished-brass text-[12px] font-mono text-parchment transition-colors shrink-0 cursor-pointer"
              title={selectedImages.map((i) => i.title).join(', ') || 'Choose reference images'}
            >
              <span>Images:</span>
              {selectedImages.length > 0 ? (
                <span className="inline-flex items-center gap-1">
                  {selectedImages.slice(0, 3).map((img) => (
                    <img
                      key={img.id}
                      src={resolveAtelierImage(img.imageUrl)}
                      alt={img.label || img.title}
                      className="w-6 h-6 rounded-xs object-cover border border-burnished-brass/70"
                    />
                  ))}
                  {selectedImages.length > 3 && (
                    <span className="text-burnished-brass">+{selectedImages.length - 3}</span>
                  )}
                </span>
              ) : (
                <span className="text-sand/80">Pick images</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeSeed?.({ words: [], imageIds: [], note: '' })}
              disabled={selectedWords.length === 0 && selectedImageIds.length === 0 && !note}
              title="Clear Ideas Basket & start fresh"
              aria-label="Refresh ideas basket"
              className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-outline-variant bg-walnut/80 text-sand hover:text-parchment hover:border-burnished-brass disabled:opacity-35 disabled:cursor-not-allowed font-label text-label-sm whitespace-nowrap transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>

          {/* Right: Clear Stage-Specific Action Hierarchy */}
          <div className="flex items-center gap-2 shrink-0">
            {stage === 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-outline-variant/70 bg-transparent text-sand hover:border-burnished-brass hover:text-parchment font-label text-label-sm whitespace-nowrap transition-colors"
                >
                  Continue Creating in AI
                </button>
                <button
                  type="button"
                  onClick={() => setStage(2)}
                  className="inline-flex items-center gap-1 px-4 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm font-medium whitespace-nowrap transition-colors"
                >
                  Continue to Stage II →
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onBringToDialStudio?.()}
                  className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-sm border border-outline-variant/70 bg-transparent text-sand hover:border-burnished-brass hover:text-parchment font-label text-label-sm whitespace-nowrap transition-colors"
                >
                  Bring into Dial Studio →
                </button>
                <button
                  type="button"
                  onClick={() => setExportOpen(true)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm whitespace-nowrap transition-colors"
                >
                  Continue Creating in AI ↗
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      <ImagineExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        template={data.aiPromptTemplate}
        words={selectedWords}
        selectedImages={selectedImages}
        note={note}
        onChangeNote={(nextNote) => onChangeSeed?.({ ...seed, note: nextNote })}
      />
    </div>
  );
};
