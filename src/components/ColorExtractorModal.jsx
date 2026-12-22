import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pipette, Upload, X, Check, Image as ImageIcon, Sparkles, ZoomIn } from 'lucide-react';
import { rgbToHex, hexToRgb, isValidHex, formatHex, extractDominantColors } from '../utils/colorExtractor.js';

export const ColorExtractorModal = ({
  isOpen,
  onClose,
  onApplyDialColor,
  onApplyIndexColor,
  layers = [],
  currentDialColor = '#FFFFFF',
  currentDialSettings = {}
}) => {
  const [activeImageSrc, setActiveImageSrc] = useState(null);
  const [activeImageName, setActiveImageName] = useState('');
  const [dominantPalette, setDominantPalette] = useState([]);
  const [selectedColor, setSelectedColor] = useState(currentDialColor);
  const [hoverColor, setHoverColor] = useState(null);
  const [loupePos, setLoupePos] = useState({ x: 0, y: 0, visible: false });
  const [loupePixelData, setLoupePixelData] = useState(null);

  const fileInputRef = useRef(null);
  const canvasRef = useRef(null);
  const loupeCanvasRef = useRef(null);
  const offscreenCanvasRef = useRef(null);
  const imageElementRef = useRef(null);

  // Filter image layers from current project
  const imageLayers = layers.filter(l => l.type === 'image' && (l.img || l.imgSrc));

  // Initialize with either the first image layer or reset
  useEffect(() => {
    if (isOpen) {
      setSelectedColor(currentDialColor || '#FFFFFF');
      if (imageLayers.length > 0 && !activeImageSrc) {
        const first = imageLayers[0];
        const src = first.img ? first.img.src : first.imgSrc;
        setActiveImageSrc(src);
        setActiveImageName(first.name || 'Project Image Layer');
      }
    }
  }, [isOpen, imageLayers, currentDialColor, activeImageSrc]);

  // When active image changes, draw to canvas and extract dominant colors
  useEffect(() => {
    if (!activeImageSrc) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      imageElementRef.current = img;

      // Draw onto offscreen canvas for pixel accurate sampling
      const offCanvas = document.createElement('canvas');
      offCanvas.width = img.naturalWidth || img.width;
      offCanvas.height = img.naturalHeight || img.height;
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      offCtx.drawImage(img, 0, 0);
      offscreenCanvasRef.current = offCanvas;

      // Draw onto display canvas
      const displayCanvas = canvasRef.current;
      if (displayCanvas) {
        const container = displayCanvas.parentElement;
        const maxW = container ? container.clientWidth - 20 : 460;
        const maxH = 340;

        let scale = Math.min(maxW / img.width, maxH / img.height);
        if (scale > 1) scale = 1;

        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        displayCanvas.width = w;
        displayCanvas.height = h;
        const ctx = displayCanvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
      }

      // Extract dominant color palette
      const palette = await extractDominantColors(img, 8);
      setDominantPalette(palette);
      if (palette.length > 0 && (!selectedColor || selectedColor === '#FFFFFF')) {
        setSelectedColor(palette[0]);
      }
    };
    img.src = activeImageSrc;
  }, [activeImageSrc]);

  // Render magnified pixel patch onto loupe canvas
  useEffect(() => {
    if (!loupePos.visible || !loupePixelData || !loupeCanvasRef.current) return;
    const lCanvas = loupeCanvasRef.current;
    const lCtx = lCanvas.getContext('2d');
    lCtx.imageSmoothingEnabled = false;

    const tempPatch = document.createElement('canvas');
    tempPatch.width = loupePixelData.width;
    tempPatch.height = loupePixelData.height;
    const pCtx = tempPatch.getContext('2d');
    pCtx.putImageData(loupePixelData, 0, 0);

    lCtx.clearRect(0, 0, 72, 72);
    lCtx.drawImage(tempPatch, 0, 0, 72, 72);

    // Subtle pixel grid overlay
    lCtx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    lCtx.lineWidth = 0.5;
    for (let i = 0; i <= 72; i += 8) {
      lCtx.beginPath(); lCtx.moveTo(i, 0); lCtx.lineTo(i, 72); lCtx.stroke();
      lCtx.beginPath(); lCtx.moveTo(0, i); lCtx.lineTo(72, i); lCtx.stroke();
    }

    // Center target box
    lCtx.strokeStyle = '#FFFFFF';
    lCtx.lineWidth = 1.5;
    lCtx.strokeRect(32, 32, 8, 8);
    lCtx.strokeStyle = '#000000';
    lCtx.lineWidth = 0.8;
    lCtx.strokeRect(31, 31, 10, 10);
  }, [loupePos, loupePixelData]);

  // Handle local image file upload
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setActiveImageSrc(event.target.result);
      setActiveImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  // Drag and drop image onto modal
  const handleDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          setActiveImageSrc(event.target.result);
          setActiveImageName(file.name);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Sample pixel color from display canvas
  const sampleColorAt = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left) * (canvas.width / rect.width));
    const y = Math.floor((clientY - rect.top) * (canvas.height / rect.height));

    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
      return null;
    }

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pixel = ctx.getImageData(x, y, 1, 1).data;
    if (pixel[3] < 20) return null; // Ignore transparent pixel

    const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
    return { hex, r: pixel[0], g: pixel[1], b: pixel[2], x, y };
  };

  const handlePointerMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const sampled = sampleColorAt(e.clientX, e.clientY);
    if (sampled) {
      setHoverColor(sampled.hex);
      setLoupePos({
        localX,
        localY,
        visible: true
      });

      // Sample a small 9x9 grid around pixel for magnifying loupe
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const startX = Math.max(0, Math.min(canvas.width - 9, sampled.x - 4));
      const startY = Math.max(0, Math.min(canvas.height - 9, sampled.y - 4));
      const patch = ctx.getImageData(startX, startY, 9, 9);
      setLoupePixelData(patch);
    } else {
      setLoupePos(prev => ({ ...prev, visible: false }));
    }
  };

  const handlePointerLeave = () => {
    setLoupePos(prev => ({ ...prev, visible: false }));
    setHoverColor(null);
  };

  const handleCanvasClick = (e) => {
    const sampled = sampleColorAt(e.clientX, e.clientY);
    if (sampled) {
      setSelectedColor(sampled.hex);
    }
  };

  const handleApplyDial = () => {
    if (selectedColor && onApplyDialColor) {
      onApplyDialColor(selectedColor);
      onClose();
    }
  };

  const handleApplyIndex = () => {
    if (selectedColor && onApplyIndexColor) {
      onApplyIndexColor(selectedColor);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/80 backdrop-blur-sm flex items-center justify-center p-3 lg:p-6"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className="bg-walnut rounded-md border border-burnished-brass/30 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-outline-variant/60 flex items-center justify-between bg-espresso/70">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-sm bg-burnished-brass flex items-center justify-center text-on-burnished-brass">
              <Pipette size={15} />
            </div>
            <div>
              <h2 className="font-headline text-title-md text-parchment leading-tight">
                Dial Color Extractor
              </h2>
              <p className="font-body text-body-sm text-sand">
                Click any pixel or pick an auto-extracted color to match your dial
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content body */}
        <div className="p-4 overflow-y-auto atelier-scroll flex-1 space-y-4">

          {/* Image source bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-espresso/60 p-2 rounded-sm border border-outline-variant/60">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-mono-sm text-sand flex items-center gap-1">
                <ImageIcon size={12} /> SOURCE:
              </span>

              {imageLayers.length > 0 && imageLayers.map((layer, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    const src = layer.img ? layer.img.src : layer.imgSrc;
                    setActiveImageSrc(src);
                    setActiveImageName(layer.name || `Layer ${idx + 1}`);
                  }}
                  className={`px-2 py-0.5 rounded-sm font-mono text-[11px] transition-colors flex items-center gap-1 border ${
                    activeImageName === (layer.name || `Layer ${idx + 1}`)
                      ? 'bg-burnished-brass text-on-burnished-brass border-burnished-brass'
                      : 'bg-espresso text-sand border-outline-variant hover:text-parchment'
                  }`}
                >
                  <span className="truncate max-w-[120px]">{layer.name || `Layer ${idx + 1}`}</span>
                </button>
              ))}
            </div>

            <div>
              <button
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-espresso hover:border-burnished-brass text-parchment border border-outline-variant rounded-sm font-label text-label-sm transition-colors"
              >
                <Upload size={11} className="text-burnished-brass" />
                <span>Upload Reference Photo</span>
              </button>
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileUpload}
              />
            </div>
          </div>

          {/* Main Visual Extractor Area */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* Left 2 Cols: Image Canvas & Loupe */}
            <div className="md:col-span-2 flex flex-col items-center justify-center bg-espresso rounded-sm p-3 relative min-h-[260px] overflow-hidden border border-outline-variant/60">
              {activeImageSrc ? (
                <div className="relative inline-block cursor-crosshair">
                  <canvas
                    ref={canvasRef}
                    onPointerMove={handlePointerMove}
                    onPointerLeave={handlePointerLeave}
                    onClick={handleCanvasClick}
                    className="max-w-full rounded-sm touch-none block"
                  />
                  {loupePos.visible && hoverColor && (
                    <div
                      className={`pointer-events-none absolute z-30 flex flex-col items-center transform -translate-x-1/2 ${
                        loupePos.localY < 90 ? 'pt-3 translate-y-0' : '-translate-y-full pb-3'
                      }`}
                      style={{
                        left: loupePos.localX,
                        top: loupePos.localY
                      }}
                    >
                      <div className="w-[72px] h-[72px] rounded-full border-2 border-burnished-brass overflow-hidden bg-espresso ring-2 ring-espresso/70">
                        <canvas ref={loupeCanvasRef} width={72} height={72} className="w-full h-full" />
                      </div>
                      <div className="mt-1 bg-espresso/95 text-parchment text-[10px] font-mono px-2 py-0.5 rounded-full flex items-center gap-1 border border-outline-variant">
                        <span className="w-2.5 h-2.5 rounded-full border border-parchment/50" style={{ backgroundColor: hoverColor }} />
                        <span>{hoverColor}</span>
                      </div>
                    </div>
                  )}
                  {hoverColor && (
                    <div className="absolute bottom-2 left-2 bg-espresso/85 text-parchment text-[10px] font-mono px-2 py-0.5 rounded-sm border border-outline-variant/70 flex items-center gap-1.5 pointer-events-none">
                      <span className="w-3 h-3 rounded-full border border-parchment/50" style={{ backgroundColor: hoverColor }} />
                      <span>{hoverColor}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  className="flex flex-col items-center justify-center text-sand p-8 border border-dashed border-outline rounded-sm cursor-pointer hover:border-burnished-brass hover:text-parchment transition-colors text-center"
                >
                  <Upload size={32} className="mb-2 text-burnished-brass/70" />
                  <p className="font-label text-label-sm">Upload or drag &amp; drop reference image</p>
                  <p className="font-body text-body-sm text-sand/70 mt-1">Supports PNG, JPG, WEBP — watch photos, artwork, logos</p>
                </div>
              )}
            </div>

            {/* Right Col: Extracted Palette, Selection & Dial Preview */}
            <div className="flex flex-col gap-3">

              {/* Dominant Palette */}
              <div className="bg-espresso/60 p-2.5 rounded-sm border border-outline-variant/60">
                <div className="flex items-center gap-1 font-mono text-[10px] text-sand mb-2">
                  <Sparkles size={11} className="text-burnished-brass" /> AUTO-DETECTED PALETTE
                </div>
                {dominantPalette.length > 0 ? (
                  <div className="grid grid-cols-4 gap-1.5">
                    {dominantPalette.map((col, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedColor(col)}
                        title={col}
                        className={`h-8 rounded-xs border-2 transition-all flex flex-col items-center justify-center relative ${
                          selectedColor.toLowerCase() === col.toLowerCase()
                            ? 'border-burnished-brass'
                            : 'border-outline-variant/60 hover:border-outline'
                        }`}
                        style={{ backgroundColor: col }}
                      >
                        {selectedColor.toLowerCase() === col.toLowerCase() && (
                          <Check size={13} className="text-parchment drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-body-sm text-sand/70">Load an image to extract dominant colors</p>
                )}
              </div>

              {/* Selected Color Readout */}
              <div className="bg-espresso/60 p-2.5 rounded-sm border border-outline-variant/60 space-y-2">
                <span className="font-mono text-[10px] text-sand block">SELECTED COLOR</span>
                <div className="flex items-center gap-2">
                  <div
                    className="w-10 h-10 rounded-xs border border-outline-variant shrink-0"
                    style={{ backgroundColor: selectedColor }}
                  />
                  <div className="flex-1">
                    <input
                      type="text"
                      value={selectedColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isValidHex(val)) {
                          setSelectedColor(formatHex(val));
                        } else {
                          setSelectedColor(val);
                        }
                      }}
                      className="w-full font-mono text-mono-sm uppercase p-1 border border-outline-variant rounded-xs bg-espresso text-parchment outline-none focus:border-burnished-brass"
                    />
                    <div className="text-[10px] text-sand font-mono mt-0.5">
                      RGB: {hexToRgb(selectedColor).r}, {hexToRgb(selectedColor).g}, {hexToRgb(selectedColor).b}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Dial Mini Preview */}
              <div className="bg-espresso/60 p-2.5 rounded-sm border border-outline-variant/60 flex flex-col items-center">
                <span className="font-mono text-[10px] text-sand mb-2 self-start">DIAL LIVE PREVIEW</span>
                <div
                  className="w-24 h-24 rounded-full border border-outline-variant relative flex items-center justify-center overflow-hidden transition-colors"
                  style={{ backgroundColor: selectedColor }}
                >
                  {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => (
                    <div
                      key={deg}
                      className="absolute w-0.5 h-2 bg-espresso/60 top-1"
                      style={{
                        transformOrigin: '50% 44px',
                        transform: `rotate(${deg}deg)`
                      }}
                    />
                  ))}
                  <div className="w-2 h-2 rounded-full bg-burnished-brass border border-espresso" />
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-outline-variant/60 bg-espresso/70 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-sand">
            Click anywhere on the image to sample that exact pixel color.
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-sm border border-outline-variant bg-walnut text-sand hover:text-parchment font-label text-label-sm transition-colors"
            >
              Cancel
            </button>
            {onApplyIndexColor && (
              <button
                onClick={handleApplyIndex}
                className="px-3 py-1.5 rounded-sm border border-outline-variant bg-espresso text-parchment hover:border-burnished-brass font-label text-label-sm transition-colors"
              >
                Set as Index
              </button>
            )}
            <button
              onClick={handleApplyDial}
              className="px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors flex items-center gap-1"
            >
              <Check size={14} /> Apply as Dial Color
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

