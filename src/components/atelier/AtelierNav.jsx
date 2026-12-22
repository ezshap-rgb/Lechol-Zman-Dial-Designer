import React from 'react';
import { BESIMCHA_LOGO_SRC } from '../../data/atelierAssets.js';

export const AtelierNav = ({
  activeView,
  onNavigate,
  onOpenStories,
  onOpenSiteManager,
}) => {
  const studioItems = [
    { id: 'dial-studio', label: 'Dial Studio' },
    { id: 'watch-builder', label: 'Watch Builder' },
    { id: 'strap-lab', label: 'Strap Lab' },
  ];

  const libraryItems = [
    { id: 'atelier', label: 'The Atelier' },
    { id: 'on-watches', label: 'On Watches', isModal: true },
    { id: 'collecting', label: 'Collecting' },
    { id: 'anatomy', label: 'Anatomy' },
    { id: 'tools', label: 'Tools' },
  ];

  const isStudioFullWidth =
    activeView === 'dial-studio' ||
    activeView === 'watch-builder' ||
    activeView === 'strap-lab';

  return (
    <header className="shrink-0 z-40 bg-espresso/85 backdrop-blur-md border-b border-outline-variant/60">
      <div
        className={`${
          isStudioFullWidth ? 'max-w-full' : 'max-w-7xl'
        } mx-auto px-gutter-md md:px-page-margin h-14 flex items-center justify-between gap-gutter-md md:gap-gutter-lg`}
      >
        {/* Left: BeSimcha B Logo (double-click opens Site Manager) */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          onDoubleClick={(e) => {
            e.preventDefault();
            onOpenSiteManager?.();
          }}
          aria-label="BeSimcha Atelier Home"
          title="BeSimcha — Return to Home Workbench"
          className="inline-flex items-center gap-gutter-sm group shrink-0"
        >
          <span className="w-9 h-9 rounded-full border border-burnished-brass/60 flex items-center justify-center bg-walnut/80 p-1 group-hover:border-burnished-brass transition-colors duration-state-change">
            <img
              src={BESIMCHA_LOGO_SRC}
              alt="BeSimcha"
              className="w-full h-full object-contain select-none pointer-events-none"
            />
          </span>
        </button>

        {/* Center: Primary Workbench Links */}
        <nav aria-label="Primary Workbench" className="hidden md:flex items-center gap-gutter-lg">
          {studioItems.map((item, idx) => {
            const active = activeView === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <span className="text-outline select-none" aria-hidden="true">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`font-label text-label-lg transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'text-burnished-brass border-b border-burnished-brass pb-0.5'
                      : 'text-parchment hover:text-brass-soft'
                  }`}
                >
                  {item.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Right: Secondary Library Links */}
        <nav aria-label="Atelier Library" className="flex items-center gap-gutter-sm md:gap-gutter-md min-w-0">
          {libraryItems.map((item, idx) => {
            const active = !item.isModal && activeView === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <span className="text-outline-variant select-none" aria-hidden="true">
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
                  className={`font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'text-burnished-brass border-b border-burnished-brass pb-0.5'
                      : 'text-sand hover:text-parchment'
                  }`}
                >
                  {item.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
