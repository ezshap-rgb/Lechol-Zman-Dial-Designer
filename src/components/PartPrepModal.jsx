import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Upload,
  Sparkles,
  Settings,
  Scissors,
  Circle,
  Crop,
  Check,
  RefreshCw,
  RotateCcw,
  AlertCircle,
  Pipette,
  Search,
  Clipboard,
  ExternalLink
} from 'lucide-react';
import {
  loadImageFromSrc,
  imageToCanvas,
  resizeImageToDataUrl,
  sampleCornerColor,
  processPartImage,
  rgbToHex
} from '../utils/imageCleanup.js';
import {
  CHROMA_OPTIONS,
  extractWatchPartWithGemini
} from '../utils/aiPartExtractor.js';
import { saveWatchPart } from '../utils/watchPartsDb.js';

const PART_CATEGORIES = [
  { id: 'case', label: 'Watch Case / Bezel' },
  { id: 'band', label: 'Full Band / Strap' },
  { id: 'band-top', label: 'Top Strap Half (12h)' },
  { id: 'band-bottom', label: 'Bottom Strap Half (6h)' },
  { id: 'hands', label: 'Pre-Assembled Hands' }
];

const CHECKERBOARD_STYLE = {
  backgroundImage:
    'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), ' +
    'linear-gradient(45deg, transparent 75%, #cbd5e1 75%), ' +
    'linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)',
  backgroundSize: '18px 18px',
  backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
  backgroundColor: '#f1f5f9'
};

