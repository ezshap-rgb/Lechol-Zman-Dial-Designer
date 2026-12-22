import React from 'react';
import { ChevronDown } from 'lucide-react';

export const DomePanel = ({
  domeExpanded,
  setDomeExpanded,
  dialSettings,
  setDialSettings,
  embedded = false
}) => {
  const isOpen = embedded || domeExpanded;

  const content = (
    <div className={`${embedded ? '' : 'mt-2'} space-y-4`}>
      <div className="flex items-center justify-between bg-espresso/60 border border-outline-variant/60 rounded-sm px-gutter-md py-gutter-sm">
        <span className="font-mono text-mono-sm text-sand">3D DOME CRYSTAL</span>
        <label htmlFor="domeEnabled" className="inline-flex items-center gap-2 cursor-pointer font-mono text-[11px] text-burnished-brass">
          <input
            type="checkbox"
            id="domeEnabled"
            checked={dialSettings.domeEnabled}
            onChange={(e) => setDialSettings({ ...dialSettings, domeEnabled: e.target.checked })}
            className="w-3.5 h-3.5 rounded-xs bg-espresso border-outline accent-[#C89B3C] cursor-pointer"
          />
          <span>ENABLE 3D DOME</span>
        </label>
      </div>

      {dialSettings.domeEnabled && (
        <div className="space-y-4 p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/60">
          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">CURVATURE</span>
              <span className="text-parchment">{dialSettings.domeCurvature}%</span>
            </div>
            <input
              type="range"
              min="-100"
              max="100"
              value={dialSettings.domeCurvature}
              onChange={(e) => setDialSettings({ ...dialSettings, domeCurvature: parseInt(e.target.value, 10) })}
              className="atelier-slider"
            />
            <div className="flex justify-between font-mono text-[10px] text-sand/70">
              <span>Concave Cup</span>
              <span>Flat</span>
              <span>Convex Dome</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">CURVATURE START RADIUS</span>
              <span className="text-parchment">{dialSettings.domeStartRadius}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="95"
              value={dialSettings.domeStartRadius}
              onChange={(e) => setDialSettings({ ...dialSettings, domeStartRadius: parseInt(e.target.value, 10) })}
              className="atelier-slider"
            />
            <div className="flex justify-between font-mono text-[10px] text-sand/70">
              <span>0% (Center)</span>
              <span>95% (Extreme Edge)</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">SPECULAR SHINE</span>
              <span className="text-parchment">{dialSettings.domeGlassShine}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={dialSettings.domeGlassShine}
              onChange={(e) => setDialSettings({ ...dialSettings, domeGlassShine: parseInt(e.target.value, 10) })}
              className="atelier-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">LIGHT ANGLE</span>
              <span className="text-parchment">{dialSettings.domeLightAngle}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={dialSettings.domeLightAngle}
              onChange={(e) => setDialSettings({ ...dialSettings, domeLightAngle: parseInt(e.target.value, 10) })}
              className="atelier-slider"
            />
          </div>
        </div>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <section className="sidebar-section">
      <div
        className="flex items-center justify-between cursor-pointer py-1 select-none"
        onClick={() => setDomeExpanded(!domeExpanded)}
      >
        <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
          <span>3D Dome Crystal</span>
        </h2>
        <ChevronDown size={12} className={`transition-transform duration-200 text-sand ${domeExpanded ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && content}
    </section>
  );
};
