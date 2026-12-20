import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  ChevronDown,
  Upload,
  Sparkles,
  Clock,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Download,
  Trash2,
  Move,
  RotateCw,
  Layers,
  Crosshair,
  Settings,
  X
} from 'lucide-react';
import { PRESET_WATCH_MODELS, WATCH_HAND_FINISHES } from '../constants/presets.js';
import {
  WATCH_CANVAS_W,
  WATCH_CANVAS_H,
  drawWatchAssembly,
  exportWatchPreview
} from '../utils/watchRenderer.js';
import { loadImageFromSrc } from '../utils/imageCleanup.js';

const CHECKERBOARD_BG = {
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, #cbd5e1 75%), ' +
    'linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '20px 20px',
  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
  backgroundColor: '#e2e8f0'
};

const PART_STATE_KEYS = {
  case: 'casePart',
  band: 'bandPart',
  topBand: 'topBandPart',
  bottomBand: 'bottomBandPart',
  dial: 'dialPart',
  hands: 'handsPart'
};

const PART_DEFAULTS = {
  case: { x: 400, y: 520, scale: 1, rotation: 0, opacity: 1 },
  band: { x: 400, y: 520, scale: 1, rotation: 0, opacity: 1 },
  topBand: { x: 400, y: 240, scale: 1, rotation: 0, opacity: 1 },
  bottomBand: { x: 400, y: 800, scale: 1, rotation: 0, opacity: 1 },
  dial: { x: 400, y: 552, r: 200, scale: 1, rotation: 0, opacity: 1 },
  hands: { x: 400, y: 552, scale: 1, rotation: 0, opacity: 1 }
};

