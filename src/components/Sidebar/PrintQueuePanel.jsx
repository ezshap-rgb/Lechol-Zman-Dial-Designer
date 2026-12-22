import React from 'react';
import { Printer, Plus, AlertTriangle } from 'lucide-react';
import { PAPER_SIZES } from '../../constants/presets.js';

export const PrintQueuePanel = ({
  batchList,
  setBatchList,
  canvasRef,
  dialSettings
}) => {
  const currentPaper = PAPER_SIZES.find(p => p.id === dialSettings.paperSize) || PAPER_SIZES[0];

  const addCurrentToBatch = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const img = new Image();
    img.onload = () => {
      setBatchList(prev => [...prev, {
        id: Math.random().toString(),
        name: 'Current Design',
        img,
        diameterMm: parseFloat(dialSettings.diameterMm) || 42,
        quantity: 1
      }]);
    };
    img.src = dataUrl;
  };

  const handleBatchFilesUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          setBatchList(prev => [...prev, {
            id: Math.random().toString(),
            name: file.name,
            img,
            diameterMm: parseFloat(dialSettings.diameterMm) || 42,
            quantity: 1
          }]);
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  };

  const removeBatchItem = (id) => {
    setBatchList(prev => prev.filter(item => item.id !== id));
  };

  const handleBatchDiameterChange = (id, val) => {
    const parsedVal = parseFloat(val) || 0;
    setBatchList(prev => prev.map(item =>
      item.id === id ? { ...item, diameterMm: parsedVal } : item
    ));
  };

  const handleBatchQuantityChange = (id, val) => {
    const parsedQty = Math.max(1, Math.min(50, parseInt(val, 10) || 1));
    setBatchList(prev => prev.map(item =>
      item.id === id ? { ...item, quantity: parsedQty } : item
    ));
  };

  const totalCopies = batchList.reduce((sum, item) => sum + (parseInt(item.quantity, 10) || 1), 0);

  return (
    <section className="bg-espresso/60 border border-outline-variant/60 rounded-sm p-gutter-sm space-y-2">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
          <Printer size={12} className="text-burnished-brass" /> PRINT QUEUE
        </h2>
        <button
          type="button"
          onClick={addCurrentToBatch}
          className="font-mono text-mono-sm text-burnished-brass hover:text-brass-soft flex items-center gap-0.5 transition-colors"
        >
          <Plus size={11} /> ADD CURRENT
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 text-sand">
        <span className="font-body text-body-sm text-sand leading-snug">
          {batchList.length > 0 ? (
            <>
              <span className="text-parchment">{batchList.length}</span> design(s) ({totalCopies} copies) · 300 DPI sheet with 50mm ruler.
            </>
          ) : (
            'Queue empty. Tiles with 50mm ruler at 300 DPI.'
          )}
        </span>
        <label className="px-gutter-sm py-0.5 rounded-xs border border-outline-variant font-mono text-mono-sm text-parchment hover:border-burnished-brass cursor-pointer shrink-0 transition-colors">
          FILES
          <input type="file" multiple onChange={handleBatchFilesUpload} className="hidden" accept="image/*" />
        </label>
      </div>

      {batchList.length > 0 && (
        <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto atelier-scroll pr-1 pt-1">
          {batchList.map((item) => {
            const dMm = parseFloat(item.diameterMm) || 0;
            const isOversized = dMm > currentPaper.wMm;

            return (
              <div
                key={item.id}
                className={`relative bg-walnut rounded-sm p-1.5 border flex flex-col items-center gap-1.5 ${
                  isOversized ? 'border-burnished-brass' : 'border-outline-variant'
                }`}
              >
                <div className="relative w-12 h-12 border border-outline-variant/60 rounded-sm bg-espresso overflow-hidden flex items-center justify-center p-0.5">
                  <img src={item.img.src} className="max-w-full max-h-full rounded-full object-cover" alt={item.name} />
                  <button
                    type="button"
                    onClick={() => removeBatchItem(item.id)}
                    className="absolute -top-1 -right-1 bg-espresso border border-outline-variant hover:border-burnished-brass text-parchment rounded-full w-4 h-4 flex items-center justify-center text-[10px]"
                    title="Remove from queue"
                  >
                    ×
                  </button>
                </div>

                <div className="flex items-center gap-1 w-full justify-center">
                  <div className="flex items-center">
                    <input
                      type="number"
                      value={item.diameterMm}
                      onChange={(e) => handleBatchDiameterChange(item.id, e.target.value)}
                      className="w-9 text-[10px] font-mono text-center border border-outline-variant rounded-l-xs bg-espresso text-parchment p-0.5 outline-none focus:border-burnished-brass"
                      title="Dial Diameter (mm)"
                    />
                    <span className="text-[9px] text-sand font-mono bg-espresso border border-l-0 border-outline-variant px-1 py-0.5 rounded-r-xs">mm</span>
                  </div>

                  <div className="flex items-center" title="Print Quantity (Copies)">
                    <span className="text-[9px] text-sand font-mono mr-0.5">×</span>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={item.quantity || 1}
                      onChange={(e) => handleBatchQuantityChange(item.id, e.target.value)}
                      className="w-7 text-[10px] font-mono text-center border border-outline-variant rounded-xs bg-espresso text-parchment p-0.5 outline-none focus:border-burnished-brass"
                    />
                  </div>
                </div>

                {isOversized && (
                  <div
                    className="flex items-center gap-0.5 text-burnished-brass font-mono text-[9px]"
                    title={`Dial diameter (${dMm}mm) exceeds ${currentPaper.name} width (${currentPaper.wMm}mm)`}
                  >
                    <AlertTriangle size={9} /> Exceeds paper
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
