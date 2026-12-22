import React, { useState } from 'react';
import { Settings, ChevronDown, Check, Upload, Palette } from 'lucide-react';
import { PRESET_INDEX_STYLES, COLORS } from '../../constants/presets.js';

const STYLE_SWATCH = {
  'ktm-3d-gold': ['#D4AF37', '#FDF1B8'],
  'ktm-3d-silver': ['#B0B0B0', '#FFFFFF'],
  'ktm-batons': ['#374151', '#9CA3AF'],
  'small-circles': ['#1E40AF', '#93C5FD'],
  'classic-arabic': ['#1F2937', '#E5E7EB'],
  'none': ['#211C1A', '#372F22'],
  'custom-image': ['#C89B3C', '#DEC394'],
};

export const IndicesPanel = ({
  indicesExpanded,
  setIndicesExpanded,
  dialSettings,
  setDialSettings,
  customMarkerImg,
  setCustomMarkerImg,
  recentColors,
  setRecentColors,
  embedded = false
}) => {
  const [showIndiceList, setShowIndiceList] = useState(false);

  const handleCustomMarkerUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setCustomMarkerImg(img);
        setDialSettings(prev => ({ ...prev, indexStyle: 'custom-image' }));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const setIndexPreset = (pattern) => {
    let mask = Array(12).fill(false);
    if (pattern === 'all') mask = Array(12).fill(true);
    if (pattern === 'cardinal') [0, 3, 6, 9].forEach(i => mask[i] = true);
    if (pattern === '12only') mask[0] = true;
    setDialSettings({ ...dialSettings, indexMask: mask });
  };

  const toggleIndice = (i) => {
    const n = [...dialSettings.indexMask];
    n[i] = !n[i];
    setDialSettings({ ...dialSettings, indexMask: n });
  };

  const handleCustomColorPicked = (colorVal) => {
    setDialSettings(prev => ({ ...prev, indexColor: colorVal }));
    setRecentColors(prev => {
      const filtered = prev.filter(c => c.toLowerCase() !== colorVal.toLowerCase());
      return [colorVal, ...filtered].slice(0, 6);
    });
  };

  const isOpen = embedded || indicesExpanded;

  const content = (
    <div className={`${embedded ? '' : 'mt-2'} space-y-4`}>
      {/* Asset Image Marker Styles */}
      <div className="space-y-1.5">
        <span className="font-mono text-mono-sm text-sand block">
          MARKER STYLE · ASSET IMAGES
        </span>
        <div className="grid grid-cols-3 gap-gutter-sm">
          {PRESET_INDEX_STYLES.filter(s => s.type === 'asset-image').map(s => {
            const active = dialSettings.indexStyle === s.id;
            return (
              <button
                key={s.id}
                type="button"
                title={s.name}
                onClick={() => setDialSettings({ ...dialSettings, indexStyle: s.id })}
                className={`relative rounded-sm overflow-hidden border h-14 transition-colors ${
                  active
                    ? 'border-burnished-brass'
                    : 'border-outline-variant hover:border-outline'
                }`}
              >
                <img src={s.src} alt={s.name} className="w-full h-full object-cover" />
                {active && (
                  <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-burnished-brass text-on-burnished-brass flex items-center justify-center">
                    <Check size={10} />
                  </div>
                )}
                <div className="absolute bottom-0 inset-x-0 bg-espresso/85 text-parchment font-label text-[10px] px-1 py-0.5 truncate">
                  {s.name.replace(' (Asset)', '').replace(/^[^ ]+ /, '')}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Programmatic Styles */}
      <div className="space-y-1.5">
        <span className="font-mono text-mono-sm text-sand block">
          PROGRAMMATIC STYLES
        </span>
        <div className="grid grid-cols-2 gap-gutter-xs">
          {PRESET_INDEX_STYLES.filter(s => s.type !== 'asset-image').map(s => {
            const sw = STYLE_SWATCH[s.id] || ['#675D4D', '#B5ABA0'];
            const active = dialSettings.indexStyle === s.id;
            return (
              <button
                key={s.id}
                type="button"
                title={s.name}
                onClick={() => setDialSettings({ ...dialSettings, indexStyle: s.id })}
                className={`flex items-center gap-1.5 px-gutter-sm py-1.5 rounded-sm border text-left transition-colors ${
                  active
                    ? 'bg-espresso border-burnished-brass text-parchment'
                    : 'bg-espresso/60 border-outline-variant text-sand hover:text-parchment hover:border-outline'
                }`}
              >
                <span
                  className="w-3 h-3 rounded-xs shrink-0 border border-outline-variant/60"
                  style={{ background: `linear-gradient(135deg,${sw[0]},${sw[1]})` }}
                />
                <span className="font-mono text-[11px] truncate">{s.name.replace(/^[^ ]+ /, s.id === 'custom-image' ? '' : '$&')}</span>
                {active && <Check size={10} className="ml-auto text-burnished-brass shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Settings Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-y border-outline-variant/60 py-gutter-sm">
        <span className="font-mono text-mono-sm text-sand">SETTINGS</span>
        <div className="flex items-center gap-gutter-md">
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-sand">
            <input
              type="checkbox"
              checked={dialSettings.transparentBg || false}
              onChange={(e) => setDialSettings({ ...dialSettings, transparentBg: e.target.checked })}
              className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline accent-[#C89B3C]"
            />
            <span>Transparent</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-sand">
            <input
              type="checkbox"
              checked={dialSettings.showShadow}
              onChange={(e) => setDialSettings({ ...dialSettings, showShadow: e.target.checked })}
              className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline accent-[#C89B3C]"
            />
            <span>Shadow</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-parchment">
            <input
              type="checkbox"
              checked={dialSettings.showCenterDot}
              onChange={(e) => setDialSettings({ ...dialSettings, showCenterDot: e.target.checked })}
              className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline accent-[#C89B3C]"
            />
            <span>Dot</span>
          </label>
        </div>
      </div>

      {/* Index Color */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-mono-sm text-sand">INDEX COLOR</span>
          <span className="font-mono text-mono-sm text-parchment">{dialSettings.indexColor}</span>
        </div>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <label
            className="w-7 h-7 rounded-xs border border-outline-variant bg-espresso flex items-center justify-center cursor-pointer relative overflow-hidden"
            title="Open Custom Color Palette"
          >
            <input
              type="color"
              value={dialSettings.indexColor}
              onChange={(e) => handleCustomColorPicked(e.target.value)}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
            />
            <Palette size={12} className="text-burnished-brass pointer-events-none" />
          </label>

          {COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => setDialSettings(prev => ({ ...prev, indexColor: c.value }))}
              className={`w-6 h-6 rounded-xs transition-all ${
                dialSettings.indexColor.toUpperCase() === c.value.toUpperCase()
                  ? 'border-2 border-burnished-brass'
                  : 'border border-outline-variant hover:border-outline'
              }`}
              style={{ backgroundColor: c.value }}
              title={c.name}
            />
          ))}

          {recentColors.map((col, idx) => (
            <button
              key={`rec-${idx}`}
              type="button"
              onClick={() => setDialSettings(prev => ({ ...prev, indexColor: col }))}
              className={`w-5 h-5 rounded-xs transition-all ${
                dialSettings.indexColor.toLowerCase() === col.toLowerCase()
                  ? 'border-2 border-burnished-brass'
                  : 'border border-outline-variant hover:border-outline'
              }`}
              style={{ backgroundColor: col }}
              title={`Recent: ${col}`}
            />
          ))}
        </div>
      </div>

      {/* Individual Toggles */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-mono-sm text-sand">INDIVIDUAL TOGGLES</span>
          <button
            type="button"
            onClick={() => setShowIndiceList(!showIndiceList)}
            className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft inline-flex items-center gap-1"
          >
            {showIndiceList ? 'Hide Hours' : 'Pick Hours'}
            <ChevronDown size={11} className={`transition-transform ${showIndiceList ? 'rotate-180' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-gutter-xs">
          {['all', 'cardinal', '12only'].map(p => (
            <button
              key={p}
              type="button"
              onClick={() => setIndexPreset(p)}
              className="py-1 rounded-xs bg-espresso/70 border border-outline-variant hover:border-burnished-brass font-mono text-[11px] text-sand hover:text-parchment uppercase transition-colors"
            >
              {p === '12only' ? '12 ONLY' : p}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setIndexPreset('none')}
            className="py-1 rounded-xs bg-espresso/70 border border-outline-variant hover:border-red-700 font-mono text-[11px] text-sand hover:text-red-300 uppercase transition-colors"
          >
            CLEAR
          </button>
        </div>

        {showIndiceList && (
          <div className="p-2 rounded-sm bg-espresso border border-outline-variant grid grid-cols-4 gap-1">
            {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((hr) => {
              const idx = hr === 12 ? 0 : hr;
              const isActive = dialSettings.indexMask[idx];
              return (
                <button
                  key={hr}
                  type="button"
                  onClick={() => toggleIndice(idx)}
                  className={`flex items-center justify-center gap-1 py-1 rounded-xs font-mono text-[11px] border transition-colors ${
                    isActive
                      ? 'bg-burnished-brass text-on-burnished-brass border-burnished-brass'
                      : 'bg-walnut text-sand border-outline-variant'
                  }`}
                >
                  {hr}h
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Geometry Sliders */}
      <div className="space-y-3 border-t border-outline-variant/60 pt-gutter-md">
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-mono-sm">
            <span className="text-sand">MARKER LENGTH</span>
            <span className="text-parchment">{dialSettings.indexSize}px</span>
          </div>
          <input
            type="range"
            min="5"
            max="100"
            value={dialSettings.indexSize}
            onChange={(e) => setDialSettings({ ...dialSettings, indexSize: parseInt(e.target.value, 10) })}
            className="atelier-slider"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-mono-sm">
            <span className="text-sand">MARKER WIDTH</span>
            <span className="text-parchment">{dialSettings.indexWidth}px</span>
          </div>
          <input
            type="range"
            min="1"
            max="40"
            value={dialSettings.indexWidth}
            onChange={(e) => setDialSettings({ ...dialSettings, indexWidth: parseInt(e.target.value, 10) })}
            className="atelier-slider"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between font-mono text-mono-sm">
            <span className="text-sand">RING RADIUS</span>
            <span className="text-parchment">{dialSettings.indexRadius}px</span>
          </div>
          <input
            type="range"
            min="50"
            max="215"
            value={dialSettings.indexRadius}
            onChange={(e) => setDialSettings({ ...dialSettings, indexRadius: parseInt(e.target.value, 10) })}
            className="atelier-slider"
          />
        </div>
      </div>

      {dialSettings.indexStyle === 'custom-image' && (
        <div className="p-gutter-sm bg-espresso/60 rounded-sm border border-dashed border-outline space-y-2">
          <label className="flex items-center justify-between cursor-pointer group">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-parchment">Upload Custom Marker</span>
              <span className="font-mono text-[10px] text-sand">Repeated 12 times</span>
            </div>
            <Upload size={14} className="text-burnished-brass" />
            <input type="file" className="hidden" accept="image/*" onChange={handleCustomMarkerUpload} />
          </label>
          {customMarkerImg && (
            <label className="flex items-center gap-2 pt-2 border-t border-outline-variant/60 cursor-pointer">
              <input
                type="checkbox"
                checked={dialSettings.rotateMarkers}
                onChange={(e) => setDialSettings({ ...dialSettings, rotateMarkers: e.target.checked })}
                className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline accent-[#C89B3C]"
              />
              <span className="font-mono text-[11px] text-sand">Rotate with dial</span>
            </label>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <section className="sidebar-section">
      <div
        className="flex items-center justify-between cursor-pointer py-1 select-none"
        onClick={() => setIndicesExpanded(!indicesExpanded)}
      >
        <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
          <Settings size={12} className="text-burnished-brass" /> Indices
        </h2>
        <ChevronDown size={12} className={`transition-transform duration-200 text-sand ${indicesExpanded ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && content}
    </section>
  );
};
