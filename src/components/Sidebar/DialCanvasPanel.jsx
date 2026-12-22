import React, { useState } from 'react';
import { CircleDot, ChevronDown, Pipette, Palette, Check } from 'lucide-react';
import { DIAL_COLOR_PRESETS } from '../../constants/presets.js';
import { hasNativeEyeDropper, openNativeEyeDropper, isValidHex, formatHex } from '../../utils/colorExtractor.js';

export const DialCanvasPanel = ({
  canvasExpanded,
  setCanvasExpanded,
  dialSettings,
  setDialSettings,
  recentColors,
  setRecentColors,
  onOpenColorExtractor,
  embedded = false
}) => {
  const currentDialColor = dialSettings.dialColor || '#FFFFFF';
  const isTransparent = dialSettings.transparentBg || false;
  const [hexInput, setHexInput] = useState(currentDialColor);

  const applyColor = (color) => {
    const formatted = formatHex(color);
    setHexInput(formatted);
    setDialSettings(prev => ({
      ...prev,
      dialColor: formatted,
      transparentBg: false // Selecting a color turns off transparent mode
    }));

    setRecentColors(prev => {
      const filtered = prev.filter(c => c.toUpperCase() !== formatted.toUpperCase());
      return [formatted, ...filtered].slice(0, 8);
    });
  };

  const handleNativeEyeDropper = async () => {
    try {
      const picked = await openNativeEyeDropper();
      if (picked) {
        applyColor(picked);
      }
    } catch (err) {
      console.log('EyeDropper closed or cancelled', err);
    }
  };

  const handleHexBlur = () => {
    if (isValidHex(hexInput)) {
      applyColor(hexInput);
    } else {
      setHexInput(currentDialColor);
    }
  };

  const isOpen = embedded || canvasExpanded;

  const content = (
    <div className={`${embedded ? '' : 'mt-2'} space-y-4`}>
      {/* Base transparency option */}
      <label
        htmlFor="transparentDial"
        className="flex items-center justify-between gap-gutter-md bg-espresso/60 border border-outline-variant/60 rounded-sm px-gutter-md py-gutter-sm cursor-pointer"
      >
        <span className="font-label text-label-sm text-parchment">
          Transparent Dial Base
        </span>
        <input
          type="checkbox"
          id="transparentDial"
          checked={isTransparent}
          onChange={(e) => setDialSettings(prev => ({ ...prev, transparentBg: e.target.checked }))}
          className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline text-burnished-brass focus:ring-burnished-brass/40 cursor-pointer accent-[#C89B3C]"
        />
      </label>

      {/* Color Selection controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-mono-sm text-sand">CANVAS COLOR</span>
          <span className="font-mono text-mono-sm text-parchment">
            {isTransparent ? 'TRANSPARENT' : currentDialColor}
          </span>
        </div>

        {/* Main Color Picker Bar */}
        <div className="flex items-center gap-gutter-sm">
          <label
            className="w-9 h-9 rounded-sm border border-outline-variant bg-espresso p-0.5 flex items-center justify-center cursor-pointer shrink-0 relative overflow-hidden"
            title="Full Color Picker Spectrum"
          >
            <input
              type="color"
              value={currentDialColor}
              onChange={(e) => applyColor(e.target.value)}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
            />
            <span
              className="w-full h-full rounded-xs border border-outline-variant/50 flex items-center justify-center pointer-events-none"
              style={{ backgroundColor: isTransparent ? '#211C1A' : currentDialColor }}
            >
              <Palette size={12} className="text-parchment drop-shadow" />
            </span>
          </label>

          <input
            type="text"
            value={hexInput}
            onChange={(e) => setHexInput(e.target.value)}
            onBlur={handleHexBlur}
            onKeyDown={(e) => e.key === 'Enter' && handleHexBlur()}
            placeholder="#FFFFFF"
            className="flex-1 bg-espresso border border-outline-variant rounded-sm px-gutter-sm py-1.5 font-mono text-mono-sm uppercase outline-none text-parchment focus:border-burnished-brass"
          />

          {hasNativeEyeDropper() && (
            <button
              type="button"
              onClick={handleNativeEyeDropper}
              className="w-9 h-9 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-burnished-brass flex items-center justify-center transition-colors shrink-0"
              title="Screen Eyedropper (Pick any color on screen)"
            >
              <Pipette size={14} />
            </button>
          )}
        </div>

        {/* Color Extractor from Image Button */}
        <button
          type="button"
          onClick={onOpenColorExtractor}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-gutter-sm rounded-sm border border-burnished-brass/60 text-burnished-brass hover:bg-burnished-brass/10 font-label text-label-sm transition-colors"
        >
          <Pipette size={12} /> Extract Color from Image
        </button>

        {/* Classic Watch Dial Presets */}
        <div className="pt-1 space-y-2">
          <span className="font-mono text-mono-sm text-sand block">
            CLASSIC DIAL PRESETS
          </span>
          <div className="grid grid-cols-6 gap-gutter-sm">
            {DIAL_COLOR_PRESETS.map((preset) => {
              const isSelected = !isTransparent && currentDialColor.toUpperCase() === preset.value.toUpperCase();
              const isLight = ['#FFFFFF', '#E2E8F0', '#FEF3C7'].includes(preset.value.toUpperCase());
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => applyColor(preset.value)}
                  title={`${preset.name} (${preset.value})`}
                  className={`h-7 rounded-xs transition-all relative flex items-center justify-center ${
                    isSelected
                      ? 'border-2 border-burnished-brass'
                      : 'border border-outline-variant hover:border-outline'
                  }`}
                  style={{ backgroundColor: preset.value }}
                >
                  {isSelected && (
                    <Check size={10} className={isLight ? 'text-espresso' : 'text-parchment'} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Colors */}
        {recentColors && recentColors.length > 0 && (
          <div className="pt-gutter-md border-t border-outline-variant/60 space-y-2">
            <span className="font-mono text-mono-sm text-sand block">RECENT</span>
            <div className="flex items-center gap-gutter-sm flex-wrap">
              {recentColors.map((col, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => applyColor(col)}
                  className={`w-6 h-6 rounded-xs transition-all ${
                    !isTransparent && currentDialColor.toUpperCase() === col.toUpperCase()
                      ? 'border-2 border-burnished-brass'
                      : 'border border-outline-variant hover:border-outline'
                  }`}
                  style={{ backgroundColor: col }}
                  title={col}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <section className="sidebar-section">
      <div
        className="flex items-center justify-between cursor-pointer py-1 select-none"
        onClick={() => setCanvasExpanded(!canvasExpanded)}
      >
        <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
          <CircleDot size={12} className="text-burnished-brass" /> Dial Canvas
        </h2>
        <ChevronDown
          size={12}
          className={`transition-transform duration-200 text-sand ${canvasExpanded ? 'rotate-180' : ''}`}
        />
      </div>
      {isOpen && content}
    </section>
  );
};
