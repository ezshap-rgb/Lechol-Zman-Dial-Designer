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
  onRegisterCapture,
  embedded = false,
  pipCanvasRef = null,
  onModelNameChange
}) => {
  const previewCanvasRef = useRef(null);
  const isDraggingFaceRef = useRef(false);
  const previewDragRef = useRef({ startMouseX: 0, startMouseY: 0, startFaceX: 0, startFaceY: 0 });

  const [selectedModelId, setSelectedModelId] = useState('rolex-silver');
  const [handStyleId, setHandStyleId] = useState('dauphine');
  const [handFinishId, setHandFinishId] = useState('silver');
  const [timeMinutes, setTimeMinutes] = useState(610);
  const [secondHandColor, setSecondHandColor] = useState('#D32F2F');
  const [showHands, setShowHands] = useState(true);
  const [liveClock, setLiveClock] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const [downloadFormat, setDownloadFormat] = useState('png');

  useEffect(() => {
    const selectedModel = PRESET_WATCH_MODELS.find((m) => m.id === selectedModelId);
    if (selectedModel) {
      onModelNameChange?.(selectedModel.name);
      const img = new Image();
      img.onload = () => setPreviewPhoto(img);
      img.src = selectedModel.src;
    } else {
      onModelNameChange?.('Custom Case');
    }
  }, [selectedModelId, setPreviewPhoto, onModelNameChange]);

  useEffect(() => {
    if ((!showPreview && !pipCanvasRef?.current) || !showHands || !liveClock) return;
    const timer = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [showPreview, pipCanvasRef, showHands, liveClock]);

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
        ctx.fillStyle = '#161210';
        ctx.fillRect(0, 0, 500, 650);
        ctx.fillStyle = '#B5ABA0';
        ctx.textAlign = 'center';
        ctx.font = 'bold 11px Lato, sans-serif';
        ctx.fillText('Select or upload watch model photo', 250, 325);
      }

      drawDialToContext(ctx, previewConfig.x, previewConfig.y, previewConfig.r, previewConfig.r / 220, {
        layers,
        dialSettings,
        customMarkerImg,
        loadedAssetImages
      });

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
    if (showPreview && previewCanvasRef.current) {
      renderPreviewToCanvas(previewCanvasRef.current, 500, 650);
    }
    if (pipCanvasRef?.current) {
      renderPreviewToCanvas(pipCanvasRef.current, 250, 325);
    }
  }, [showPreview, pipCanvasRef, renderPreviewToCanvas, liveTick]);

  // Always register capture helper so Strap Lab's "Use Dial Preview" works from anywhere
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

  if (!showPreview && !embedded) return null;

  return (
    <div
      className={
        embedded
          ? `w-full flex flex-col gap-gutter-md ${showPreview ? '' : 'hidden'}`
          : 'w-full lg:w-[330px] bg-walnut border-t lg:border-t-0 lg:border-l border-outline-variant/60 flex flex-col items-center p-3 z-20 overflow-y-auto atelier-scroll shrink-0 gap-3'
      }
    >
      {/* Header & Save */}
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Maximize size={12} className="text-burnished-brass" />
          <span className="font-mono text-mono-sm text-sand">
            QUICK DIAL PREVIEW
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <select
            value={downloadFormat}
            onChange={(e) => setDownloadFormat(e.target.value)}
            className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-0.5 font-mono text-[11px] text-parchment focus:border-burnished-brass outline-none"
            title="Preview download format"
          >
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>
          <button
            type="button"
            onClick={handleDownloadPreview}
            className="flex items-center gap-1 bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-mono text-[11px] px-2 py-0.5 rounded-xs transition-colors"
            title="Download Quick Preview (1000×1300)"
          >
            <Download size={11} /> SAVE
          </button>
        </div>
      </div>

      {/* Watch Model Presets */}
      <div className="w-full space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-mono-sm text-sand">WATCH CASE MODEL</span>
          <label className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft cursor-pointer transition-colors">
            <span>UPLOAD PHOTO</span>
            <input type="file" onChange={handleModelPhotoUpload} className="hidden" accept="image/*" />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PRESET_WATCH_MODELS.map((m) => {
            const active = selectedModelId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.name}
                onClick={() => handleModelChange(m.id)}
                className={`relative rounded-sm overflow-hidden border h-14 transition-colors ${
                  active
                    ? 'border-burnished-brass'
                    : 'border-outline-variant hover:border-outline'
                }`}
              >
                <img src={m.src} alt={m.name} className="w-full h-full object-cover" />
                <div className="absolute bottom-0 inset-x-0 bg-espresso/85 text-parchment font-mono text-[9px] px-1 py-0.5 truncate">
                  {m.name}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Zoom & Size Sliders */}
      <div className="w-full grid grid-cols-2 gap-gutter-md">
        <div className="space-y-1">
          <span className="font-mono text-mono-sm text-sand block">ZOOM</span>
          <input
            type="range"
            min="0.1"
            max="3.0"
            step="0.01"
            value={previewConfig.scale}
            onChange={(e) => setPreviewConfig({ ...previewConfig, scale: parseFloat(e.target.value) })}
            className="atelier-slider"
          />
        </div>
        <div className="space-y-1">
          <span className="font-mono text-mono-sm text-sand block">SIZE</span>
          <input
            type="range"
            min="10"
            max="300"
            value={previewConfig.r}
            onChange={(e) => setPreviewConfig({ ...previewConfig, r: parseInt(e.target.value, 10) })}
            className="atelier-slider"
          />
        </div>
      </div>

      {/* Live Hands Controls */}
      <div className="w-full pt-gutter-sm border-t border-outline-variant/60 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Clock size={12} className="text-burnished-brass" />
            <span className="font-mono text-mono-sm text-sand">LIVE HANDS</span>
          </div>
          <div className="flex items-center gap-gutter-md">
            {showHands && (
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-sand cursor-pointer">
                <input
                  type="checkbox"
                  checked={liveClock}
                  onChange={(e) => setLiveClock(e.target.checked)}
                  className="w-3.5 h-3.5 accent-[#C89B3C] cursor-pointer"
                />
                <span>LIVE</span>
              </label>
            )}
            <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-parchment cursor-pointer">
              <input
                type="checkbox"
                checked={showHands}
                onChange={(e) => setShowHands(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#C89B3C] cursor-pointer"
              />
              <span>SHOW</span>
            </label>
          </div>
        </div>

        {showHands && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-gutter-xs">
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-sand">STYLE</span>
                <select
                  value={handStyleId}
                  onChange={(e) => setHandStyleId(e.target.value)}
                  className="w-full bg-espresso border border-outline-variant rounded-sm px-1.5 py-1 font-mono text-[11px] text-parchment outline-none focus:border-burnished-brass"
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
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-sand">FINISH</span>
                <select
                  value={handFinishId}
                  onChange={(e) => setHandFinishId(e.target.value)}
                  className="w-full bg-espresso border border-outline-variant rounded-sm px-1.5 py-1 font-mono text-[11px] text-parchment outline-none focus:border-burnished-brass"
                >
                  {HAND_FINISHES.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-sand">SECOND</span>
                <select
                  value={secondHandColor}
                  onChange={(e) => setSecondHandColor(e.target.value)}
                  className="w-full bg-espresso border border-outline-variant rounded-sm px-1.5 py-1 font-mono text-[11px] text-parchment outline-none focus:border-burnished-brass"
                >
                  <option value="#D32F2F">Red</option>
                  <option value="#1E40AF">Blue</option>
                  <option value="#D4AF37">Gold</option>
                  <option value="#000000">Black</option>
                  <option value="none">None</option>
                </select>
              </label>
            </div>

            {!liveClock && (
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-mono-sm">
                  <span className="text-sand">TIME SETTING</span>
                  <span className="text-parchment">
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
                  className="atelier-slider"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Watch-in-Case Canvas Preview */}
      <div className="w-full bg-espresso border border-outline-variant/60 rounded-sm p-2 flex flex-col items-center gap-1.5">
        <canvas
          ref={previewCanvasRef}
          width={500}
          height={650}
          onPointerDown={handleInputStart}
          onPointerMove={handleInputMove}
          onPointerUp={handleInputEnd}
          onPointerLeave={handleInputEnd}
          className="w-full max-w-[196px] aspect-[500/650] bg-white cursor-move rounded-sm touch-none"
        />
        <span className="font-mono text-[10px] text-sand">
          DRAG DIAL TO ALIGN IN CASE · {dialSettings.diameterMm || 42}MM
        </span>
      </div>
    </div>
  );
};