export const WatchStudio = ({
  mode = 'watch', // 'watch' | 'split'
  watchAssembly,
  setWatchAssembly,
  layers,
  dialSettings,
  customMarkerImg,
  loadedAssetImages,
  savedParts = [],
  onDeleteSavedPart,
  onOpenPartPrep,
  onOpenAiSettings,
  geminiConfigured = false
}) => {
  const canvasRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragRef = useRef({ startX: 0, startY: 0, initialX: 0, initialY: 0, stateKey: null });

  const [snappedX, setSnappedX] = useState(false);
  const [snappedY, setSnappedY] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  // Collapsible sections
  const [caseExpanded, setCaseExpanded] = useState(true);
  const [bandExpanded, setBandExpanded] = useState(false);
  const [handsExpanded, setHandsExpanded] = useState(false);
  const [transformExpanded, setTransformExpanded] = useState(true);
  const [exportExpanded, setExportExpanded] = useState(true);

  // Export options
  const [exportFormat, setExportFormat] = useState('png');
  const [exportScale, setExportScale] = useState(2);
  const [exportAspect, setExportAspect] = useState('portrait');

  // Optional live clock ticking
  useEffect(() => {
    if (!watchAssembly.handsPart?.liveClock) return;
    const timer = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [watchAssembly.handsPart?.liveClock]);

  // Draw watch assembly onto canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    drawWatchAssembly(ctx, WATCH_CANVAS_W, WATCH_CANVAS_H, {
      watchAssembly,
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages,
      isExport: false,
      snappedX,
      snappedY,
      isDragging: isDraggingRef.current
    });
  }, [watchAssembly, layers, dialSettings, customMarkerImg, loadedAssetImages, snappedX, snappedY, liveTick]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const selectedKey = watchAssembly.selectedPart || 'dial';
  const activeStateKey = PART_STATE_KEYS[selectedKey] || 'dialPart';
  const activePart = watchAssembly[activeStateKey] || watchAssembly.dialPart;

  const updateActivePart = useCallback((patch) => {
    setWatchAssembly((prev) => {
      const sKey = PART_STATE_KEYS[prev.selectedPart || 'dial'] || 'dialPart';
      return {
        ...prev,
        [sKey]: {
          ...prev[sKey],
          ...patch
        }
      };
    });
  }, [setWatchAssembly]);

  // Keyboard arrow-key nudging for the active unlocked part
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;

      const part = watchAssembly[PART_STATE_KEYS[watchAssembly.selectedPart || 'dial'] || 'dialPart'];
      if (!part || part.locked || !part.visible) return;

      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
      const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      updateActivePart({
        x: Math.round((part.x ?? 400) + dx),
        y: Math.round((part.y ?? 520) + dy)
      });
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [watchAssembly, updateActivePart]);

  // Pointer dragging on the watch preview canvas
  const getLogicalCoords = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * WATCH_CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * WATCH_CANVAS_H
    };
  };

  const handlePointerDown = (e) => {
    const part = watchAssembly[activeStateKey];
    if (!part || part.locked || !part.visible) return;
    const coords = getLogicalCoords(e);
    isDraggingRef.current = true;
    dragRef.current = {
      startX: coords.x,
      startY: coords.y,
      initialX: part.x ?? 400,
      initialY: part.y ?? 520,
      stateKey: activeStateKey
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    const coords = getLogicalCoords(e);
    let nx = dragRef.current.initialX + (coords.x - dragRef.current.startX);
    let ny = dragRef.current.initialY + (coords.y - dragRef.current.startY);

    const SNAP = 10;
    let isSnapX = false;
    let isSnapY = false;
    if (Math.abs(nx - 400) < SNAP) {
      nx = 400;
      isSnapX = true;
    }
    if (Math.abs(ny - 520) < SNAP) {
      ny = 520;
      isSnapY = true;
    }
    setSnappedX(isSnapX);
    setSnappedY(isSnapY);

    const sKey = dragRef.current.stateKey;
    setWatchAssembly((prev) => ({
      ...prev,
      [sKey]: {
        ...prev[sKey],
        x: Math.round(nx),
        y: Math.round(ny)
      }
    }));
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
    setSnappedX(false);
    setSnappedY(false);
    renderCanvas();
  };

  // Preset & saved part handlers
  const handleSelectPresetModel = async (model) => {
    try {
      const img = await loadImageFromSrc(model.src);
      setWatchAssembly((prev) => ({
        ...prev,
        selectedModelId: model.id,
        caseLayerOrder: 'behind',
        casePart: {
          ...prev.casePart,
          name: model.name,
          img,
          imgSrc: model.src,
          visible: true,
          x: 400,
          y: 520,
          scale: 1,
          rotation: 0
        }
      }));
    } catch {
      // ignore load failure
    }
  };

  const handleApplySavedPart = async (part) => {
    try {
      const img = await loadImageFromSrc(part.dataUrl);
      setWatchAssembly((prev) => {
        if (part.category === 'case') {
          return {
            ...prev,
            selectedModelId: 'custom',
            caseLayerOrder: 'front',
            selectedPart: 'case',
            casePart: {
              ...prev.casePart,
              name: part.name,
              img,
              imgSrc: part.dataUrl,
              visible: true
            }
          };
        }
        if (part.category === 'band') {
          return {
            ...prev,
            bandMode: 'single',
            selectedPart: 'band',
            bandPart: {
              ...prev.bandPart,
              name: part.name,
              img,
              imgSrc: part.dataUrl,
              visible: true
            }
          };
        }
        if (part.category === 'band-top') {
          return {
            ...prev,
            bandMode: 'split',
            selectedPart: 'topBand',
            topBandPart: {
              ...prev.topBandPart,
              name: part.name,
              img,
              imgSrc: part.dataUrl,
              visible: true
            }
          };
        }
        if (part.category === 'band-bottom') {
          return {
            ...prev,
            bandMode: 'split',
            selectedPart: 'bottomBand',
            bottomBandPart: {
              ...prev.bottomBandPart,
              name: part.name,
              img,
              imgSrc: part.dataUrl,
              visible: true
            }
          };
        }
        if (part.category === 'hands') {
          return {
            ...prev,
            selectedPart: 'hands',
            handsPart: {
              ...prev.handsPart,
              mode: 'custom',
              name: part.name,
              img,
              imgSrc: part.dataUrl,
              visible: true
            }
          };
        }
        return prev;
      });
    } catch {
      // ignore load failure
    }
  };

  const handleClearPart = (slot) => {
    setWatchAssembly((prev) => {
      if (slot === 'case') {
        return {
          ...prev,
          selectedModelId: 'none',
          casePart: { ...prev.casePart, img: null, imgSrc: null, name: '' }
        };
      }
      if (slot === 'band') {
        return {
          ...prev,
          bandPart: { ...prev.bandPart, img: null, imgSrc: null, name: '' },
          topBandPart: { ...prev.topBandPart, img: null, imgSrc: null, name: '' },
          bottomBandPart: { ...prev.bottomBandPart, img: null, imgSrc: null, name: '' }
        };
      }
      if (slot === 'hands') {
        return {
          ...prev,
          handsPart: { ...prev.handsPart, img: null, imgSrc: null, name: '', mode: 'vector' }
        };
      }
      return prev;
    });
  };

  const handleDownloadPreview = () => {
    exportWatchPreview(
      { watchAssembly, layers, dialSettings, customMarkerImg, loadedAssetImages },
      {
        format: exportFormat,
        resolutionScale: exportScale,
        aspect: exportAspect,
        filename: `watch_preview_${exportAspect}_${exportScale}x.${exportFormat}`
      }
    );
  };

  const savedCases = savedParts.filter((p) => p.category === 'case');
  const savedBands = savedParts.filter((p) =>
    ['band', 'band-top', 'band-bottom'].includes(p.category)
  );
  const savedHands = savedParts.filter((p) => p.category === 'hands');

  const partPills = [
    { id: 'case', label: 'Case' },
    ...(watchAssembly.bandMode === 'split'
      ? [
          { id: 'topBand', label: 'Top Band' },
          { id: 'bottomBand', label: 'Btm Band' }
        ]
      : [{ id: 'band', label: 'Band' }]),
    { id: 'dial', label: 'Dial' },
    { id: 'hands', label: 'Hands' }
  ];

  const isSplit = mode === 'split';
  const handsTime = watchAssembly.handsPart?.timeMinutes ?? 610;

  return (
    <div
      className={`flex flex-col lg:flex-row overflow-hidden ${
        isSplit
          ? 'w-full lg:w-[540px] xl:w-[640px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-700'
          : 'flex-1'
      }`}
    >
      {/* Left Inspector Panel */}
      <aside
        className={`w-full bg-white border-b lg:border-b-0 lg:border-r overflow-y-auto p-3 flex flex-col scrollbar-thin shrink-0 shadow-xl z-10 max-h-[45vh] lg:max-h-full ${
          isSplit ? 'lg:w-[250px]' : 'lg:w-[300px]'
        }`}
      >
        {/* AI Status Banner */}
        <div className="flex items-center justify-between bg-slate-900 text-white px-2.5 py-1.5 rounded-lg mb-2.5">
          <div className="flex items-center gap-1.5">
            <Sparkles size={11} className="text-orange-400" />
            <span className="text-[8.5px] font-black uppercase tracking-wider">
              Watch Studio
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenAiSettings}
            className="flex items-center gap-1 text-[8px] font-bold bg-white/10 hover:bg-white/20 px-1.5 py-0.5 rounded transition-colors"
            title="Gemini AI Key Settings"
          >
            <Settings size={9} />
            <span>{geminiConfigured ? 'AI Ready' : 'Set AI Key'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                geminiConfigured ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </button>
        </div>

        {/* 1. Watch Case */}
        <section className="sidebar-section">
          <div
            className="flex items-center justify-between cursor-pointer py-1 select-none"
            onClick={() => setCaseExpanded((v) => !v)}
          >
            <h2 className="font-black text-[9px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Layers size={11} className="text-orange-500" /> Watch Case
            </h2>
            <ChevronDown
              size={12}
              className={`transition-transform text-slate-400 ${caseExpanded ? 'rotate-180' : ''}`}
            />
          </div>
          {caseExpanded && (
            <div className="mt-1.5 space-y-2">
              <button
                type="button"
                onClick={() => onOpenPartPrep?.('case')}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-[8.5px] font-black uppercase tracking-wider shadow-sm"
              >
                <Upload size={11} /> Upload / AI Extract Case
              </button>

              {/* Layer Order Toggle */}
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({ ...prev, caseLayerOrder: 'front' }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase transition-colors ${
                    watchAssembly.caseLayerOrder === 'front'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  title="Case with transparent dial cutout sits on top of dial & hands"
                >
                  Case in Front
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({ ...prev, caseLayerOrder: 'behind' }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase transition-colors ${
                    watchAssembly.caseLayerOrder === 'behind'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                  title="Solid watch photo sits behind the dial"
                >
                  Case Behind
                </button>
              </div>

              {/* Saved Cases */}
              {savedCases.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[7.5px] font-black uppercase text-slate-400">
                    My Saved Cases
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {savedCases.map((part) => (
                      <div key={part.id} className="relative group">
                        <button
                          type="button"
                          onClick={() => handleApplySavedPart(part)}
                          className="w-full h-12 rounded border border-slate-200 hover:border-orange-500 overflow-hidden bg-slate-100 flex items-center justify-center p-0.5"
                          title={part.name}
                        >
                          <img
                            src={part.dataUrl}
                            alt={part.name}
                            className="max-w-full max-h-full object-contain"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedPart?.(part.id)}
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-white hidden group-hover:flex items-center justify-center shadow"
                          title="Delete saved part"
                        >
                          <X size={8} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Built-in Preset Watch Photos */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[7.5px] font-black uppercase text-slate-400">
                    Built-in Photos
                  </span>
                  {watchAssembly.casePart?.img && (
                    <button
                      type="button"
                      onClick={() => handleClearPart('case')}
                      className="text-[7.5px] font-bold text-red-500 hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 size={9} /> Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {PRESET_WATCH_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      title={m.name}
                      onClick={() => handleSelectPresetModel(m)}
                      className={`relative rounded overflow-hidden border-2 transition-all h-12 ${
                        watchAssembly.selectedModelId === m.id
                          ? 'border-orange-500 ring-1 ring-orange-300'
                          : 'border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <img src={m.src} alt={m.name} className="w-full h-full object-cover" />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/55 text-white text-[5.5px] font-bold px-0.5 truncate leading-tight">
                        {m.name}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. Band / Strap */}
        <section className="sidebar-section">
          <div
            className="flex items-center justify-between cursor-pointer py-1 select-none"
            onClick={() => setBandExpanded((v) => !v)}
          >
            <h2 className="font-black text-[9px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Move size={11} className="text-slate-500" /> Band / Strap
            </h2>
            <ChevronDown
              size={12}
              className={`transition-transform text-slate-400 ${bandExpanded ? 'rotate-180' : ''}`}
            />
          </div>
          {bandExpanded && (
            <div className="mt-1.5 space-y-2">
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({
                      ...prev,
                      bandMode: 'single',
                      selectedPart:
                        prev.selectedPart === 'topBand' || prev.selectedPart === 'bottomBand'
                          ? 'band'
                          : prev.selectedPart
                    }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase ${
                    watchAssembly.bandMode === 'single'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Single Full
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({
                      ...prev,
                      bandMode: 'split',
                      selectedPart: prev.selectedPart === 'band' ? 'topBand' : prev.selectedPart
                    }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase ${
                    watchAssembly.bandMode === 'split'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Top + Bottom
                </button>
              </div>

              {watchAssembly.bandMode === 'single' ? (
                <button
                  type="button"
                  onClick={() => onOpenPartPrep?.('band')}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[8.5px] font-black uppercase tracking-wider"
                >
                  <Upload size={11} /> Upload / AI Full Band
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenPartPrep?.('band-top')}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[8px] font-black uppercase"
                  >
                    <Upload size={10} /> Top Half
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenPartPrep?.('band-bottom')}
                    className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[8px] font-black uppercase"
                  >
                    <Upload size={10} /> Bottom Half
                  </button>
                </div>
              )}

              {savedBands.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[7.5px] font-black uppercase text-slate-400">
                      My Saved Bands
                    </span>
                    <button
                      type="button"
                      onClick={() => handleClearPart('band')}
                      className="text-[7.5px] font-bold text-red-500 hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 size={9} /> Clear
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {savedBands.map((part) => (
                      <div key={part.id} className="relative group">
                        <button
                          type="button"
                          onClick={() => handleApplySavedPart(part)}
                          className="w-full h-12 rounded border border-slate-200 hover:border-orange-500 overflow-hidden bg-slate-100 flex items-center justify-center p-0.5 relative"
                          title={`${part.name} (${part.category})`}
                        >
                          <img
                            src={part.dataUrl}
                            alt={part.name}
                            className="max-w-full max-h-full object-contain"
                          />
                          <span className="absolute bottom-0 left-0 right-0 bg-black/55 text-white text-[5.5px] font-bold uppercase text-center leading-tight">
                            {part.category === 'band-top'
                              ? 'Top'
                              : part.category === 'band-bottom'
                              ? 'Btm'
                              : 'Full'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedPart?.(part.id)}
                          className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-white hidden group-hover:flex items-center justify-center shadow"
                        >
                          <X size={8} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {savedBands.length === 0 && (
                <button
                  type="button"
                  onClick={() => handleClearPart('band')}
                  className="text-[7.5px] font-bold text-slate-400 hover:text-red-500"
                >
                  Clear active band
                </button>
              )}
            </div>
          )}
        </section>

        {/* 3. Watch Hands */}
        <section className="sidebar-section">
          <div
            className="flex items-center justify-between cursor-pointer py-1 select-none"
            onClick={() => setHandsExpanded((v) => !v)}
          >
            <h2 className="font-black text-[9px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Clock size={11} className="text-orange-500" /> Watch Hands
            </h2>
            <ChevronDown
              size={12}
              className={`transition-transform text-slate-400 ${handsExpanded ? 'rotate-180' : ''}`}
            />
          </div>
          {handsExpanded && (
            <div className="mt-1.5 space-y-2">
              <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({
                      ...prev,
                      handsPart: { ...prev.handsPart, mode: 'vector' }
                    }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase ${
                    watchAssembly.handsPart?.mode !== 'custom'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Built-in
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWatchAssembly((prev) => ({
                      ...prev,
                      handsPart: { ...prev.handsPart, mode: 'custom' }
                    }))
                  }
                  className={`py-1 rounded text-[7.5px] font-black uppercase ${
                    watchAssembly.handsPart?.mode === 'custom'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  Custom Image
                </button>
              </div>

              {watchAssembly.handsPart?.mode !== 'custom' ? (
                <div className="space-y-1.5 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <div className="text-[7px] font-bold text-slate-400 uppercase">Finish</div>
                      <select
                        value={watchAssembly.handsPart?.handFinishId || 'silver'}
                        onChange={(e) =>
                          setWatchAssembly((prev) => ({
                            ...prev,
                            handsPart: { ...prev.handsPart, handFinishId: e.target.value }
                          }))
                        }
                        className="w-full text-[9px] p-0.5 border rounded bg-white font-bold"
                      >
                        {WATCH_HAND_FINISHES.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="text-[7px] font-bold text-slate-400 uppercase">Second</div>
                      <select
                        value={watchAssembly.handsPart?.secondHandColor || '#D32F2F'}
                        onChange={(e) =>
                          setWatchAssembly((prev) => ({
                            ...prev,
                            handsPart: { ...prev.handsPart, secondHandColor: e.target.value }
                          }))
                        }
                        className="w-full text-[9px] p-0.5 border rounded bg-white font-bold"
                      >
                        <option value="#D32F2F">Red</option>
                        <option value="#1E40AF">Blue</option>
                        <option value="#D4AF37">Gold</option>
                        <option value="#000000">Black</option>
                        <option value="none">None</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[7.5px] font-bold text-slate-500 uppercase">
                      <span>Time</span>
                      <span>
                        {Math.floor((handsTime / 60) % 12 || 12)}:
                        {String(Math.floor(handsTime % 60)).padStart(2, '0')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="720"
                      disabled={watchAssembly.handsPart?.liveClock}
                      value={handsTime}
                      onChange={(e) =>
                        setWatchAssembly((prev) => ({
                          ...prev,
                          handsPart: {
                            ...prev.handsPart,
                            timeMinutes: parseInt(e.target.value, 10)
                          }
                        }))
                      }
                      className="w-full h-1"
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-[8.5px] font-bold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(watchAssembly.handsPart?.liveClock)}
                      onChange={(e) =>
                        setWatchAssembly((prev) => ({
                          ...prev,
                          handsPart: { ...prev.handsPart, liveClock: e.target.checked }
                        }))
                      }
                      className="w-3 h-3 accent-orange-600"
                    />
                    Live Clock
                  </label>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenPartPrep?.('hands')}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[8.5px] font-black uppercase tracking-wider"
                  >
                    <Upload size={11} /> Upload / AI Extract Hands
                  </button>

                  {savedHands.length > 0 && (
                    <div className="grid grid-cols-3 gap-1">
                      {savedHands.map((part) => (
                        <div key={part.id} className="relative group">
                          <button
                            type="button"
                            onClick={() => handleApplySavedPart(part)}
                            className="w-full h-12 rounded border border-slate-200 hover:border-orange-500 overflow-hidden bg-slate-100 flex items-center justify-center p-0.5"
                            title={part.name}
                          >
                            <img
                              src={part.dataUrl}
                              alt={part.name}
                              className="max-w-full max-h-full object-contain"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSavedPart?.(part.id)}
                            className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 text-white hidden group-hover:flex items-center justify-center shadow"
                          >
                            <X size={8} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {watchAssembly.handsPart?.img && (
                    <button
                      type="button"
                      onClick={() => handleClearPart('hands')}
                      className="text-[7.5px] font-bold text-red-500 hover:underline flex items-center gap-0.5"
                    >
                      <Trash2 size={9} /> Switch back to built-in hands
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* 4. Position & Sizing */}
        <section className="sidebar-section">
          <div
            className="flex items-center justify-between cursor-pointer py-1 select-none"
            onClick={() => setTransformExpanded((v) => !v)}
          >
            <h2 className="font-black text-[9px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Crosshair size={11} className="text-slate-500" /> Position &amp; Sizing
            </h2>
            <ChevronDown
              size={12}
              className={`transition-transform text-slate-400 ${
                transformExpanded ? 'rotate-180' : ''
              }`}
            />
          </div>
          {transformExpanded && (
            <div className="mt-1.5 space-y-2">
              <div className="flex flex-wrap gap-1">
                {partPills.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setWatchAssembly((prev) => ({ ...prev, selectedPart: p.id }))
                    }
                    className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase border transition-all ${
                      selectedKey === p.id
                        ? 'bg-orange-600 border-orange-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-orange-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateActivePart({ visible: !activePart.visible })}
                      className={`p-1 rounded border text-[9px] ${
                        activePart.visible
                          ? 'bg-white border-slate-300 text-slate-700'
                          : 'bg-slate-200 border-slate-300 text-slate-400'
                      }`}
                      title={activePart.visible ? 'Hide part' : 'Show part'}
                    >
                      {activePart.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateActivePart({ locked: !activePart.locked })}
                      className={`p-1 rounded border text-[9px] ${
                        activePart.locked
                          ? 'bg-orange-50 border-orange-400 text-orange-600'
                          : 'bg-white border-slate-300 text-slate-600'
                      }`}
                      title={activePart.locked ? 'Unlock part' : 'Lock part'}
                    >
                      {activePart.locked ? <Lock size={11} /> : <Unlock size={11} />}
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateActivePart({ x: 400, y: 520 })}
                      className="text-[7.5px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-600"
                    >
                      Center
                    </button>
                    <button
                      type="button"
                      onClick={() => updateActivePart(PART_DEFAULTS[selectedKey] || PART_DEFAULTS.dial)}
                      className="text-[7.5px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-600 flex items-center gap-0.5"
                    >
                      <RotateCw size={8} /> Reset
                    </button>
                  </div>
                </div>

                {selectedKey === 'dial' ? (
                  <div>
                    <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                      <span>Dial Radius</span>
                      <span>{Math.round(activePart.r ?? 200)} px</span>
                    </div>
                    <input
                      type="range"
                      min="40"
                      max="380"
                      value={Math.round(activePart.r ?? 200)}
                      onChange={(e) =>
                        updateActivePart({ r: parseInt(e.target.value, 10) })
                      }
                      className="w-full h-1"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                        <span>Scale</span>
                        <span>{Math.round((activePart.scale ?? 1) * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="3.0"
                        step="0.01"
                        value={activePart.scale ?? 1}
                        onChange={(e) =>
                          updateActivePart({ scale: parseFloat(e.target.value) })
                        }
                        className="w-full h-1"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                        <span>Rotation</span>
                        <span>{Math.round(activePart.rotation ?? 0)}°</span>
                      </div>
                      <input
                        type="range"
                        min="-180"
                        max="180"
                        value={Math.round(activePart.rotation ?? 0)}
                        onChange={(e) =>
                          updateActivePart({ rotation: parseInt(e.target.value, 10) })
                        }
                        className="w-full h-1"
                      />
                    </div>
                  </>
                )}

                <div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                    <span>Opacity</span>
                    <span>{Math.round((activePart.opacity ?? 1) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={activePart.opacity ?? 1}
                    onChange={(e) =>
                      updateActivePart({ opacity: parseFloat(e.target.value) })
                    }
                    className="w-full h-1"
                  />
                </div>

                <div className="flex items-center justify-between text-[8px] font-mono text-slate-500 pt-0.5">
                  <span>X: {Math.round(activePart.x ?? 400)}</span>
                  <span>Y: {Math.round(activePart.y ?? 520)}</span>
                </div>
                <p className="text-[7px] text-slate-400 italic leading-tight">
                  Drag on canvas to move • Arrow keys nudge (Shift = 10px)
                </p>
              </div>
            </div>
          )}
        </section>

        {/* 5. Backdrop & Download Preview */}
        <section className="pt-0.5">
          <div
            className="flex items-center justify-between cursor-pointer py-1 select-none"
            onClick={() => setExportExpanded((v) => !v)}
          >
            <h2 className="font-black text-[9px] uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
              <Download size={11} className="text-orange-500" /> Backdrop &amp; Export
            </h2>
            <ChevronDown
              size={12}
              className={`transition-transform text-slate-400 ${exportExpanded ? 'rotate-180' : ''}`}
            />
          </div>
          {exportExpanded && (
            <div className="mt-1.5 space-y-2">
              <div className="flex flex-wrap gap-1">
                {[
                  { id: 'transparent', label: 'Transp.' },
                  { id: 'white', label: 'White' },
                  { id: 'dark', label: 'Dark' },
                  { id: 'wood', label: 'Wood' },
                  { id: 'custom', label: 'Custom' }
                ].map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() =>
                      setWatchAssembly((prev) => ({ ...prev, backdrop: bg.id }))
                    }
                    className={`px-2 py-0.5 rounded text-[7.5px] font-black uppercase border ${
                      watchAssembly.backdrop === bg.id
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
                {watchAssembly.backdrop === 'custom' && (
                  <input
                    type="color"
                    value={watchAssembly.backdropColor || '#f8fafc'}
                    onChange={(e) =>
                      setWatchAssembly((prev) => ({
                        ...prev,
                        backdropColor: e.target.value
                      }))
                    }
                    className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                  />
                )}
              </div>

              <label className="flex items-center gap-1.5 text-[8.5px] font-bold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(watchAssembly.showCrystalSheen)}
                  onChange={(e) =>
                    setWatchAssembly((prev) => ({
                      ...prev,
                      showCrystalSheen: e.target.checked
                    }))
                  }
                  className="w-3 h-3 accent-orange-600"
                />
                Crystal Glass Sheen Overlay
              </label>

              <div className="grid grid-cols-3 gap-1">
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                  className="text-[8.5px] font-bold border rounded p-1 bg-white"
                  title="Format"
                >
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                </select>
                <select
                  value={exportScale}
                  onChange={(e) => setExportScale(parseInt(e.target.value, 10))}
                  className="text-[8.5px] font-bold border rounded p-1 bg-white"
                  title="Resolution"
                >
                  <option value={1}>1× (Std)</option>
                  <option value={2}>2× (HD)</option>
                </select>
                <select
                  value={exportAspect}
                  onChange={(e) => setExportAspect(e.target.value)}
                  className="text-[8.5px] font-bold border rounded p-1 bg-white"
                  title="Aspect Ratio"
                >
                  <option value="portrait">Portrait</option>
                  <option value="square">Square 1:1</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleDownloadPreview}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[9.5px] font-black uppercase tracking-wider shadow-md transition-colors"
              >
                <Download size={13} /> Download Watch Preview
              </button>
            </div>
          )}
        </section>
      </aside>

      {/* Interactive Watch Assembly Canvas */}
      <div className="flex-1 relative flex items-center justify-center wood-grain p-3 lg:p-5 overflow-hidden">
        <div className="bg-white/10 backdrop-blur-sm p-2.5 lg:p-4 rounded-[28px] lg:rounded-[38px] watch-preview-shadow border-2 lg:border-4 border-white/20 flex items-center justify-center max-h-full max-w-full">
          <canvas
            ref={canvasRef}
            width={WATCH_CANVAS_W}
            height={WATCH_CANVAS_H}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            style={watchAssembly.backdrop === 'transparent' ? CHECKERBOARD_BG : undefined}
            className={`rounded-[20px] shadow-2xl touch-none object-contain ${
              activePart?.locked ? 'cursor-not-allowed' : 'cursor-move'
            } ${
              isSplit
                ? 'max-h-[calc(100vh-140px)] w-auto max-w-[260px] xl:max-w-[340px]'
                : 'max-h-[calc(100vh-140px)] w-auto max-w-full'
            }`}
          />
        </div>
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 bg-black/55 backdrop-blur-md text-white/90 text-[9px] font-bold px-3 py-1 rounded-full border border-white/15 pointer-events-none whitespace-nowrap">
          Active: <span className="text-orange-400 uppercase">{selectedKey}</span>
          {activePart?.locked ? ' (Locked)' : ' • Drag to position'}
        </div>
      </div>
    </div>
  );
};
