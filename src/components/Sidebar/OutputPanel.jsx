import React from 'react';
import { Download } from 'lucide-react';
import { PAPER_SIZES } from '../../constants/presets.js';

export const OutputPanel = ({ dialSettings, setDialSettings, embedded = false }) => {
  return (
    <section className={embedded ? 'border-t border-outline-variant/60 pt-gutter-md space-y-3' : 'sidebar-section'}>
      <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
        <Download size={12} className="text-burnished-brass" /> OUTPUT &amp; PRINT
      </h2>
      <div className="grid grid-cols-2 gap-gutter-md">
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-sand">DIAM (MM)</span>
          <input
            type="number"
            value={dialSettings.diameterMm}
            onChange={(e) => setDialSettings({ ...dialSettings, diameterMm: e.target.value })}
            className="w-full bg-espresso border border-outline-variant rounded-sm px-gutter-sm py-1.5 font-mono text-mono-sm text-parchment text-center outline-none focus:border-burnished-brass"
          />
        </label>
        <label className="flex flex-col gap-gutter-xs">
          <span className="font-mono text-mono-sm text-sand">PAPER SIZE</span>
          <select
            value={dialSettings.paperSize}
            onChange={(e) => setDialSettings({ ...dialSettings, paperSize: e.target.value })}
            className="w-full bg-espresso border border-outline-variant rounded-sm px-gutter-sm py-1.5 font-mono text-mono-sm text-parchment text-center outline-none focus:border-burnished-brass"
          >
            {PAPER_SIZES.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
};
