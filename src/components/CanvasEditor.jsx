import React, { useRef, useEffect, useCallback, useState } from 'react';
import { Upload, Pipette } from 'lucide-react';
import { drawDialToContext } from '../utils/dialRenderer.js';
import { resolveAtelierImage } from '../data/atelierAssets.js';

export const CanvasEditor = ({
  canvasRef,
  layers,
  setLayers,
  selectedLayerIndex,
  dialSettings,
  customMarkerImg,
  loadedAssetImages,
  onOpenColorExtractor,
  onOpenPreviewTab,
  pipCanvasRef = null,
  previewModelName = 'Rolex Silver',
  workbenchBackdropSrc = ''
}) => {
  const isDraggingRef = useRef(false);
  const mainDragRef = useRef({ startMouseX: 0, startMouseY: 0, initialX: 0, initialY: 0 });
  const [snappedX, setSnappedX] = useState(false);
  const [snappedY, setSnappedY] = useState(false);
  const [stageZoom, setStageZoom] = useState(100);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 500, 500);

    // Draw checkerboard inside dial circle boundary if transparent
    if (dialSettings.transparentBg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(250, 250, 220, 0, Math.PI * 2);
      ctx.clip();
      const checkSize = 12;
      for (let y = 30; y < 470; y += checkSize) {
        for (let x = 30; x < 470; x += checkSize) {
          ctx.fillStyle = ((Math.floor(x / checkSize) + Math.floor(y / checkSize)) % 2 === 0) ? '#211C1A' : '#2B2522';
          ctx.fillRect(x, y, checkSize, checkSize);
        }
      }
      ctx.restore();
    }

    drawDialToContext(ctx, 250, 250, 220, 1, {
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages
    });

    ctx.beginPath();
    ctx.arc(250, 250, 220, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Magnet Center Snapping Visual Guidelines
    if (isDraggingRef.current) {
      ctx.save();
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      if (snappedX) {
        ctx.strokeStyle = '#C89B3C';
        ctx.beginPath(); ctx.moveTo(250, 30); ctx.lineTo(250, 470); ctx.stroke();
      }
      if (snappedY) {
        ctx.strokeStyle = '#C89B3C';
        ctx.beginPath(); ctx.moveTo(30, 250); ctx.lineTo(470, 250); ctx.stroke();
      }
      ctx.restore();
    }
  }, [layers, dialSettings, customMarkerImg, loadedAssetImages, snappedX, snappedY]);

  useEffect(() => {
    drawCanvas();
  }, [drawCanvas]);

  const getCoords = (e) => {
    const rect = e.target.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const scaleX = 500 / rect.width;
    const scaleY = 500 / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  };

  const handleInputStart = (e) => {
    const coords = getCoords(e);
    if (selectedLayerIndex !== null && layers[selectedLayerIndex]) {
      isDraggingRef.current = true;
      mainDragRef.current = {
        startMouseX: coords.x,
        startMouseY: coords.y,
        initialX: layers[selectedLayerIndex].x,
        initialY: layers[selectedLayerIndex].y
      };
    }
  };

  const handleInputMove = (e) => {
    if (!isDraggingRef.current || selectedLayerIndex === null || !layers[selectedLayerIndex]) return;
    const coords = getCoords(e);
    const dx = coords.x - mainDragRef.current.startMouseX;
    const dy = coords.y - mainDragRef.current.startMouseY;
    let newX = mainDragRef.current.initialX + dx;
    let newY = mainDragRef.current.initialY + dy;

    const SNAP_THRESHOLD = 8;
    let isXSnap = false;
    let isYSnap = false;

    if (Math.abs(newX - 250) < SNAP_THRESHOLD) {
      newX = 250;
      isXSnap = true;
    }
    if (Math.abs(newY - 250) < SNAP_THRESHOLD) {
      newY = 250;
      isYSnap = true;
    }

    setSnappedX(isXSnap);
    setSnappedY(isYSnap);

    const newLayers = [...layers];
    newLayers[selectedLayerIndex] = {
      ...newLayers[selectedLayerIndex],
      x: newX,
      y: newY
    };
    setLayers(newLayers);
  };

  const handleInputEnd = () => {
    isDraggingRef.current = false;
    setSnappedX(false);
    setSnappedY(false);
  };

  const activeColor = dialSettings.transparentBg ? 'transparent' : (dialSettings.dialColor || '#FFFFFF');

  return (
    <section
      aria-label="Dial Draft Bench Canvas"
      className="relative flex-1 min-h-0 bg-espresso flex items-center justify-center overflow-hidden p-gutter-lg lg:p-gutter-xl"
    >
      {/* Full-Clarity Studio Bench Backdrop */}
      <img
        src={workbenchBackdropSrc || resolveAtelierImage('asset:bench-backdrop')}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-100 pointer-events-none select-none"
      />
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_48%,rgba(22,18,16,0.06)_0%,rgba(22,18,16,0.38)_100%)]" />

      {/* Top-Left Live Case PiP (True live render synced with Preview tab) */}
      {onOpenPreviewTab && (
        <button
          type="button"
          onClick={onOpenPreviewTab}
          title="Open Preview tab"
          className="hidden sm:flex absolute top-gutter-lg left-gutter-lg z-20 w-32 flex-col gap-gutter-xs bg-walnut/90 backdrop-blur-md border border-outline-variant/70 hover:border-burnished-brass/70 rounded p-gutter-sm text-left transition-colors duration-state-change group"
        >
          <div className="w-full flex items-center justify-between">
            <span className="font-mono text-[10px] text-burnished-brass tracking-wider">LIVE CASE</span>
            <span className="font-mono text-[10px] text-sand group-hover:text-parchment transition-colors">Expand →</span>
          </div>
          <div className="w-full aspect-[500/650] bg-espresso/80 rounded-sm border border-outline-variant/50 flex items-center justify-center overflow-hidden">
            <canvas
              ref={pipCanvasRef}
              width={250}
              height={325}
              className="w-full h-full object-contain bg-white"
            />
          </div>
          <span className="font-mono text-[10px] text-sand truncate w-full text-center">
            {previewModelName} · {dialSettings.diameterMm || 42}mm
          </span>
        </button>
      )}

      {/* Subtle Framing Mat */}
      <div
        className="relative z-10 flex items-center justify-center transition-transform duration-state-change"
        style={{ transform: `scale(${stageZoom / 100})` }}
      >
        <div className="relative w-[320px] h-[320px] sm:w-[430px] sm:h-[430px] xl:w-[510px] xl:h-[510px] rounded-md border border-outline-variant/60 bg-espresso/55 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-6">
          <canvas
            ref={canvasRef}
            width={500}
            height={500}
            onPointerDown={handleInputStart}
            onPointerMove={handleInputMove}
            onPointerUp={handleInputEnd}
            onPointerLeave={handleInputEnd}
            className={`rounded-full canvas-shadow cursor-crosshair touch-none ${
              selectedLayerIndex !== null ? 'cursor-move' : ''
            } w-full h-full`}
            style={{ backgroundColor: activeColor }}
          />
          {layers.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <Upload
                size={48}
                className={dialSettings.transparentBg ? 'text-parchment/35' : 'text-espresso/30'}
              />
              <p
                className={`font-display mt-3 tracking-[0.3em] text-sm sm:text-title-md text-center ${
                  dialSettings.transparentBg ? 'text-parchment/45' : 'text-espresso/40'
                }`}
              >
                DESIGN DIAL
              </p>
            </div>
          )}

          {/* Active Color Pill */}
          <div className="absolute top-gutter-sm right-gutter-sm px-gutter-sm py-1 rounded-full bg-espresso/85 border border-outline-variant/60 flex items-center gap-gutter-xs">
            <span
              className="w-3 h-3 rounded-full border border-outline/60 shrink-0"
              style={{ backgroundColor: activeColor }}
            />
            <span className="font-mono text-mono-sm text-parchment uppercase">
              {dialSettings.transparentBg ? 'TRANSPARENT' : (dialSettings.dialColor || '#FFFFFF')}
            </span>
            {onOpenColorExtractor && (
              <button
                type="button"
                onClick={onOpenColorExtractor}
                className="ml-0.5 p-0.5 rounded hover:bg-walnut text-burnished-brass hover:text-brass-soft transition-colors"
                title="Match color from image"
              >
                <Pipette size={12} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Minimal Floating Stage Zoom Toolbar */}
      <div className="absolute bottom-gutter-lg left-1/2 -translate-x-1/2 z-20 bg-espresso/85 backdrop-blur-md border border-outline-variant/70 rounded-full px-gutter-md py-1.5 flex items-center gap-gutter-md">
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => setStageZoom((z) => Math.max(70, z - 10))}
            aria-label="Zoom out"
            className="w-6 h-6 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut transition-colors font-mono text-mono-sm"
          >
            -
          </button>
          <span className="font-mono text-mono-sm text-parchment w-11 text-center">
            {stageZoom}%
          </span>
          <button
            type="button"
            onClick={() => setStageZoom((z) => Math.min(130, z + 10))}
            aria-label="Zoom in"
            className="w-6 h-6 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut transition-colors font-mono text-mono-sm"
          >
            +
          </button>
        </div>

        <span className="h-3.5 w-px bg-outline-variant/70" aria-hidden="true" />

        <span className="font-mono text-[11px] text-sand whitespace-nowrap">
          {dialSettings.diameterMm || 42}MM · 500×500
        </span>

        {onOpenPreviewTab && (
          <>
            <span className="text-outline-variant select-none hidden sm:inline" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenPreviewTab}
              className="hidden sm:inline font-label text-label-sm text-burnished-brass hover:text-brass-soft transition-colors whitespace-nowrap"
            >
              Case Preview
            </button>
          </>
        )}
      </div>
    </section>
  );
};