export const PartPrepModal = ({
  isOpen,
  initialCategory = 'case',
  onClose,
  onApplyPart,
  onOpenAiSettings,
  geminiConfigured = false
}) => {
  const [category, setCategory] = useState(initialCategory);
  const [partName, setPartName] = useState('');
  const [saveToLibrary, setSaveToLibrary] = useState(true);

  const [originalDataUrl, setOriginalDataUrl] = useState(null);
  const [workingDataUrl, setWorkingDataUrl] = useState(null);
  const [workingImg, setWorkingImg] = useState(null);
  const [aiEdited, setAiEdited] = useState(false);

  // AI Extract controls
  const [chromaHex, setChromaHex] = useState('#FF00FF');
  const [customInstruction, setCustomInstruction] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNote, setAiNote] = useState('');

  // Background removal controls
  const [removeBgEnabled, setRemoveBgEnabled] = useState(false);
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [tolerance, setTolerance] = useState(35);
  const [feather, setFeather] = useState(1);
  const [edgeFloodOnly, setEdgeFloodOnly] = useState(true);
  const [despill, setDespill] = useState(false);
  const [pickingBgColor, setPickingBgColor] = useState(false);

  // Circular dial cutout (for cases)
  const [punchCircleEnabled, setPunchCircleEnabled] = useState(false);
  const [cxRatio, setCxRatio] = useState(0.5);
  const [cyRatio, setCyRatio] = useState(0.5);
  const [radiusRatio, setRadiusRatio] = useState(0.32);
  const [featherPx, setFeatherPx] = useState(2);

  // Quick crop controls
  const [cropTop, setCropTop] = useState(0);
  const [cropBottom, setCropBottom] = useState(0);
  const [cropLeft, setCropLeft] = useState(0);
  const [cropRight, setCropRight] = useState(0);

  const [hasOpaqueBackgroundHint, setHasOpaqueBackgroundHint] = useState(false);
  const [previewSize, setPreviewSize] = useState({ w: 0, h: 0 });
  const [applying, setApplying] = useState(false);

  // Web search & clipboard paste state
  const [searchQuery, setSearchQuery] = useState('');
  const [pasteNotice, setPasteNotice] = useState('');

  const fileInputRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const processedCanvasRef = useRef(null);

  // Reset modal when opened
  useEffect(() => {
    if (isOpen) {
      setCategory(initialCategory || 'case');
      setPartName('');
      setSaveToLibrary(true);
      setOriginalDataUrl(null);
      setWorkingDataUrl(null);
      setWorkingImg(null);
      setAiEdited(false);
      setCustomInstruction('');
      setAiError('');
      setAiNote('');
      setAiLoading(false);
      setRemoveBgEnabled(false);
      setBgColor('#FFFFFF');
      setTolerance(35);
      setFeather(1);
      setEdgeFloodOnly(true);
      setDespill(false);
      setPickingBgColor(false);
      setPunchCircleEnabled(false);
      setCxRatio(0.5);
      setCyRatio(0.5);
      setRadiusRatio(0.32);
      setFeatherPx(2);
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
      setHasOpaqueBackgroundHint(false);
      setPreviewSize({ w: 0, h: 0 });
      setSearchQuery('');
      setPasteNotice('');
      processedCanvasRef.current = null;
    }
  }, [isOpen, initialCategory]);

  // Decode working data URL into an HTMLImageElement
  useEffect(() => {
    if (!workingDataUrl) {
      setWorkingImg(null);
      return;
    }
    let cancelled = false;
    loadImageFromSrc(workingDataUrl)
      .then((img) => {
        if (cancelled) return;
        setWorkingImg(img);
        // Check if corner appears opaque (likely JPG / solid photo)
        try {
          const sampleCanvas = imageToCanvas(img, 200);
          const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
          const pixel = sCtx.getImageData(0, 0, 1, 1).data;
          setHasOpaqueBackgroundHint(pixel[3] > 235);
        } catch {
          setHasOpaqueBackgroundHint(false);
        }
      })
      .catch(() => {
        if (!cancelled) setWorkingImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [workingDataUrl]);

  // Process & render preview reactively (lightly debounced)
  const renderPreview = useCallback(() => {
    const displayCanvas = previewCanvasRef.current;
    if (!displayCanvas || !workingImg) return;

    const { canvas } = processPartImage(workingImg, {
      maxDim: 1000,
      crop: {
        top: cropTop / 100,
        bottom: cropBottom / 100,
        left: cropLeft / 100,
        right: cropRight / 100
      },
      removeBgEnabled,
      targetHex: bgColor,
      tolerance,
      feather,
      edgeFloodOnly,
      despill,
      punchCircleEnabled,
      cxRatio,
      cyRatio,
      radiusRatio,
      featherPx
    });

    processedCanvasRef.current = canvas;

    displayCanvas.width = canvas.width;
    displayCanvas.height = canvas.height;
    setPreviewSize({ w: canvas.width, h: canvas.height });

    const ctx = displayCanvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(canvas, 0, 0);

    // Draw dashed orange circle alignment guide when adjusting dial cutout
    if (punchCircleEnabled) {
      const cx = cxRatio * canvas.width;
      const cy = cyRatio * canvas.height;
      const r = radiusRatio * Math.min(canvas.width, canvas.height);

      ctx.save();
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = Math.max(2, Math.min(canvas.width, canvas.height) * 0.004);
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Center crosshair
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy);
      ctx.lineTo(cx + 10, cy);
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx, cy + 10);
      ctx.stroke();
      ctx.restore();
    }
  }, [
    workingImg,
    cropTop,
    cropBottom,
    cropLeft,
    cropRight,
    removeBgEnabled,
    bgColor,
    tolerance,
    feather,
    edgeFloodOnly,
    despill,
    punchCircleEnabled,
    cxRatio,
    cyRatio,
    radiusRatio,
    featherPx
  ]);

  useEffect(() => {
    if (!isOpen || !workingImg) return;
    const timer = setTimeout(renderPreview, 55);
    return () => clearTimeout(timer);
  }, [isOpen, workingImg, renderPreview]);

  const loadFile = useCallback((file, fallbackName) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setOriginalDataUrl(dataUrl);
      setWorkingDataUrl(dataUrl);
      setAiEdited(false);
      setAiError('');
      setAiNote('');
      setPartName((prev) => {
        if (prev) return prev;
        if (fallbackName) return fallbackName.slice(0, 32);
        return (file.name || '').replace(/\.[^.]+$/, '').slice(0, 32);
      });
      // Reset cleanup sliders for new image
      setRemoveBgEnabled(false);
      setPunchCircleEnabled(false);
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
    };
    reader.readAsDataURL(file);
  }, []);

  // Global Ctrl+V clipboard image paste while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadFile(file, searchQuery.trim());
            setPasteNotice('Image pasted from clipboard — ready for cleanup or Gemini AI Extract!');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, loadFile, searchQuery]);

  const handleWebImageSearch = () => {
    const defaultQueries = {
      case: 'watch case bezel front view',
      band: 'watch leather strap band front view',
      'band-top': 'watch leather strap band front view',
      'band-bottom': 'watch leather strap band front view',
      hands: 'watch hands set front view'
    };
    const trimmed = searchQuery.trim();
    let finalQuery = trimmed || defaultQueries[category] || 'watch front view';
    if (trimmed && !/\bwatch\b/i.test(trimmed)) {
      finalQuery = `${trimmed} watch front view`;
    }
    const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(finalQuery)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    setPasteNotice('Right-click any image → Copy image, then return here and press Ctrl+V (or click Paste).');
  };

  const handleClipboardRead = async () => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      setPasteNotice('Press Ctrl+V (Cmd+V on Mac) anywhere in this window to paste your copied image.');
      return;
    }
    try {
      const clipItems = await navigator.clipboard.read();
      for (const clipItem of clipItems) {
        const imageType = clipItem.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await clipItem.getType(imageType);
          const ext = imageType.split('/')[1] || 'png';
          const file = new File([blob], `pasted_${category}.${ext}`, { type: imageType });
          loadFile(file, searchQuery.trim());
          setPasteNotice('Image pasted from clipboard — ready for cleanup or Gemini AI Extract!');
          return;
        }
      }
      setPasteNotice('No image found in clipboard. Copy an image first (right-click → Copy image), then try again.');
    } catch {
      setPasteNotice('Press Ctrl+V (Cmd+V on Mac) anywhere in this window to paste your copied image.');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      loadFile(file);
    }
  };

  const handleAutoCornerColor = () => {
    if (!workingImg) return;
    const c = sampleCornerColor(workingImg);
    setBgColor(c.hex);
    setRemoveBgEnabled(true);
  };

  const handlePreviewClick = (e) => {
    if (!pickingBgColor || !workingImg) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height);

    // Sample from the un-punched cropped image for clean color picking
    const srcCanvas = imageToCanvas(workingImg, 1000);
    const sx = Math.max(0, Math.min(srcCanvas.width - 1, x));
    const sy = Math.max(0, Math.min(srcCanvas.height - 1, y));
    const sCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const p = sCtx.getImageData(sx, sy, 1, 1).data;
    setBgColor(rgbToHex(p[0], p[1], p[2]));
    setRemoveBgEnabled(true);
    setPickingBgColor(false);
  };

  const handleAiExtract = async () => {
    if (!workingDataUrl) return;
    if (!geminiConfigured) {
      setAiError('Add your Google Gemini API key first to use AI extraction.');
      onOpenAiSettings?.();
      return;
    }

    setAiLoading(true);
    setAiError('');
    setAiNote('');

    try {
      const result = await extractWatchPartWithGemini({
        imageDataUrl: workingDataUrl,
        partType: category,
        chromaHex,
        customInstruction
      });

      setWorkingDataUrl(result.dataUrl);
      setAiEdited(true);
      setAiNote(result.textNote || 'Part extracted! Background auto-keyed below — fine-tune Tolerance if needed.');

      // Reset crop & cutout since AI isolated the part cleanly
      setCropTop(0);
      setCropBottom(0);
      setCropLeft(0);
      setCropRight(0);
      setPunchCircleEnabled(false);

      // Auto-configure chroma key background removal
      setRemoveBgEnabled(true);
      setBgColor(result.chromaHex || chromaHex);
      setTolerance(58);
      setFeather(1);
      setDespill((result.chromaHex || chromaHex).toUpperCase() !== '#FFFFFF');
      const isChromaKey = (result.chromaHex || chromaHex).toUpperCase() !== '#FFFFFF';
      setEdgeFloodOnly(category === 'band' || category === 'band-top' || category === 'band-bottom' ? !isChromaKey : false);
    } catch (err) {
      setAiError(err.message || 'Gemini AI extraction failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRevertToOriginal = () => {
    if (!originalDataUrl) return;
    setWorkingDataUrl(originalDataUrl);
    setAiEdited(false);
    setAiNote('');
    setAiError('');
    setRemoveBgEnabled(false);
    setDespill(false);
  };

  const handleApply = async () => {
    if (!workingImg) return;
    setApplying(true);
    try {
      const { canvas } = processPartImage(workingImg, {
        maxDim: 1400,
        crop: {
          top: cropTop / 100,
          bottom: cropBottom / 100,
          left: cropLeft / 100,
          right: cropRight / 100
        },
        removeBgEnabled,
        targetHex: bgColor,
        tolerance,
        feather,
        edgeFloodOnly,
        despill,
        punchCircleEnabled,
        cxRatio,
        cyRatio,
        radiusRatio,
        featherPx
      });

      const finalDataUrl = resizeImageToDataUrl(canvas, 1400, 'image/png');
      const label = partName.trim() || PART_CATEGORIES.find((c) => c.id === category)?.label || 'Custom Part';

      let savedPart = null;
      if (saveToLibrary) {
        savedPart = await saveWatchPart({
          name: label,
          category,
          dataUrl: finalDataUrl
        });
      }

      onApplyPart?.({
        category,
        name: label,
        dataUrl: finalDataUrl,
        savedPart
      });
      onClose?.();
    } catch (err) {
      setAiError(err.message || 'Could not process image.');
    } finally {
      setApplying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 lg:p-5"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 lg:px-5 py-3 border-b flex items-center justify-between bg-slate-50/90 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center text-white shadow-sm">
              <Scissors size={16} />
            </div>
            <div>
              <h2 className="text-xs lg:text-sm font-black uppercase tracking-wider text-slate-800">
                Upload, Clean &amp; AI Extract Watch Part
              </h2>
              <p className="text-[10px] text-slate-500">
                PNG / WebP / SVG with transparency work best. JPG photos can be cleaned offline or isolated with Gemini AI.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 lg:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Preview Canvas */}
          <div className="lg:col-span-7 flex flex-col gap-2.5">
            {/* Top Meta Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
              <div>
                <label className="text-[8px] font-black uppercase text-slate-500 block mb-0.5">
                  Part Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-2 py-1 text-[11px] font-bold border border-slate-300 rounded-lg bg-white outline-none focus:ring-1 focus:ring-orange-500"
                >
                  {PART_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[8px] font-black uppercase text-slate-500 block mb-0.5">
                  Part Name
                </label>
                <input
                  type="text"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  placeholder="e.g., Steel Dive Case"
                  className="w-full px-2 py-1 text-[11px] font-bold border border-slate-300 rounded-lg bg-white outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>
            </div>

            {/* Web Search & Clipboard Paste Bar */}
            <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 space-y-1.5">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                <div className="relative flex-1 min-w-[160px]">
                  <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleWebImageSearch();
                      }
                    }}
                    placeholder={
                      category === 'hands'
                        ? 'Search Google Images (e.g. gold sword hands)...'
                        : category.startsWith('band')
                        ? 'Search Google Images (e.g. brown leather strap)...'
                        : 'Search Google Images (e.g. gold fluted bezel)...'
                    }
                    className="w-full pl-6 pr-2 py-1 text-[10px] font-medium border border-slate-300 rounded-lg bg-white outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleWebImageSearch}
                  className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg bg-slate-800 hover:bg-slate-700 text-white transition-colors shrink-0"
                  title="Open Google Images search in a new tab"
                >
                  <Search size={11} />
                  <span>Search Web</span>
                  <ExternalLink size={9} className="opacity-75" />
                </button>
                <button
                  type="button"
                  onClick={handleClipboardRead}
                  className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg border border-orange-400 bg-orange-50 hover:bg-orange-100 text-orange-700 transition-colors shrink-0"
                  title="Paste copied image from clipboard (or press Ctrl+V)"
                >
                  <Clipboard size={11} />
                  <span>Paste Image</span>
                </button>
              </div>
              {pasteNotice && (
                <p className="text-[9px] font-medium text-slate-600 bg-white border border-slate-200 rounded-lg px-2 py-1 leading-snug">
                  {pasteNotice}
                </p>
              )}
            </div>

            {/* Checkerboard Preview Area */}
            <div
              className="flex-1 min-h-[280px] lg:min-h-[380px] rounded-xl border border-slate-300 relative flex items-center justify-center overflow-hidden p-3"
              style={workingImg ? CHECKERBOARD_STYLE : undefined}
            >
              {!workingImg ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-full min-h-[260px] bg-slate-900 rounded-lg border-2 border-dashed border-slate-600 hover:border-orange-500 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-colors"
                >
                  <Upload size={38} className="text-slate-400 mb-3" />
                  <p className="text-xs font-black uppercase tracking-wider text-white">
                    Drop watch image, click to browse, or press Ctrl+V to paste
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1.5 max-w-sm">
                    Accepts PNG, WebP, SVG, JPG, or GIF. Right-click any watch photo online → Copy image → press Ctrl+V here to clean or AI-extract it.
                  </p>
                </div>
              ) : (
                <>
                  <canvas
                    ref={previewCanvasRef}
                    onClick={handlePreviewClick}
                    className={`max-w-full max-h-[420px] object-contain rounded shadow-md ${
                      pickingBgColor ? 'cursor-crosshair ring-2 ring-orange-500' : ''
                    }`}
                  />
                  {aiLoading && (
                    <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm flex flex-col items-center justify-center text-white gap-2 z-20">
                      <RefreshCw size={28} className="animate-spin text-orange-400" />
                      <p className="text-xs font-black uppercase tracking-wider">
                        Gemini AI is isolating {category}...
                      </p>
                      <p className="text-[10px] text-slate-300">
                        This usually takes 5–15 seconds
                      </p>
                    </div>
                  )}
                  {pickingBgColor && (
                    <div className="absolute top-2 left-2 bg-orange-600 text-white text-[9px] font-black uppercase px-2.5 py-1 rounded-full shadow">
                      Click any background pixel to sample color
                    </div>
                  )}
                  {previewSize.w > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[9px] font-mono px-2 py-0.5 rounded">
                      {previewSize.w} × {previewSize.h} px
                    </div>
                  )}
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/svg+xml,image/jpeg,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {workingImg && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-bold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                  >
                    <Upload size={12} /> Replace Image
                  </button>
                  <button
                    type="button"
                    onClick={handleClipboardRead}
                    className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-700"
                    title="Paste a replacement image from clipboard (Ctrl+V)"
                  >
                    <Clipboard size={11} /> Paste Image
                  </button>
                </div>
                {hasOpaqueBackgroundHint && !removeBgEnabled && !aiEdited && (
                  <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    Tip: Solid background detected — try Remove Background or Gemini AI Extract
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right: Gemini AI + Cleanup Controls */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Phase 2: Gemini AI Extract Card */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-3 rounded-xl border border-slate-700 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={13} className="text-orange-400" />
                  <span className="text-[10px] font-black uppercase tracking-wider">
                    Gemini AI Extract (BYOK)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  className="flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
                  title="Configure Google Gemini API Key"
                >
                  <Settings size={10} />
                  <span>{geminiConfigured ? 'Key Ready' : 'Set API Key'}</span>
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      geminiConfigured ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[8.5px] font-bold uppercase text-slate-300 shrink-0">
                  Key BG:
                </span>
                <div className="flex gap-1 flex-1">
                  {CHROMA_OPTIONS.map((opt) => (
                    <button
                      key={opt.hex}
                      type="button"
                      onClick={() => setChromaHex(opt.hex)}
                      className={`flex-1 flex items-center justify-center gap-1 py-1 px-1.5 rounded text-[8.5px] font-bold border transition-all ${
                        chromaHex === opt.hex
                          ? 'border-orange-400 bg-white/20 text-white'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
                        style={{ backgroundColor: opt.hex }}
                      />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={customInstruction}
                onChange={(e) => setCustomInstruction(e.target.value)}
                placeholder="Optional note (e.g., keep rose gold bezel only)"
                className="w-full px-2 py-1 text-[10px] rounded-lg bg-white/10 border border-white/15 text-white placeholder-slate-400 outline-none focus:border-orange-400"
              />

              <button
                type="button"
                disabled={!workingDataUrl || aiLoading}
                onClick={handleAiExtract}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-[10px] font-black uppercase tracking-wider shadow transition-colors"
              >
                {aiLoading ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" /> Extracting...
                  </>
                ) : (
                  <>
                    <Sparkles size={12} /> AI Extract {PART_CATEGORIES.find((c) => c.id === category)?.label.split(' ')[0]}
                  </>
                )}
              </button>

              {aiNote && (
                <div className="text-[9px] text-emerald-300 bg-emerald-950/60 border border-emerald-700/60 rounded-lg p-1.5 leading-snug">
                  {aiNote}
                </div>
              )}
              {aiError && (
                <div className="text-[9px] text-red-200 bg-red-950/70 border border-red-700/70 rounded-lg p-1.5 flex items-start gap-1 leading-snug">
                  <AlertCircle size={12} className="shrink-0 mt-0.5 text-red-400" />
                  <span>{aiError}</span>
                </div>
              )}
            </div>

            {/* Offline Cleanup 1: Remove Solid Background */}
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={removeBgEnabled}
                    onChange={(e) => setRemoveBgEnabled(e.target.checked)}
                    className="w-3.5 h-3.5 accent-orange-600"
                  />
                  Remove Solid Background
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!workingImg}
                    onClick={handleAutoCornerColor}
                    className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-slate-600 disabled:opacity-40"
                    title="Auto-detect corner background color"
                  >
                    Auto-Corner
                  </button>
                  <button
                    type="button"
                    disabled={!workingImg}
                    onClick={() => setPickingBgColor((v) => !v)}
                    className={`p-1 rounded border text-slate-600 disabled:opacity-40 ${
                      pickingBgColor
                        ? 'bg-orange-600 border-orange-600 text-white'
                        : 'bg-white border-slate-300 hover:bg-slate-100'
                    }`}
                    title="Pick background color from preview"
                  >
                    <Pipette size={11} />
                  </button>
                </div>
              </div>

              {removeBgEnabled && (
                <div className="space-y-1.5 pt-1 border-t border-slate-200/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9px] font-bold text-slate-500 uppercase">Target Color</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value.toUpperCase())}
                        className="w-6 h-5 rounded border border-slate-300 cursor-pointer"
                      />
                      <span className="text-[9px] font-mono font-bold text-slate-700">{bgColor}</span>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[8.5px] font-bold text-slate-500 uppercase">
                      <span>Tolerance</span>
                      <span>{tolerance}</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="110"
                      value={tolerance}
                      onChange={(e) => setTolerance(parseInt(e.target.value, 10))}
                      className="w-full h-1"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[8.5px] font-bold text-slate-500 uppercase">
                      <span>Edge Softness</span>
                      <span>{feather}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="3"
                      step="0.5"
                      value={feather}
                      onChange={(e) => setFeather(parseFloat(e.target.value))}
                      className="w-full h-1"
                    />
                  </div>

                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                    <label className="flex items-center gap-1 text-[8.5px] font-bold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={edgeFloodOnly}
                        onChange={(e) => setEdgeFloodOnly(e.target.checked)}
                        className="w-3 h-3 accent-orange-600"
                      />
                      Edge Flood-Fill Only
                    </label>
                    <label className="flex items-center gap-1 text-[8.5px] font-bold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={despill}
                        onChange={(e) => setDespill(e.target.checked)}
                        className="w-3 h-3 accent-orange-600"
                      />
                      Remove Color Fringe
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Offline Cleanup 2: Circular Dial Cutout (highlighted for cases) */}
            <div
              className={`p-2.5 rounded-xl border space-y-2 ${
                category === 'case'
                  ? 'bg-orange-50/50 border-orange-200'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <label className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={punchCircleEnabled}
                  onChange={(e) => setPunchCircleEnabled(e.target.checked)}
                  className="w-3.5 h-3.5 accent-orange-600"
                />
                <Circle size={11} className="text-orange-600" />
                Circular Dial Cutout
              </label>

              {punchCircleEnabled && (
                <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 pt-1 border-t border-slate-200/80">
                  <div>
                    <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                      <span>Center X</span>
                      <span>{Math.round(cxRatio * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="90"
                      value={Math.round(cxRatio * 100)}
                      onChange={(e) => setCxRatio(parseInt(e.target.value, 10) / 100)}
                      className="w-full h-1"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                      <span>Center Y</span>
                      <span>{Math.round(cyRatio * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="90"
                      value={Math.round(cyRatio * 100)}
                      onChange={(e) => setCyRatio(parseInt(e.target.value, 10) / 100)}
                      className="w-full h-1"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                      <span>Radius</span>
                      <span>{Math.round(radiusRatio * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="50"
                      value={Math.round(radiusRatio * 100)}
                      onChange={(e) => setRadiusRatio(parseInt(e.target.value, 10) / 100)}
                      className="w-full h-1"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                      <span>Feather</span>
                      <span>{featherPx}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="6"
                      value={featherPx}
                      onChange={(e) => setFeatherPx(parseInt(e.target.value, 10))}
                      className="w-full h-1"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Offline Cleanup 3: Quick Crop */}
            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-700">
                  <Crop size={11} className="text-slate-500" /> Quick Crop
                </span>
                {(cropTop > 0 || cropBottom > 0 || cropLeft > 0 || cropRight > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCropTop(0);
                      setCropBottom(0);
                      setCropLeft(0);
                      setCropRight(0);
                    }}
                    className="text-[8px] font-bold text-orange-600 hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-x-2.5 gap-y-1">
                <div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                    <span>Top</span>
                    <span>{cropTop}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    value={cropTop}
                    onChange={(e) => setCropTop(parseInt(e.target.value, 10))}
                    className="w-full h-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                    <span>Bottom</span>
                    <span>{cropBottom}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    value={cropBottom}
                    onChange={(e) => setCropBottom(parseInt(e.target.value, 10))}
                    className="w-full h-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                    <span>Left</span>
                    <span>{cropLeft}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    value={cropLeft}
                    onChange={(e) => setCropLeft(parseInt(e.target.value, 10))}
                    className="w-full h-1"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[8px] font-bold text-slate-500 uppercase">
                    <span>Right</span>
                    <span>{cropRight}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    value={cropRight}
                    onChange={(e) => setCropRight(parseInt(e.target.value, 10))}
                    className="w-full h-1"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 lg:px-5 py-3 border-t bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={saveToLibrary}
              onChange={(e) => setSaveToLibrary(e.target.checked)}
              className="w-3.5 h-3.5 accent-orange-600"
            />
            Save to My Parts Library (offline in browser)
          </label>

          <div className="flex items-center gap-2">
            {aiEdited && (
              <button
                type="button"
                onClick={handleRevertToOriginal}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
              >
                <RotateCcw size={13} /> Revert to Original
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!workingImg || applying || aiLoading}
              onClick={handleApply}
              className="flex items-center gap-1 px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-xs font-bold shadow-md transition-colors"
            >
              <Check size={14} /> {applying ? 'Saving...' : 'Apply to Watch'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
