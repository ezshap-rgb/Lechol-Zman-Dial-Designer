import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Upload,
  Clipboard,
  Search,
  Download,
  Copy,
  Clock,
  Watch,
  Trash2,
  X,
  RefreshCw,
  Check,
  AlertCircle,
  Settings,
  Package,
  Wand2,
  Crosshair,
  Plus,
  ExternalLink
} from 'lucide-react';
import { drawDialToContext } from '../utils/dialRenderer.js';
import {
  BUILTIN_HAND_STYLES,
  HAND_FINISHES,
  drawHorologyHands,
  drawCrystalSheen
} from '../utils/handStyles.js';
import {
  VIEWPOINT_OPTIONS,
  BACKDROP_OPTIONS,
  buildWatchCompositePrompt,
  generateContactSheetPng,
  composeWatchWithGeminiApi,
  cloneHandsWithGeminiVision
} from '../utils/watchComposer.js';

const STAGE_SIZE = 1024;

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

const readClipboardImageDataUrl = async () => {
  if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
    return { ok: false, message: 'Press Ctrl+V (Cmd+V on Mac) to paste your copied image.' };
  }
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const imageType = item.types.find((t) => t.startsWith('image/'));
      if (imageType) {
        const blob = await item.getType(imageType);
        const dataUrl = await fileToDataUrl(blob);
        return { ok: true, dataUrl };
      }
    }
    return { ok: false, message: 'No image found in clipboard. Right-click an image → Copy image first.' };
  } catch {
    return { ok: false, message: 'Press Ctrl+V (Cmd+V on Mac) to paste your copied image.' };
  }
};

const copyTextSafe = async (text) => {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};

const copyDataUrlImageSafe = async (dataUrl) => {
  if (
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof window.ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const pngBlob = blob.type === 'image/png' ? blob : blob;
    await navigator.clipboard.write([new window.ClipboardItem({ [pngBlob.type]: pngBlob })]);
    return true;
  } catch {
    return false;
  }
};

