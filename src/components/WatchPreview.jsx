import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Maximize, Clock, Download } from 'lucide-react';
import { PRESET_WATCH_MODELS } from '../constants/presets.js';
import { drawDialToContext } from '../utils/dialRenderer.js';
import {
  BUILTIN_HAND_STYLES,
  HAND_FINISHES,
  drawHorologyHands
} from '../utils/handStyles.js';

export const WatchPreview = ({
  showPreview,
  previewPhoto,
  setPreviewPhoto,
  previewConfig,
  setPreviewConfig,
  layers,
  dialSettings,
  customMarkerImg,
  loadedAssetImages,
  customHandSets = [],
  onRegisterCapture
}) => {
  const previewCanvasRef = useRef(null);
  const isDraggingFaceRef = useRef(false);
  const previewDragRef = useRef({ startMouseX: 0, startMouseY: 0, startFaceX: 0, startFaceY: 0 });

  // Hand & export state
  const [selectedModelId, setSelectedModelId] = useState('rolex-silver');
  const [handStyleId, setHandStyleId] = useState('dauphine');
  const [handFinishId, setHandFinishId] = useState('silver');
  const [timeMinutes, setTimeMinutes] = useState(610); // 10:10 default
  const [secondHandColor, setSecondHandColor] = useState('#D32F2F');
  const [showHands, setShowHands] = useState(true);
  const [liveClock, setLiveClock] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const [downloadFormat, setDownloadFormat] = useState('png');

  // Auto load default watch model image on mount / change
  useEffect(() => {
    const selectedModel = PRESET_WATCH_MODELS.find((m) => m.id === selectedModelId);
    if (selectedModel) {
      const img = new Image();
      img.onload = () => setPreviewPhoto(img);
      img.src = selectedModel.src;
    }
  }, [selectedModelId, setPreviewPhoto]);

  // Live clock ticking interval
  useEffect(() => {
    if (!showPreview || !showHands || !liveClock) return;
    const timer = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [showPreview, showHands, liveClock]);

  const handleModelChange = (modelId) => {
    setSelectedModelId(modelId);
    if (modelId === 'custom') return;
    const selectedModel = PRESET_WATCH_MODELS.find((m) => m.id === modelId);
    if (selectedModel) {
      const img = new Image();
      img.onload = () => setPreviewPhoto(img);
      img.src = selectedModel.src;
    }
  };

  const handleModelPhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setPreviewPhoto(img);
        setSelectedModelId('custom');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderPreviewToCanvas = useCallback(
    (canvas, width = 500, height = 650) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const scaleFactor = width / 500;
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.scale(scaleFactor, scaleFactor);

      if (previewPhoto) {
        ctx.save();
        ctx.translate(250, 325);
        ctx.scale(previewConfig.scale, previewConfig.scale);
        const imgRatio = previewPhoto.width / previewPhoto.height;
        const dWidth = 500;
        const dHeight = 500 / imgRatio;
        ctx.drawImage(previewPhoto, -dWidth / 2, -dHeight / 2, dWidth, dHeight);
        ctx.restore();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 500, 650);
        ctx.fillStyle = '#94a3b8';
        ctx.textAlign = 'center';
        ctx.font = 'bold 11px Inter';
        ctx.fillText('Select or upload watch model photo', 250, 325);
      }

      // Render Live Dial on top of Watch Preview Case
      drawDialToContext(ctx, previewConfig.x, previewConfig.y, previewConfig.r, previewConfig.r / 220, {
        layers,
        dialSettings,
        customMarkerImg,
        loadedAssetImages
      });

      // Horology Live Hands
      if (showHands) {
        const customHandRecord = customHandSets.find((h) => h.id === handStyleId);
        drawHorologyHands(ctx, {
          cx: previewConfig.x,
          cy: previewConfig.y,
          radius: previewConfig.r,
          styleId: customHandRecord ? 'dauphine' : handStyleId,
          customHandDef: customHandRecord?.meta || null,
          finishId: handFinishId,
          secondHandColor,
          timeMinutes,
          liveClock,
          shadow: true
        });
      }

      ctx.restore();
    },
    [
      previewPhoto,
      previewConfig,
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages,
      showHands,
      handStyleId,
      customHandSets,
      handFinishId,
      timeMinutes,
      secondHandColor,
      liveClock
    ]
  );

  useEffect(() => {
    if (!showPreview || !previewCanvasRef.current) return;
    renderPreviewToCanvas(previewCanvasRef.current, 500, 650);
  }, [showPreview, renderPreviewToCanvas, liveTick]);

  // Register a capture helper so Watch Builder's Quick Band Try-On can pull this preview directly
  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture(() => {
      const off = document.createElement('canvas');
      off.width = 500;
      off.height = 650;
      const oCtx = off.getContext('2d');
      oCtx.fillStyle = '#ffffff';
      oCtx.fillRect(0, 0, 500, 650);
      renderPreviewToCanvas(off, 500, 650);
      return off.toDataURL('image/png');
    });
  }, [onRegisterCapture, renderPreviewToCanvas]);

  const handleDownloadPreview = () => {
    const off = document.createElement('canvas');
    off.width = 1000;
    off.height = 1300;
    const oCtx = off.getContext('2d');
    if (downloadFormat === 'jpg') {
      oCtx.fillStyle = '#FFFFFF';
      oCtx.fillRect(0, 0, 1000, 1300);
    }
    renderPreviewToCanvas(off, 1000, 1300);

    const mime = downloadFormat === 'jpg' ? 'image/jpeg' : 'image/png';
    const dataUrl = downloadFormat === 'jpg' ? off.toDataURL(mime, 0.95) : off.toDataURL(mime);
    const link = document.createElement('a');
    link.download = `watch_quick_preview_${dialSettings.diameterMm || 42}mm.${downloadFormat}`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getCoords = (e) => {
    const rect = e.target.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleInputStart = (e) => {
    isDraggingFaceRef.current = true;
    const coords = getCoords(e);
    const factorX = 500 / e.target.clientWidth;
    const factorY = 650 / e.target.clientHeight;
    previewDragRef.current = {
      startMouseX: coords.x * factorX,
      startMouseY: coords.y * factorY,
      startFaceX: previewConfig.x,
      startFaceY: previewConfig.y
    };
  };

  const handleInputMove = (e) => {
    if (!isDraggingFaceRef.current) return;
    const coords = getCoords(e);
    const factorX = 500 / e.target.clientWidth;
    const factorY = 650 / e.target.clientHeight;
    const dx = coords.x * factorX - previewDragRef.current.startMouseX;
    const dy = coords.y * factorY - previewDragRef.current.startMouseY;
    setPreviewConfig((prev) => ({
      ...prev,
      x: previewDragRef.current.startFaceX + dx,
      y: previewDragRef.current.startFaceY + dy
    }));
  };

  const handleInputEnd = () => {
    isDraggingFaceRef.current = false;
  };

  if (!showPreview) return null;

  return (
    <div className="w-full lg:w-[330px] wood-grain border-t lg:border-t-0 lg:border-l flex flex-col items-center p-3 shadow-2xl z-20 overflow-y-auto shrink-0">
      {/* Quick Preview Controls Card */}
      <div className="w-full bg-white/95 backdrop-blur-md rounded-lg border border-white p-2 mb-3 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Maximize size={12} className="text-slate-500" />
            <span className="text-[9px] font-black text-slate-700 uppercase tracking-tighter">
              Quick Dial Preview
            </span>
          </div>
          <div className="flex items-center gap-1">
            <select
              value={downloadFormat}
              onChange={(e) => setDownloadFormat(e.target.value)}
              className="text-[8px] font-bold border rounded px-1 py-0.5 bg-white"
              title="Preview download format"
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
            <button
              type="button"
              onClick={handleDownloadPreview}
              className="flex items-center gap-1 bg-orange-600 hover:bg-orange-700 text-white text-[8px] font-black uppercase px-2 py-0.5 rounded shadow-sm transition-colors"
              title="Download Quick Preview (1000×1300)"
            >
              <Download size={10} /> Save
            </button>
          </div>
        </div>

        {/* Watch Model Presets */}
        <div className="space-y-0.5">
          <div className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">
            Watch Case Model
          </div>
          <div className="grid grid-cols-3 gap-1 mt-1">
            {PRESET_WATCH_MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.name}
                onClick={() => handleModelChange(m.id)}
                className={`relative rounded overflow-hidden border-2 transition-all hover:scale-105 active:scale-95 h-12 ${
                  selectedModelId === m.id
                    ? 'border-orange-500 ring-2 ring-orange-300'
                    : 'border-slate-200 hover:border-slate-400'
                }`}
              >
                <img src={m.src} alt={m.name} className="w-full h-full object-cover" />
                <div className="absolute bottom-0 left-0 right-0 bg-black/55 text-white text-[5.5px] font-bold px-0.5 py-px truncate leading-tight">
                  {m.name}
                </div>
              </button>
            ))}
          </div>
          <label className="mt-1 flex items-center gap-1 text-[8px] font-bold text-slate-400 uppercase tracking-tighter cursor-pointer hover:text-orange-600 transition-colors">
            <span>Upload Custom Photo</span>
            <input type="file" onChange={handleModelPhotoUpload} className="hidden" accept="image/*" />
          </label>
        </div>

        {/* Scale & Positioning Sliders */}
        <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">Zoom</span>
            <input
              type="range"
              min="0.1"
              max="3.0"
              step="0.01"
              value={previewConfig.scale}
              onChange={(e) => setPreviewConfig({ ...previewConfig, scale: parseFloat(e.target.value) })}
              className="flex-1 h-0.5 mx-2 accent-slate-400"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">Size</span>
            <input
              type="range"
              min="10"
              max="300"
              value={previewConfig.r}
              onChange={(e) => setPreviewConfig({ ...previewConfig, r: parseInt(e.target.value, 10) })}
              className="flex-1 h-0.5 mx-2 accent-slate-400"
            />
          </div>
        </div>

        {/* Live Hands Controls */}
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <Clock size={11} className="text-orange-600" />
              <span className="text-[8px] font-black text-slate-600 uppercase tracking-tighter">
                Live Hands
              </span>
            </div>
            <div className="flex items-center gap-2">
              {showHands && (
                <label className="flex items-center gap-1 text-[8px] font-bold text-slate-500 uppercase cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveClock}
                    onChange={(e) => setLiveClock(e.target.checked)}
                    className="w-3 h-3 accent-orange-600 cursor-pointer"
                  />
                  Live
                </label>
              )}
              <label className="flex items-center gap-1 text-[8px] font-bold text-slate-500 uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHands}
                  onChange={(e) => setShowHands(e.target.checked)}
                  className="w-3 h-3 accent-orange-600 cursor-pointer"
                />
                Show
              </label>
            </div>
          </div>

          {showHands && (
            <div className="space-y-1 bg-slate-50 p-1.5 rounded border">
              <div className="grid grid-cols-3 gap-1">
                <div>
                  <div className="text-[6.5px] font-bold text-slate-400 uppercase">Style</div>
                  <select
                    value={handStyleId}
                    onChange={(e) => setHandStyleId(e.target.value)}
                    className="w-full text-[8px] p-0.5 border rounded bg-white font-bold"
                  >
                    <optgroup label="Classic Styles">
                      {BUILTIN_HAND_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name.split(' ')[0]}
                        </option>
                      ))}
                    </optgroup>
                    {customHandSets.length > 0 && (
                      <optgroup label="Cloned Custom">
                        {customHandSets.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
                <div>
                  <div className="text-[6.5px] font-bold text-slate-400 uppercase">Finish</div>
                  <select
                    value={handFinishId}
                    onChange={(e) => setHandFinishId(e.target.value)}
                    className="w-full text-[8px] p-0.5 border rounded bg-white font-bold"
                  >
                    {HAND_FINISHES.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="text-[6.5px] font-bold text-slate-400 uppercase">Second</div>
                  <select
                    value={secondHandColor}
                    onChange={(e) => setSecondHandColor(e.target.value)}
                    className="w-full text-[8px] p-0.5 border rounded bg-white font-bold"
                  >
                    <option value="#D32F2F">Red</option>
                    <option value="#1E40AF">Blue</option>
                    <option value="#D4AF37">Gold</option>
                    <option value="#000000">Black</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>

              {!liveClock && (
                <div>
                  <div className="flex justify-between text-[7px] font-bold text-slate-400 uppercase">
                    <span>Time Setting</span>
                    <span>
                      {Math.floor((timeMinutes / 60) % 12 || 12)}:
                      {String(Math.floor(timeMinutes % 60)).padStart(2, '0')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="720"
                    value={timeMinutes}
                    onChange={(e) => setTimeMinutes(parseInt(e.target.value, 10))}
                    className="w-full h-0.5 accent-orange-600"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Watch Canvas Preview */}
      <div className="watch-preview-shadow rounded-[36px] overflow-hidden bg-white/95 p-1.5 shrink-0 border-4 border-white/20 mb-4 lg:mb-0">
        <canvas
          ref={previewCanvasRef}
          width={500}
          height={650}
          onPointerDown={handleInputStart}
          onPointerMove={handleInputMove}
          onPointerUp={handleInputEnd}
          onPointerLeave={handleInputEnd}
          className="w-[270px] h-[351px] lg:w-[290px] lg:h-[377px] bg-white cursor-move rounded-[22px] touch-none"
        />
      </div>
    </div>
  );
};
