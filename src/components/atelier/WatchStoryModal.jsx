import React, { useState, useEffect } from 'react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

export const WatchStoryModal = ({
  isOpen,
  stories = [],
  storyIndex = 0,
  onChangeIndex,
  onClose,
  onNavigate,
}) => {
  const [viewIndex, setViewIndex] = useState(0);

  useEffect(() => {
    setViewIndex(0);
  }, [storyIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
      else if (e.key === 'ArrowRight' && stories.length > 1) {
        onChangeIndex?.((storyIndex + 1) % stories.length);
      } else if (e.key === 'ArrowLeft' && stories.length > 1) {
        onChangeIndex?.((storyIndex - 1 + stories.length) % stories.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, onChangeIndex, storyIndex, stories.length]);

  if (!isOpen || !stories.length) return null;

  const safeIdx = ((storyIndex % stories.length) + stories.length) % stories.length;
  const story = stories[safeIdx];
  const views = story?.views || [];
  const activeView = views[viewIndex] || views[0];

  return (
    <div
      className="fixed inset-0 z-50 pt-14 flex items-center justify-center p-gutter-lg bg-espresso/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="story-watch-title"
        className="relative w-full max-w-[920px] max-h-[82vh] md:max-h-[580px] bg-walnut border border-burnished-brass/30 rounded-md overflow-hidden flex flex-col md:flex-row"
      >
        {/* Quiet Top-Right Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close story modal"
          className="absolute top-gutter-md right-gutter-md z-20 w-8 h-8 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-espresso/60 focus-visible:outline focus-visible:outline-1 focus-visible:outline-burnished-brass transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            close
          </span>
        </button>

        {/* LEFT COLUMN (~48%): CRISP CLOSE-UP PHOTO + THUMBNAIL TOGGLES */}
        <div className="w-full md:w-[48%] bg-espresso p-gutter-lg flex flex-col justify-between gap-gutter-md shrink-0">
          <div className="relative flex-1 min-h-[240px] max-h-[420px] rounded-sm overflow-hidden bg-surface flex items-center justify-center">
            {activeView?.src ? (
              <img
                src={resolveAtelierImage(activeView.src)}
                alt={activeView.alt || story.title}
                className="w-full h-full object-cover object-center transition-opacity duration-state-change"
              />
            ) : (
              <span className="font-mono text-mono-sm text-sand/60">No photo set</span>
            )}
          </div>

          {views.length > 0 && (
            <div role="tablist" aria-label="Watch photography views" className="grid grid-cols-3 gap-gutter-sm">
              {views.slice(0, 3).map((v, idx) => {
                const selected = idx === viewIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setViewIndex(idx)}
                    className={`flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border transition-colors duration-state-change min-w-0 ${
                      selected
                        ? 'bg-walnut border-burnished-brass/60 text-parchment'
                        : 'bg-surface-container border-outline-variant/60 text-sand hover:text-parchment hover:border-outline'
                    }`}
                  >
                    {v.src && (
                      <img
                        src={resolveAtelierImage(v.src)}
                        alt=""
                        className="w-6 h-6 rounded-xs object-cover shrink-0"
                      />
                    )}
                    <span className="font-mono text-mono-sm truncate">
                      {v.label || `View ${idx + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (~52%): EDITORIAL JOURNAL ENTRY */}
        <div className="w-full md:w-[52%] px-gutter-xl py-gutter-xl flex flex-col justify-between gap-gutter-md overflow-y-auto atelier-scroll">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs pr-gutter-xl">
              <span className="font-mono text-mono-sm text-sand tracking-wider">
                {story.eyebrow}
              </span>
              <h1 id="story-watch-title" className="font-display text-headline-lg text-parchment">
                {story.title}
              </h1>
            </div>

            <div className="border-t border-outline-variant/70" />

            <div className="flex flex-col gap-gutter-md">
              {story.p1 && (
                <p className="font-body text-body-md text-parchment leading-relaxed">
                  {story.p1}
                </p>
              )}
              {story.p2 && (
                <p className="font-body text-body-md text-sand leading-relaxed">
                  {story.p2}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-md pt-gutter-sm">
            <div className="border-t border-outline-variant/60 pt-gutter-sm flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs">
              <span className="font-mono text-mono-sm text-sand">{story.dial}</span>
              <span className="text-outline-variant select-none" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-mono-sm text-sand">{story.caseSpec}</span>
              <span className="text-outline-variant select-none" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-mono-sm text-sand">{story.strap}</span>
            </div>

            <div className="border-t border-outline-variant/60 pt-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-lg">
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onNavigate?.('strap-lab');
                  }}
                  className="font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors duration-state-change"
                >
                  Open in Strap Lab →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose?.();
                    onNavigate?.('watch-builder');
                  }}
                  className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                >
                  Inspect Build →
                </button>
              </div>

              {stories.length > 1 && (
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => onChangeIndex?.((safeIdx - 1 + stories.length) % stories.length)}
                    aria-label="Previous watch story"
                    className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                  >
                    ← Prev
                  </button>
                  <span className="text-outline-variant select-none" aria-hidden="true">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeIndex?.((safeIdx + 1) % stories.length)}
                    aria-label="Next watch story"
                    className="font-label text-label-sm text-sand hover:text-parchment transition-colors duration-state-change"
                  >
                    Next →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