const triggerDownload = (dataUrl, filename) => {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// Reusable compact reference slot card
const ReferenceSlotCard = ({
  title,
  badge,
  dataUrl,
  searchQuery,
  onUpload,
  onPaste,
  onClear,
  onExtraAction,
  extraActionLabel,
  extraActionDisabled,
  extraActionLoading,
  hint,
  activePasteTarget,
  onSetPasteTarget
}) => {
  const inputRef = useRef(null);

  const openGoogleSearch = () => {
    const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(searchQuery)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    onSetPasteTarget?.();
  };

  return (
    <div
      onClick={() => onSetPasteTarget?.()}
      className={`rounded-xl border p-2 transition-all bg-slate-50/70 space-y-1.5 ${
        activePasteTarget ? 'border-orange-400 ring-1 ring-orange-200 bg-orange-50/20' : 'border-slate-200'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-700 truncate">
            {title}
          </span>
          {badge && (
            <span className="text-[7px] font-bold uppercase px-1.5 py-px rounded-full bg-slate-200 text-slate-600 shrink-0">
              {badge}
            </span>
          )}
        </div>
        {dataUrl && onClear && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="text-slate-400 hover:text-red-500 p-0.5 rounded"
            title="Clear image"
          >
            <X size={11} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="w-12 h-12 rounded-lg border border-slate-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
          {dataUrl ? (
            <img src={dataUrl} alt={title} className="w-full h-full object-contain" />
          ) : (
            <Upload size={14} className="text-slate-300" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-300 hover:bg-slate-100 text-[8px] font-bold text-slate-700"
            >
              <Upload size={9} /> Upload
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPaste?.();
              }}
              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-orange-50 border border-orange-300 hover:bg-orange-100 text-[8px] font-bold text-orange-700"
              title="Paste image from clipboard (Ctrl+V)"
            >
              <Clipboard size={9} /> Paste
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openGoogleSearch();
              }}
              className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[8px] font-bold text-white"
              title="Search Google Images in a new tab"
            >
              <Search size={9} /> <ExternalLink size={8} />
            </button>
          </div>
          {hint && <p className="text-[7.5px] text-slate-400 leading-tight truncate">{hint}</p>}
          {dataUrl && onExtraAction && (
            <button
              type="button"
              disabled={extraActionDisabled || extraActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                onExtraAction();
              }}
              className="flex items-center gap-1 text-[7.5px] font-black uppercase text-orange-600 hover:text-orange-700 disabled:opacity-40"
            >
              {extraActionLoading ? (
                <RefreshCw size={9} className="animate-spin" />
              ) : (
                <Wand2 size={9} />
              )}
              <span>{extraActionLabel}</span>
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            const url = await fileToDataUrl(file);
            onUpload?.(url, file.name);
          }
          e.target.value = '';
        }}
      />
    </div>
  );
};

export const WatchBuilder = ({
  layers,
  dialSettings,
  customMarkerImg,
  loadedAssetImages,
  customHandSets = [],
  onSaveCustomHandSet,
  onDeleteCustomHandSet,
  renderGallery = [],
  onAddRender,
  onDeleteRender,
  onOpenAiSettings,
  geminiConfigured = false,
  onCaptureQuickPreview
}) => {
  // Composer mode & scene state
  const [builderMode, setBuilderMode] = useState('full'); // 'full' | 'band-swap'
  const [viewpoint, setViewpoint] = useState('front'); // 'front' | 'angle' | 'wrist'
  const [backdrop, setBackdrop] = useState('white'); // 'white' | 'dark' | 'wood'
  const [imageSize, setImageSize] = useState('1K'); // STRICT DEFAULT: '1K' (low API usage)
  const [renderWithoutHands, setRenderWithoutHands] = useState(true);
  const [customNotes, setCustomNotes] = useState('');

  // Reference slot images
  const [useLiveDial, setUseLiveDial] = useState(true);
  const [liveDialDataUrl, setLiveDialDataUrl] = useState('');
  const [customDialUrl, setCustomDialUrl] = useState(null);
  const [caseUrl, setCaseUrl] = useState(null);
  const [bandUrl, setBandUrl] = useState(null);
  const [handsRefUrl, setHandsRefUrl] = useState(null);

  // Band Try-On slots
  const [myWatchUrl, setMyWatchUrl] = useState(null);
  const [candidateBandUrl, setCandidateBandUrl] = useState(null);

  // Active paste target ('stage' | 'dial' | 'case' | 'band' | 'hands' | 'myWatch' | 'newBand')
  const [pasteTarget, setPasteTarget] = useState('stage');

  // Stage Watch image & Live Hands overlay
  const [stageDataUrl, setStageDataUrl] = useState(null);
  const [stageImg, setStageImg] = useState(null);
  const [stageLabel, setStageLabel] = useState('');
  const [activeRenderId, setActiveRenderId] = useState(null);

  const [showLiveHands, setShowLiveHands] = useState(true);
  const [handStyleId, setHandStyleId] = useState('dauphine');
  const [handFinishId, setHandFinishId] = useState('silver');
  const [secondHandColor, setSecondHandColor] = useState('#D32F2F');
  const [timeMinutes, setTimeMinutes] = useState(610); // 10:10
  const [liveClock, setLiveClock] = useState(false);
  const [liveTick, setLiveTick] = useState(0);
  const [pinionX, setPinionX] = useState(512);
  const [pinionY, setPinionY] = useState(512);
  const [handRadius, setHandRadius] = useState(235);
  const [showCrystalSheen, setShowCrystalSheen] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');

  // Async action states
  const [rendering, setRendering] = useState(false);
  const [cloningHands, setCloningHands] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Chrome Side-Window Build Kit state
  const [kitOpen, setKitOpen] = useState(false);
  const [kitSheetUrl, setKitSheetUrl] = useState(null);
  const [kitPrompt, setKitPrompt] = useState('');
  const [kitFeedback, setKitFeedback] = useState('');

  // Quick Clone Hands mini-modal
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [clonePhotoUrl, setClonePhotoUrl] = useState(null);
  const [cloneHandName, setCloneHandName] = useState('');
  const [cloneError, setCloneError] = useState('');

  const stageCanvasRef = useRef(null);
  const resultUploadRef = useRef(null);
  const cloneUploadRef = useRef(null);
  const isDraggingPinionRef = useRef(false);

  // Render live Dial Designer artwork into a crisp 1000×1000 PNG data URL
  useEffect(() => {
    const off = document.createElement('canvas');
    off.width = 1000;
    off.height = 1000;
    const ctx = off.getContext('2d');
    if (!dialSettings.transparentBg) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 1000, 1000);
    }
    drawDialToContext(ctx, 500, 500, 440, 2, {
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages
    });
    setLiveDialDataUrl(off.toDataURL('image/png'));
  }, [layers, dialSettings, customMarkerImg, loadedAssetImages]);

  // Decode stage image whenever stageDataUrl changes
  useEffect(() => {
    if (!stageDataUrl) {
      setStageImg(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setStageImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setStageImg(null);
    };
    img.src = stageDataUrl;
    return () => {
      cancelled = true;
    };
  }, [stageDataUrl]);

  // Live clock ticking interval
  useEffect(() => {
    if (!showLiveHands || !liveClock) return;
    const timer = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [showLiveHands, liveClock]);

  // Draw the Watch Stage Canvas (AI/pasted watch image + Live Hands + Crystal Sheen)
  const renderStageToCanvas = useCallback(
    (canvas, size = STAGE_SIZE) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const scale = size / STAGE_SIZE;
      ctx.save();
      ctx.clearRect(0, 0, size, size);
      ctx.scale(scale, scale);

      if (stageImg) {
        const iw = stageImg.naturalWidth || stageImg.width || STAGE_SIZE;
        const ih = stageImg.naturalHeight || stageImg.height || STAGE_SIZE;
        const fit = Math.min(STAGE_SIZE / iw, STAGE_SIZE / ih);
        const dw = iw * fit;
        const dh = ih * fit;
        ctx.drawImage(stageImg, (STAGE_SIZE - dw) / 2, (STAGE_SIZE - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);
      }

      if (stageImg && showLiveHands) {
        const customHandRecord = customHandSets.find((h) => h.id === handStyleId);
        drawHorologyHands(ctx, {
          cx: pinionX,
          cy: pinionY,
          radius: handRadius,
          styleId: customHandRecord ? 'dauphine' : handStyleId,
          customHandDef: customHandRecord?.meta || null,
          finishId: handFinishId,
          secondHandColor,
          timeMinutes,
          liveClock,
          shadow: true
        });
      }

      if (stageImg && showCrystalSheen) {
        drawCrystalSheen(ctx, pinionX, pinionY, handRadius * 1.05);
      }

      ctx.restore();
    },
    [
      stageImg,
      showLiveHands,
      customHandSets,
      handStyleId,
      handFinishId,
      secondHandColor,
      timeMinutes,
      liveClock,
      pinionX,
      pinionY,
      handRadius,
      showCrystalSheen
    ]
  );

  useEffect(() => {
    if (!stageCanvasRef.current) return;
    renderStageToCanvas(stageCanvasRef.current, STAGE_SIZE);
  }, [renderStageToCanvas, liveTick]);

  // Apply an image data URL to whichever slot is targeted
  const applyImageToSlot = useCallback(
    async (target, dataUrl, label = '') => {
      if (target === 'dial') {
        setUseLiveDial(false);
        setCustomDialUrl(dataUrl);
        setStatusMessage('Custom dial reference loaded.');
      } else if (target === 'case') {
        setCaseUrl(dataUrl);
        setStatusMessage('Case reference loaded.');
      } else if (target === 'band') {
        setBandUrl(dataUrl);
        setStatusMessage('Band reference loaded.');
      } else if (target === 'hands') {
        setHandsRefUrl(dataUrl);
        setStatusMessage('Hands reference loaded.');
      } else if (target === 'myWatch') {
        setMyWatchUrl(dataUrl);
        setStatusMessage('My Watch photo loaded.');
      } else if (target === 'newBand') {
        setCandidateBandUrl(dataUrl);
        setStatusMessage('Candidate band photo loaded.');
      } else if (target === 'cloneHands') {
        setClonePhotoUrl(dataUrl);
      } else {
        // Default: load onto main Watch Stage and save into Comparison Strip
        setStageDataUrl(dataUrl);
        const renderLabel =
          label ||
          (builderMode === 'band-swap'
            ? 'Band Try-On'
            : `${dialSettings.diameterMm || 42}mm Watch`);
        setStageLabel(renderLabel);
        setStatusMessage('Watch image loaded on stage! Drag the center pinion to align Live Hands.');
        if (onAddRender) {
          const saved = await onAddRender({ name: renderLabel, dataUrl });
          if (saved?.id) setActiveRenderId(saved.id);
        }
      }
    },
    [builderMode, dialSettings.diameterMm, onAddRender]
  );

  // Global Ctrl+V listener while Watch Builder is mounted
  useEffect(() => {
    const handlePaste = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            const dataUrl = await fileToDataUrl(file);
            const target = cloneModalOpen ? 'cloneHands' : pasteTarget;
            await applyImageToSlot(target, dataUrl, cloneModalOpen ? '' : 'Pasted Watch');
            return;
          }
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [applyImageToSlot, pasteTarget, cloneModalOpen]);

  const handleSlotPaste = async (target) => {
    setPasteTarget(target);
    const res = await readClipboardImageDataUrl();
    if (res.ok) {
      await applyImageToSlot(target, res.dataUrl);
    } else {
      setStatusMessage(res.message);
    }
  };

  // Drag directly on Watch Stage to position the Live Hands center pinion
  const getStageCoords = (e) => {
    const rect = stageCanvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_SIZE,
      y: ((clientY - rect.top) / rect.height) * STAGE_SIZE
    };
  };

  const handleStagePointerDown = (e) => {
    if (!stageImg || !showLiveHands) return;
    isDraggingPinionRef.current = true;
    const c = getStageCoords(e);
    setPinionX(Math.round(Math.max(0, Math.min(STAGE_SIZE, c.x))));
    setPinionY(Math.round(Math.max(0, Math.min(STAGE_SIZE, c.y))));
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleStagePointerMove = (e) => {
    if (!isDraggingPinionRef.current) return;
    const c = getStageCoords(e);
    setPinionX(Math.round(Math.max(0, Math.min(STAGE_SIZE, c.x))));
    setPinionY(Math.round(Math.max(0, Math.min(STAGE_SIZE, c.y))));
  };

  const handleStagePointerUp = () => {
    isDraggingPinionRef.current = false;
  };

  // Assemble current reference slots
  const getActiveSlots = () => ({
    dial: useLiveDial ? liveDialDataUrl : customDialUrl,
    caseImg: caseUrl,
    band: bandUrl,
    hands: handsRefUrl,
    myWatch: myWatchUrl,
    newBand: candidateBandUrl
  });

  // Path 1: Render with Gemini API (default 1K)
  const handleRenderWithApi = async () => {
    setErrorMessage('');
    setStatusMessage('');

    if (!geminiConfigured) {
      setErrorMessage('Add your Google Gemini API key first (or use Build Kit for free).');
      onOpenAiSettings?.();
      return;
    }

    const slots = getActiveSlots();
    if (builderMode === 'band-swap') {
      if (!slots.myWatch || !slots.newBand) {
        setErrorMessage('Please provide both a "My Watch" photo and a "Candidate Band" photo.');
        return;
      }
    } else if (!slots.dial) {
      setErrorMessage('Please provide a dial image (or toggle "Use Live Dial Designer").');
      return;
    }

    setRendering(true);
    try {
      const result = await composeWatchWithGeminiApi({
        mode: builderMode,
        slots,
        diameterMm: dialSettings.diameterMm || 42,
        viewpoint,
        backdrop,
        renderWithoutHands: builderMode === 'full' ? renderWithoutHands : false,
        imageSize,
        customNotes
      });

      setStageDataUrl(result.dataUrl);
      const label =
        builderMode === 'band-swap'
          ? 'Band Try-On'
          : `${dialSettings.diameterMm || 42}mm ${viewpoint === 'front' ? 'Front' : viewpoint === 'angle' ? '3/4' : 'Wrist'}`;
      setStageLabel(label);

      if (builderMode === 'full' && renderWithoutHands && viewpoint === 'front') {
        setShowLiveHands(true);
        setPinionX(512);
        setPinionY(512);
      } else if (builderMode === 'band-swap') {
        setShowLiveHands(false);
      }

      if (onAddRender) {
        const saved = await onAddRender({ name: label, dataUrl: result.dataUrl });
        if (saved?.id) setActiveRenderId(saved.id);
      }

      setStatusMessage(
        `Rendered at ${result.imageSize} with ${result.model}. Saved to Comparison Strip.`
      );
    } catch (err) {
      setErrorMessage(err.message || 'Watch render failed.');
    } finally {
      setRendering(false);
    }
  };

  // Path 2: Build Kit for Chrome Side-Window Gemini ($0 API cost)
  const handleBuildKit = async () => {
    setErrorMessage('');
    setKitFeedback('');
    const slots = getActiveSlots();

    if (builderMode === 'band-swap' && (!slots.myWatch || !slots.newBand)) {
      setErrorMessage('Add both a "My Watch" photo and a "Candidate Band" photo to build a kit.');
      return;
    }

    try {
      const sheet = await generateContactSheetPng({ mode: builderMode, slots });
      const prompt = buildWatchCompositePrompt({
        mode: builderMode,
        diameterMm: dialSettings.diameterMm || 42,
        viewpoint,
        backdrop,
        renderWithoutHands: builderMode === 'full' ? renderWithoutHands : false,
        hasDial: Boolean(slots.dial),
        hasCase: Boolean(slots.caseImg),
        hasBand: Boolean(slots.band),
        hasHands: Boolean(slots.hands),
        customNotes,
        isContactSheet: true
      });
      setKitSheetUrl(sheet.dataUrl);
      setKitPrompt(prompt);
      setKitOpen(true);
      setPasteTarget('stage');
    } catch (err) {
      setErrorMessage(err.message || 'Could not generate Build Kit.');
    }
  };

  // AI Vector Hand Cloner (uses Gemini Vision Flash — <$0.001)
  const handleCloneHands = async (sourceDataUrl, requestedName) => {
    if (!sourceDataUrl) return;
    if (!geminiConfigured) {
      setCloneError('Add your Google Gemini API key first.');
      onOpenAiSettings?.();
      return;
    }
    setCloningHands(true);
    setCloneError('');
    setErrorMessage('');
    try {
      const handDef = await cloneHandsWithGeminiVision({
        imageDataUrl: sourceDataUrl,
        handName: requestedName || 'Cloned Hands'
      });
      const saved = await onSaveCustomHandSet?.(handDef, sourceDataUrl);
      if (saved?.id) {
        setHandStyleId(saved.id);
      }
      if (handDef.defaultFinish) setHandFinishId(handDef.defaultFinish);
      if (handDef.secondColor) setSecondHandColor(handDef.secondColor);
      setShowLiveHands(true);
      setCloneModalOpen(false);
      setClonePhotoUrl(null);
      setCloneHandName('');
      setStatusMessage(`Cloned "${handDef.name}" as Live Hands and saved to your library!`);
    } catch (err) {
      const msg = err.message || 'Could not clone hands from this image.';
      setCloneError(msg);
      setErrorMessage(msg);
    } finally {
      setCloningHands(false);
    }
  };

  // Export final watch stage image (AI render + Live Hands + optional Crystal Sheen)
  const handleDownloadFinalWatch = () => {
    if (!stageImg) return;
    const off = document.createElement('canvas');
    off.width = STAGE_SIZE;
    off.height = STAGE_SIZE;
    const ctx = off.getContext('2d');
    if (exportFormat === 'jpg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, STAGE_SIZE, STAGE_SIZE);
    }
    renderStageToCanvas(off, STAGE_SIZE);
    const mime = exportFormat === 'jpg' ? 'image/jpeg' : 'image/png';
    const dataUrl = exportFormat === 'jpg' ? off.toDataURL(mime, 0.95) : off.toDataURL(mime);
    const safeName = (stageLabel || 'watch_build').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    triggerDownload(dataUrl, `${safeName}.${exportFormat}`);
  };

  const activeCustomHand = customHandSets.find((h) => h.id === handStyleId);

  return (
    <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
      {/* Left Sidebar: Reference Slots + Scene + Dual Execution Actions */}
      <aside className="w-full lg:w-[340px] bg-white border-b lg:border-b-0 lg:border-r overflow-y-auto p-3 flex flex-col gap-2.5 scrollbar-thin shrink-0 shadow-xl z-10 max-h-[48vh] lg:max-h-full">
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setBuilderMode('full')}
            className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
              builderMode === 'full'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Full Watch Builder
          </button>
          <button
            type="button"
            onClick={() => setBuilderMode('band-swap')}
            className={`py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
              builderMode === 'band-swap'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Quick Band Try-On
          </button>
        </div>

        {/* Reference Slots */}
        {builderMode === 'full' ? (
          <div className="space-y-2">
            {/* Dial Slot */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider">
                  1. Dial Artwork
                </span>
                <label className="flex items-center gap-1 text-[8px] font-bold text-orange-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useLiveDial}
                    onChange={(e) => setUseLiveDial(e.target.checked)}
                    className="w-3 h-3 accent-orange-600"
                  />
                  Use Live Dial Designer
                </label>
              </div>
              {useLiveDial ? (
                <div className="flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50/40 p-2">
                  <div className="w-12 h-12 rounded-full border border-slate-300 bg-white overflow-hidden shrink-0">
                    {liveDialDataUrl && (
                      <img src={liveDialDataUrl} alt="Live Dial" className="w-full h-full object-contain" />
                    )}
                  </div>
                  <div className="text-[9px] text-slate-700 leading-tight">
                    <div className="font-black uppercase text-orange-700">Synced Live Dial</div>
                    <div className="text-slate-500 font-medium">
                      {dialSettings.diameterMm || 42} mm • Auto-updates from Dial Designer
                    </div>
                  </div>
                </div>
              ) : (
                <ReferenceSlotCard
                  title="Custom Dial Photo"
                  dataUrl={customDialUrl}
                  searchQuery="watch dial face front view"
                  activePasteTarget={pasteTarget === 'dial'}
                  onSetPasteTarget={() => setPasteTarget('dial')}
                  onUpload={(url) => applyImageToSlot('dial', url)}
                  onPaste={() => handleSlotPaste('dial')}
                  onClear={() => setCustomDialUrl(null)}
                />
              )}
            </div>

            <ReferenceSlotCard
              title="2. Case / Bezel"
              badge="Raw Photo OK"
              dataUrl={caseUrl}
              searchQuery="watch case bezel front view"
              hint="No cropping needed — AI blends lighting & reflections"
              activePasteTarget={pasteTarget === 'case'}
              onSetPasteTarget={() => setPasteTarget('case')}
              onUpload={(url) => applyImageToSlot('case', url)}
              onPaste={() => handleSlotPaste('case')}
              onClear={() => setCaseUrl(null)}
            />

            <ReferenceSlotCard
              title="3. Band / Strap"
              badge="Raw Photo OK"
              dataUrl={bandUrl}
              searchQuery="watch leather strap bracelet front view"
              activePasteTarget={pasteTarget === 'band'}
              onSetPasteTarget={() => setPasteTarget('band')}
              onUpload={(url) => applyImageToSlot('band', url)}
              onPaste={() => handleSlotPaste('band')}
              onClear={() => setBandUrl(null)}
            />

            {/* Hands Option */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider">
                  4. Watch Hands
                </span>
                <label className="flex items-center gap-1 text-[8px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={renderWithoutHands}
                    onChange={(e) => setRenderWithoutHands(e.target.checked)}
                    className="w-3 h-3 accent-orange-600"
                  />
                  Leave clear for Live Hands
                </label>
              </div>
              <ReferenceSlotCard
                title="Hands Reference (Optional)"
                badge={renderWithoutHands ? 'For Cloning' : 'In AI Render'}
                dataUrl={handsRefUrl}
                searchQuery="watch hands set dauphine sword"
                hint="Clone into sharp Live Hands (<0.1¢) or bake into render"
                activePasteTarget={pasteTarget === 'hands'}
                onSetPasteTarget={() => setPasteTarget('hands')}
                onUpload={(url) => applyImageToSlot('hands', url)}
                onPaste={() => handleSlotPaste('hands')}
                onClear={() => setHandsRefUrl(null)}
                onExtraAction={() => handleCloneHands(handsRefUrl, 'Cloned Hands')}
                extraActionLabel="Clone as Live Hands (<0.1¢)"
                extraActionLoading={cloningHands}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Band Try-On: My Watch */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider">
                  1. My Watch (Head stays exact)
                </span>
              </div>
              <div className="flex gap-1">
                {stageDataUrl && (
                  <button
                    type="button"
                    onClick={() => setMyWatchUrl(stageDataUrl)}
                    className="flex-1 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[8px] font-bold text-slate-700"
                  >
                    Use Stage Watch
                  </button>
                )}
                {onCaptureQuickPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      const captured = onCaptureQuickPreview();
                      if (captured) {
                        setMyWatchUrl(captured);
                        setStatusMessage('Loaded Dial Designer quick preview into My Watch.');
                      }
                    }}
                    className="flex-1 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-200 text-[8px] font-bold text-orange-700"
                  >
                    Use Dial Preview
                  </button>
                )}
              </div>
              <ReferenceSlotCard
                title="My Watch Photo"
                dataUrl={myWatchUrl}
                searchQuery="wristwatch front view"
                hint="Paste a photo of a watch you own or use above"
                activePasteTarget={pasteTarget === 'myWatch'}
                onSetPasteTarget={() => setPasteTarget('myWatch')}
                onUpload={(url) => applyImageToSlot('myWatch', url)}
                onPaste={() => handleSlotPaste('myWatch')}
                onClear={() => setMyWatchUrl(null)}
              />
            </div>

            <ReferenceSlotCard
              title="2. Candidate Band / Strap"
              badge="Store Photo OK"
              dataUrl={candidateBandUrl}
              searchQuery="watch strap band replacement"
              hint="Paste straight from a store listing before buying"
              activePasteTarget={pasteTarget === 'newBand'}
              onSetPasteTarget={() => setPasteTarget('newBand')}
              onUpload={(url) => applyImageToSlot('newBand', url)}
              onPaste={() => handleSlotPaste('newBand')}
              onClear={() => setCandidateBandUrl(null)}
            />
          </div>
        )}

        {/* Scene & Low-Usage API Controls */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
          <div>
            <span className="text-[8px] font-black uppercase text-slate-400 block mb-1">
              Viewpoint
            </span>
            <div className="grid grid-cols-3 gap-1">
              {VIEWPOINT_OPTIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewpoint(v.id)}
                  title={v.hint}
                  className={`py-1 px-1 rounded text-[8px] font-black uppercase border transition-all ${
                    viewpoint === v.id
                      ? 'bg-orange-600 border-orange-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-orange-300'
                  }`}
                >
                  {v.id === 'front' ? 'Front' : v.id === 'angle' ? '3/4 Angle' : 'On-Wrist'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[8px] font-black uppercase text-slate-400 block mb-1">
              Studio Backdrop
            </span>
            <div className="grid grid-cols-3 gap-1">
              {BACKDROP_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBackdrop(b.id)}
                  className={`py-1 px-1 rounded text-[8px] font-black uppercase border transition-all ${
                    backdrop === b.id
                      ? 'bg-slate-800 border-slate-800 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-400'
                  }`}
                >
                  {b.id === 'white' ? 'White' : b.id === 'dark' ? 'Dark' : 'Wood'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[8px] font-black uppercase text-slate-400">
                API Resolution
              </span>
              <span className="text-[7.5px] font-bold text-emerald-700">
                1K default (lowest cost)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setImageSize('1K')}
                className={`py-1 rounded text-[8.5px] font-black uppercase border transition-all ${
                  imageSize === '1K'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                1K (~3.5¢)
              </button>
              <button
                type="button"
                onClick={() => setImageSize('2K')}
                className={`py-1 rounded text-[8.5px] font-black uppercase border transition-all ${
                  imageSize === '2K'
                    ? 'bg-orange-600 border-orange-600 text-white shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                2K HD (~5¢)
              </button>
            </div>
          </div>

          <input
            type="text"
            value={customNotes}
            onChange={(e) => setCustomNotes(e.target.value)}
            placeholder="Optional notes (e.g., brushed lugs, domed crystal)"
            className="w-full px-2 py-1 text-[9.5px] border border-slate-300 rounded-lg bg-white outline-none focus:ring-1 focus:ring-orange-500"
          />
        </div>

        {/* Dual Action Buttons */}
        <div className="space-y-1.5">
          <button
            type="button"
            disabled={rendering}
            onClick={handleRenderWithApi}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-700 hover:to-amber-600 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-wider shadow-md transition-all"
          >
            {rendering ? (
              <>
                <RefreshCw size={13} className="animate-spin" /> Rendering ({imageSize})...
              </>
            ) : (
              <>
                <Sparkles size={13} /> Render with Gemini API ({imageSize})
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleBuildKit}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[9.5px] font-black uppercase tracking-wider shadow-sm transition-colors"
          >
            <Package size={13} className="text-orange-400" /> Build Kit (Gemini Side Window • $0)
          </button>

          <button
            type="button"
            onClick={onOpenAiSettings}
            className="w-full flex items-center justify-center gap-1 text-[8px] font-bold text-slate-500 hover:text-orange-600 py-0.5"
          >
            <Settings size={10} />
            <span>{geminiConfigured ? 'Gemini API Key Connected' : 'Configure Gemini API Key'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                geminiConfigured ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </button>
        </div>

        {statusMessage && (
          <div className="text-[9px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2 leading-snug">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="text-[9px] text-red-700 bg-red-50 border border-red-200 rounded-lg p-2 flex items-start gap-1.5 leading-snug">
            <AlertCircle size={12} className="shrink-0 mt-0.5 text-red-500" />
            <span>{errorMessage}</span>
          </div>
        )}
      </aside>

      {/* Center Stage: Rendered Watch + Live Hands Controls + Comparison Strip */}
      <div className="flex-1 flex flex-col overflow-hidden wood-grain">
        {/* Top Live Hands & Download Bar */}
        <div className="bg-slate-900/90 backdrop-blur-md border-b border-white/10 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-white shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 text-[9px] font-black uppercase cursor-pointer text-orange-400">
              <input
                type="checkbox"
                checked={showLiveHands}
                onChange={(e) => setShowLiveHands(e.target.checked)}
                className="w-3.5 h-3.5 accent-orange-500"
              />
              <Clock size={11} /> Live Hands
            </label>

            {showLiveHands && (
              <>
                <select
                  value={handStyleId}
                  onChange={(e) => setHandStyleId(e.target.value)}
                  className="bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-[9px] font-bold text-white outline-none"
                  title="Hand Style"
                >
                  <optgroup label="Built-in Classics">
                    {BUILTIN_HAND_STYLES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                  {customHandSets.length > 0 && (
                    <optgroup label="My Cloned Hands">
                      {customHandSets.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>

                {activeCustomHand && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteCustomHandSet?.(activeCustomHand.id);
                      setHandStyleId('dauphine');
                    }}
                    className="p-0.5 rounded bg-red-900/60 hover:bg-red-700 text-red-200"
                    title="Delete selected cloned hand set"
                  >
                    <Trash2 size={11} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setCloneError('');
                    setCloneModalOpen(true);
                  }}
                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[8.5px] font-bold text-orange-300 border border-white/15"
                  title="Clone live vector hands from any photo with Gemini Vision"
                >
                  <Plus size={10} /> Clone
                </button>

                <select
                  value={handFinishId}
                  onChange={(e) => setHandFinishId(e.target.value)}
                  className="bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-[9px] font-bold text-white outline-none"
                  title="Metal Finish"
                >
                  {HAND_FINISHES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>

                <select
                  value={secondHandColor}
                  onChange={(e) => setSecondHandColor(e.target.value)}
                  className="bg-slate-800 border border-slate-600 rounded px-1.5 py-0.5 text-[9px] font-bold text-white outline-none"
                  title="Second Hand Color"
                >
                  <option value="#D32F2F">Red Sec</option>
                  <option value="#1D4ED8">Blue Sec</option>
                  <option value="#D4AF37">Gold Sec</option>
                  <option value="#FFFFFF">White Sec</option>
                  <option value="#000000">Black Sec</option>
                  <option value="none">No Sec</option>
                </select>

                <label className="flex items-center gap-1 text-[8.5px] font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveClock}
                    onChange={(e) => setLiveClock(e.target.checked)}
                    className="w-3 h-3 accent-orange-500"
                  />
                  Ticking
                </label>

                {!liveClock && (
                  <div className="flex items-center gap-1">
                    <span className="text-[8px] font-mono text-slate-300 w-8 text-right">
                      {Math.floor((timeMinutes / 60) % 12 || 12)}:
                      {String(Math.floor(timeMinutes % 60)).padStart(2, '0')}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="720"
                      value={timeMinutes}
                      onChange={(e) => setTimeMinutes(parseInt(e.target.value, 10))}
                      className="w-16 h-1"
                    />
                  </div>
                )}

                <div className="flex items-center gap-1" title="Hand length radius">
                  <Crosshair size={10} className="text-slate-400" />
                  <input
                    type="range"
                    min="80"
                    max="420"
                    value={handRadius}
                    onChange={(e) => setHandRadius(parseInt(e.target.value, 10))}
                    className="w-16 h-1"
                  />
                </div>

                <label className="flex items-center gap-1 text-[8.5px] font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCrystalSheen}
                    onChange={(e) => setShowCrystalSheen(e.target.checked)}
                    className="w-3 h-3 accent-orange-500"
                  />
                  Sheen
                </label>
              </>
            )}
          </div>

          {/* Stage Download + Paste Result */}
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => handleSlotPaste('stage')}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-[8.5px] font-bold border border-white/15"
              title="Paste Gemini rendered watch from clipboard (Ctrl+V)"
            >
              <Clipboard size={11} /> Paste Result
            </button>
            <button
              type="button"
              onClick={() => resultUploadRef.current?.click()}
              className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white text-[8.5px] font-bold border border-white/15"
              title="Upload a watch render image onto stage"
            >
              <Upload size={11} />
            </button>
            <input
              ref={resultUploadRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const url = await fileToDataUrl(file);
                  await applyImageToSlot('stage', url, file.name.replace(/\.[^.]+$/, '').slice(0, 20));
                }
                e.target.value = '';
              }}
            />

            {stageImg && (
              <>
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                  className="bg-slate-800 border border-slate-600 rounded px-1 py-0.5 text-[8.5px] font-bold text-white"
                >
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                </select>
                <button
                  type="button"
                  onClick={handleDownloadFinalWatch}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white text-[9px] font-black uppercase shadow"
                  title="Download final watch image with Live Hands"
                >
                  <Download size={11} /> Download
                </button>
              </>
            )}
          </div>
        </div>

        {/* Interactive Canvas Stage */}
        <div className="flex-1 relative flex items-center justify-center p-3 overflow-hidden min-h-[260px]">
          {stageImg ? (
            <div className="relative bg-white/10 p-2 rounded-[26px] watch-preview-shadow border-2 border-white/20 flex items-center justify-center max-h-full max-w-full">
              <canvas
                ref={stageCanvasRef}
                width={STAGE_SIZE}
                height={STAGE_SIZE}
                onPointerDown={handleStagePointerDown}
                onPointerMove={handleStagePointerMove}
                onPointerUp={handleStagePointerUp}
                onPointerLeave={handleStagePointerUp}
                className={`rounded-[18px] shadow-2xl touch-none max-h-[calc(100vh-235px)] w-auto max-w-full ${
                  showLiveHands ? 'cursor-crosshair' : 'cursor-default'
                }`}
              />
              {showLiveHands && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/65 backdrop-blur-md text-white/90 text-[8.5px] font-bold px-2.5 py-0.5 rounded-full pointer-events-none whitespace-nowrap">
                  Click / drag on dial center to align Live Hands pinion
                </div>
              )}
            </div>
          ) : (
            <div className="max-w-md w-full bg-slate-900/75 backdrop-blur-md border border-white/15 rounded-2xl p-6 text-center text-white shadow-2xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center mx-auto text-orange-400">
                <Watch size={26} />
              </div>
              <h3 className="text-sm font-black uppercase tracking-wider">
                Photorealistic Watch Stage
              </h3>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Drop raw case, band, or watch photos on the left — then click{' '}
                <strong className="text-orange-400">Render with Gemini API (1K)</strong> or use{' '}
                <strong className="text-white">Build Kit</strong> for your free Chrome side window.
                Press <strong className="text-white">Ctrl+V</strong> anytime to paste a finished watch right here!
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSlotPaste('stage')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold border border-white/20"
                >
                  <Clipboard size={12} /> Paste Watch Image
                </button>
                <button
                  type="button"
                  onClick={() => resultUploadRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold border border-white/20"
                >
                  <Upload size={12} /> Upload Watch Image
                </button>
              </div>
            </div>
          )}

          {rendering && (
            <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm flex flex-col items-center justify-center text-white gap-2 z-20">
              <RefreshCw size={32} className="animate-spin text-orange-400" />
              <p className="text-xs font-black uppercase tracking-wider">
                Building photorealistic watch ({imageSize})...
              </p>
              <p className="text-[10px] text-slate-300">
                Matching metal reflections, lugs, shadows &amp; dial details
              </p>
            </div>
          )}
        </div>

        {/* Bottom Comparison Strip */}
        <div className="bg-slate-900/90 border-t border-white/10 px-3 py-2 shrink-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[8px] font-black uppercase tracking-widest text-slate-400">
              Comparison Strip ({renderGallery.length})
            </span>
            <span className="text-[7.5px] text-slate-500">
              Click any render to compare • saved offline in browser
            </span>
          </div>
          {renderGallery.length === 0 ? (
            <div className="text-[9px] text-slate-500 italic py-2">
              Your generated and pasted watch renders will appear here for easy side-by-side comparison.
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              {renderGallery.map((item) => (
                <div
                  key={item.id}
                  className={`relative group rounded-lg overflow-hidden border-2 shrink-0 w-20 bg-slate-800 transition-all ${
                    activeRenderId === item.id
                      ? 'border-orange-500 ring-1 ring-orange-400'
                      : 'border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setStageDataUrl(item.dataUrl);
                      setStageLabel(item.name);
                      setActiveRenderId(item.id);
                    }}
                    className="w-full h-16 block"
                    title={item.name}
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="bg-black/75 text-white text-[7px] font-bold px-1 py-0.5 truncate text-center">
                    {item.name}
                  </div>
                  <div className="absolute top-0.5 right-0.5 hidden group-hover:flex gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerDownload(
                          item.dataUrl,
                          `${(item.name || 'watch').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.png`
                        );
                      }}
                      className="w-4 h-4 rounded bg-orange-600 hover:bg-orange-500 text-white flex items-center justify-center shadow"
                      title="Download this render"
                    >
                      <Download size={9} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRender?.(item.id);
                        if (activeRenderId === item.id) setActiveRenderId(null);
                      }}
                      className="w-4 h-4 rounded bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow"
                      title="Delete"
                    >
                      <X size={9} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal 1: Chrome Side-Window Build Kit */}
      {kitOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package size={16} className="text-orange-600" />
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                    Gemini Side-Window Build Kit ($0 API Cost)
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    1) Copy or download the Contact Sheet • 2) Copy the Prompt • 3) Paste both into gemini.google.com • 4) Copy Gemini's watch &amp; press Ctrl+V here!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKitOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-100">
                  {kitSheetUrl && (
                    <img
                      src={kitSheetUrl}
                      alt="Reference Contact Sheet"
                      className="w-full h-auto block"
                    />
                  )}
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyDataUrlImageSafe(kitSheetUrl);
                      setKitFeedback(
                        ok
                          ? 'Contact Sheet copied! Paste (Ctrl+V) into your Gemini side window.'
                          : 'Clipboard image copy blocked by browser — click Download PNG instead.'
                      );
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-black uppercase"
                  >
                    <Copy size={12} /> Copy Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        kitSheetUrl,
                        `watch_build_kit_${builderMode}_${dialSettings.diameterMm || 42}mm.png`
                      )
                    }
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[10px] font-black uppercase"
                  >
                    <Download size={12} /> Download PNG
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[9px] font-black uppercase text-slate-500">
                  Master Build Prompt
                </span>
                <textarea
                  readOnly
                  value={kitPrompt}
                  className="flex-1 min-h-[200px] p-2.5 text-[10.5px] font-mono bg-slate-50 border border-slate-300 rounded-xl resize-none outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextSafe(kitPrompt);
                    setKitFeedback(
                      ok
                        ? 'Master Prompt copied! Paste it into Gemini right under your Contact Sheet.'
                        : 'Select the text above and press Ctrl+C.'
                    );
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-orange-50 hover:bg-orange-100 border border-orange-300 text-orange-700 text-[10px] font-black uppercase"
                >
                  <Copy size={12} /> Copy Master Prompt
                </button>
                <div className="flex gap-1.5 pt-1 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSlotPaste('stage');
                      setKitOpen(false);
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase"
                  >
                    <Clipboard size={12} /> Paste Gemini Result
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer')}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-bold"
                  >
                    Open Gemini <ExternalLink size={10} />
                  </button>
                </div>
                {kitFeedback && (
                  <div className="text-[9.5px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2 flex items-center gap-1">
                    <Check size={12} /> {kitFeedback}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Clone Hands from Any Photo */}
      {cloneModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 size={15} className="text-orange-600" />
                <div>
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                    AI Vector Hand Cloner
                  </h3>
                  <p className="text-[9.5px] text-slate-500">
                    Uses Gemini Vision Flash (&lt;0.1¢) to turn any photo into live ticking hands.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCloneModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-200"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="text-[8.5px] font-black uppercase text-slate-500 block mb-1">
                  Hand Set Name
                </label>
                <input
                  type="text"
                  value={cloneHandName}
                  onChange={(e) => setCloneHandName(e.target.value)}
                  placeholder="e.g., Snowflake Diver, Breguet Pomme"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg outline-none focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-3 flex flex-col items-center justify-center gap-2 bg-slate-50 min-h-[150px]">
                {clonePhotoUrl ? (
                  <img
                    src={clonePhotoUrl}
                    alt="Hands to clone"
                    className="max-h-36 rounded object-contain"
                  />
                ) : (
                  <p className="text-[10px] text-slate-500 text-center">
                    Upload a watch or hands photo, or press <strong>Ctrl+V</strong> to paste.
                  </p>
                )}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => cloneUploadRef.current?.click()}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-slate-700"
                  >
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSlotPaste('cloneHands')}
                    className="px-2.5 py-1 rounded-lg bg-orange-50 border border-orange-300 hover:bg-orange-100 text-[10px] font-bold text-orange-700"
                  >
                    Paste Image
                  </button>
                </div>
                <input
                  ref={cloneUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const url = await fileToDataUrl(file);
                      setClonePhotoUrl(url);
                    }
                    e.target.value = '';
                  }}
                />
              </div>

              {cloneError && (
                <div className="text-[9.5px] text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
                  {cloneError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCloneModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!clonePhotoUrl || cloningHands}
                  onClick={() => handleCloneHands(clonePhotoUrl, cloneHandName.trim() || 'Cloned Hands')}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-xs font-bold shadow"
                >
                  {cloningHands ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" /> Cloning...
                    </>
                  ) : (
                    <>
                      <Wand2 size={13} /> Clone as Live Hands
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
