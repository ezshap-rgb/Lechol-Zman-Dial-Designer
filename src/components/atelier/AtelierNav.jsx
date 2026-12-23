import React from 'react';
import { BESIMCHA_LOGO_SRC } from '../../data/atelierAssets.js';
import { HeaderAudioControl } from './HeaderAudioControl.jsx';

const STORY_ITEMS = [
  { id: 'atelier', label: 'The Atelier' },
  { id: 'on-watches', label: 'On Watches' },
];

const WORKBENCH_ITEMS = [
  { id: 'imagine', label: 'Imagine' },
  { id: 'dial-studio', label: 'Dial Studio' },
  { id: 'watch-builder', label: 'Watch Builder' },
  { id: 'strap-lab', label: 'Strap Lab' },
];

const LIBRARY_ITEMS = [
  { id: 'collecting', label: 'Collecting' },
  { id: 'anatomy', label: 'Anatomy' },
  { id: 'tools', label: 'Tools' },
];

const VARIANT_STYLES = {
  story: {
    rowGap: 'gap-2.5 lg:gap-3.5',
    dotClass: 'text-outline',
    linkBase: 'font-label text-[12.5px] leading-none tracking-[0.02em] font-normal',
    inactive: 'text-sand hover:text-parchment',
  },
  workbench: {
    rowGap: 'gap-3.5 lg:gap-5',
    dotClass: 'text-outline',
    linkBase: 'font-label text-[14.5px] leading-none tracking-[0.015em] font-medium',
    inactive: 'text-parchment hover:text-brass-soft',
  },
  library: {
    rowGap: 'gap-3 lg:gap-4',
    dotClass: 'text-outline',
    linkBase: 'font-display italic text-[17.5px] leading-none font-medium tracking-[0.01em]',
    inactive: 'text-parchment/85 hover:text-parchment',
  },
};

const NavGroup = ({
  label,
  ariaLabel,
  items,
  variant = 'story',
  accent = false,
  activeView,
  onNavigate,
  onOpenStories,
}) => {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.story;
  const lineClass = accent
    ? 'h-px flex-1 min-w-[14px] bg-burnished-brass/40'
    : 'h-px flex-1 min-w-[14px] bg-outline-variant/80';

  return (
    <nav aria-label={ariaLabel} className="flex flex-col items-center gap-1.5 min-w-0">
      <div className="flex items-center gap-2.5 w-full">
        <span className={lineClass} aria-hidden="true" />
        <span
          className={`font-mono text-[9.5px] leading-none tracking-[0.22em] uppercase whitespace-nowrap ${
            accent ? 'text-burnished-brass' : 'text-sand/75'
          }`}
        >
          {label}
        </span>
        <span className={lineClass} aria-hidden="true" />
      </div>

      <div className={`flex items-center justify-center min-h-[22px] ${styles.rowGap}`}>
        {items.map((item, idx) => {
          const active = !item.isModal && activeView === item.id;
          return (
            <React.Fragment key={item.id}>
              {idx > 0 && (
                <span
                  className={`${styles.dotClass} font-label text-[14px] select-none leading-none pb-1`}
                  aria-hidden="true"
                >
                  ·
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  if (item.isModal) onOpenStories?.();
                  else onNavigate(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative pb-1 ${styles.linkBase} transition-colors duration-state-change whitespace-nowrap ${
                  active ? 'text-burnished-brass' : styles.inactive
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 bottom-0 h-[1.5px] bg-burnished-brass rounded-full"
                    aria-hidden="true"
                  />
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
};

export const AtelierNav = ({
  activeView,
  onNavigate,
  onOpenStories,
  onOpenSiteManager,
  ambientAudio = null,
}) => {
  const isStudioFullWidth =
    activeView === 'imagine' ||
    activeView === 'dial-studio' ||
    activeView === 'watch-builder' ||
    activeView === 'strap-lab';

  return (
    <header className="shrink-0 z-40 bg-espresso/90 backdrop-blur-md border-b border-outline-variant/60">
      <div
        className={`${
          isStudioFullWidth ? 'max-w-full' : 'max-w-[1440px]'
        } mx-auto px-gutter-md lg:px-8 xl:px-page-margin py-2 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-2.5 lg:gap-x-6`}
      >
        {/* Far Left: BeSimcha Logo */}
        <div className="order-1 shrink-0 flex items-center">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            onDoubleClick={(e) => {
              e.preventDefault();
              onOpenSiteManager?.();
            }}
            aria-label="BeSimcha Atelier Home"
            title="BeSimcha — Return to Home Workbench"
            className="inline-flex items-center group shrink-0"
          >
            <span
              className={`w-9 h-9 rounded-full border flex items-center justify-center bg-walnut/80 p-1 transition-colors duration-state-change ${
                activeView === 'home'
                  ? 'border-burnished-brass'
                  : 'border-burnished-brass/60 group-hover:border-burnished-brass'
              }`}
            >
              <img
                src={BESIMCHA_LOGO_SRC}
                alt="BeSimcha"
                className="w-full h-full object-contain select-none pointer-events-none"
              />
            </span>
          </button>
        </div>

        {/* Center Nav Trio: Our Story · The Workbench · The Library */}
        <div className="order-3 md:order-2 w-full md:w-auto md:flex-1 flex flex-wrap md:flex-nowrap items-center justify-center md:justify-evenly gap-x-6 gap-y-2 lg:gap-x-8 xl:gap-x-12 max-w-5xl mx-auto min-w-0">
          <NavGroup
            label="Our Story"
            ariaLabel="Our Story"
            items={STORY_ITEMS}
            variant="story"
            activeView={activeView}
            onNavigate={onNavigate}
            onOpenStories={onOpenStories}
          />

          <NavGroup
            label="The Workbench"
            ariaLabel="The Workbench"
            items={WORKBENCH_ITEMS}
            variant="workbench"
            accent
            activeView={activeView}
            onNavigate={onNavigate}
            onOpenStories={onOpenStories}
          />

          <NavGroup
            label="The Library"
            ariaLabel="The Library"
            items={LIBRARY_ITEMS}
            variant="library"
            activeView={activeView}
            onNavigate={onNavigate}
            onOpenStories={onOpenStories}
          />
        </div>

        {/* Far Right: Sound/Mute Toggle & Volume/Song Dropdown */}
        <div className="order-2 md:order-3 shrink-0 flex items-center md:pl-5 lg:pl-7 md:border-l md:border-outline-variant/50">
          <HeaderAudioControl audio={ambientAudio} />
        </div>
      </div>
    </header>
  );
};
