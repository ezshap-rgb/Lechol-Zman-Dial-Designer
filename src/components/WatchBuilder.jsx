import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Upload,
  Clipboard,
  Search,
  Download,
  Copy,
  Watch,
  Trash2,
  X,
  RefreshCw,
  Check,
  AlertCircle,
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
import { resolveAtelierImage } from '../data/atelierAssets.js';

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
      // fall through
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

// Reusable RB Atelier Reference Slot Card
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
      className={`rounded-sm border p-3 transition-colors bg-espresso/70 space-y-2.5 ${
        activePasteTarget ? 'border-burnished-brass' : 'border-outline-variant'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[11px] text-parchment truncate uppercase">
            {title}
          </span>
          {badge && (
            <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded-xs bg-walnut border border-outline-variant text-sand shrink-0">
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
            className="text-sand hover:text-red-300 p-0.5 rounded"
            title="Clear image"
          >
            <X size={12} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <div className="w-14 h-14 rounded-sm border border-outline-variant bg-espresso overflow-hidden flex items-center justify-center shrink-0">
          {dataUrl ? (
            <img src={dataUrl} alt={title} className="w-full h-full object-contain" />
          ) : (
            <Upload size={15} className="text-outline" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-xs bg-walnut border border-outline-variant hover:border-burnished-brass font-mono text-[10px] text-parchment transition-colors"
            >
              <Upload size={10} /> Upload
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPaste?.();
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-xs bg-walnut border border-burnished-brass/60 hover:border-burnished-brass font-mono text-[10px] text-burnished-brass transition-colors"
              title="Paste image from clipboard (Ctrl+V)"
            >
              <Clipboard size={10} /> Paste
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openGoogleSearch();
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-xs bg-espresso border border-outline-variant hover:border-burnished-brass font-mono text-[10px] text-sand hover:text-parchment transition-colors"
              title="Search Google Images in a new tab"
            >
              <Search size={10} /> <ExternalLink size={9} />
            </button>
          </div>
          {hint && <p className="font-body text-[11px] text-sand leading-snug">{hint}</p>}
          {dataUrl && onExtraAction && (
            <button
              type="button"
              disabled={extraActionDisabled || extraActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                onExtraAction();
              }}
              className="flex items-center gap-1 font-mono text-[10px] uppercase text-burnished-brass hover:text-brass-soft disabled:opacity-40"
            >
              {extraActionLoading ? (
                <RefreshCw size={10} className="animate-spin" />
              ) : (
                <Wand2 size={10} />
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
  isVisible = true,
  activeMode = 'full', // 'full' | 'band-swap'
  onNavigate,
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
  onCaptureQuickPreview,
  workbenchBackdropSrc = ''
}) => {
  // Composer mode & scene state
  const [builderMode, setBuilderMode] = useState(activeMode);
  const [buildName, setBuildName] = useState('Midnight Violet — Build 02');
  const [viewpoint, setViewpoint] = useState(activeMode === 'band-swap' ? 'wrist' : 'front');
  const [backdrop, setBackdrop] = useState('wood');
  const [imageSize, setImageSize] = useState('1K');
  const [renderWithoutHands, setRenderWithoutHands] = useState(true);
  const [customNotes, setCustomNotes] = useState('');
  const [strapGridMode, setStrapGridMode] = useState(false);

  // Active right-panel element tab
  const [fullTab, setFullTab] = useState('dial'); // 'dial' | 'case' | 'hands' | 'strap'
  const [strapTab, setStrapTab] = useState('watch'); // 'watch' | 'strap'

  const hasEnteredStrapRef = useRef(false);

  useEffect(() => {
    setBuilderMode(activeMode);
    if (activeMode === 'band-swap' && !hasEnteredStrapRef.current) {
      hasEnteredStrapRef.current = true;
      setViewpoint('wrist');
    }
  }, [activeMode]);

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

  // Active paste target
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
  const [timeMinutes, setTimeMinutes] = useState(610);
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
    if (!isVisible || !showLiveHands || !liveClock) return;
    const timer = setInterval(() => setLiveTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [isVisible, showLiveHands, liveClock]);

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
        ctx.fillStyle = '#161210';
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
  }, [renderStageToCanvas, liveTick, strapGridMode, isVisible]);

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
        setStageDataUrl(dataUrl);
        setStrapGridMode(false);
        const renderLabel =
          label ||
          (builderMode === 'band-swap'
            ? 'Band Try-On'
            : `${dialSettings.diameterMm || 42}mm Watch`);
        setStageLabel(renderLabel);
        setStatusMessage('Watch image loaded on stage. Drag center pinion to align Live Hands.');
        if (onAddRender) {
          const saved = await onAddRender({ name: renderLabel, dataUrl });
          if (saved?.id) setActiveRenderId(saved.id);
        }
      }
    },
    [builderMode, dialSettings.diameterMm, onAddRender]
  );

  // Global Ctrl+V listener while Watch Builder / Strap Lab is visible
  useEffect(() => {
    if (!isVisible) return;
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
  }, [isVisible, applyImageToSlot, pasteTarget, cloneModalOpen]);

  const handleSlotPaste = async (target) => {
    setPasteTarget(target);
    const res = await readClipboardImageDataUrl();
    if (res.ok) {
      await applyImageToSlot(target, res.dataUrl);
    } else {
      setStatusMessage(res.message);
    }
  };

  // Drag directly on Watch Stage to position Live Hands center pinion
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

  const getActiveSlots = () => ({
    dial: useLiveDial ? liveDialDataUrl : customDialUrl,
    caseImg: caseUrl,
    band: bandUrl,
    hands: handsRefUrl,
    myWatch: myWatchUrl,
    newBand: candidateBandUrl
  });

  const handleRenderWithApi = async () => {
    setErrorMessage('');
    setStatusMessage('');

    if (!geminiConfigured) {
      setErrorMessage('Add your Google Gemini API key first (or prepare external kit for free).');
      onOpenAiSettings?.();
      return;
    }

    const slots = getActiveSlots();
    if (builderMode === 'band-swap') {
      if (!slots.myWatch || !slots.newBand) {
        setErrorMessage('Please provide both a "My Watch" photo and a "Candidate Strap" photo.');
        return;
      }
    } else if (!slots.dial) {
      setErrorMessage('Please provide a dial image (or toggle "Use Live Dial Studio").');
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
      setStrapGridMode(false);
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

  const handleBuildKit = async () => {
    setErrorMessage('');
    setKitFeedback('');
    const slots = getActiveSlots();

    if (builderMode === 'band-swap' && (!slots.myWatch || !slots.newBand)) {
      setErrorMessage('Add both a "My Watch" photo and a "Candidate Strap" photo to build a kit.');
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
      if (saved?.id) setHandStyleId(saved.id);
      if (handDef.defaultFinish) setHandFinishId(handDef.defaultFinish);
      if (handDef.secondColor) setSecondHandColor(handDef.secondColor);
      setShowLiveHands(true);
      setCloneModalOpen(false);
      setClonePhotoUrl(null);
      setCloneHandName('');
      setStatusMessage(`Cloned "${handDef.name}" as Live Hands and saved to your library.`);
    } catch (err) {
      const msg = err.message || 'Could not clone hands from this image.';
      setCloneError(msg);
      setErrorMessage(msg);
    } finally {
      setCloningHands(false);
    }
  };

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
  const isBandSwap = builderMode === 'band-swap';

  const dialReady = Boolean(useLiveDial ? liveDialDataUrl : customDialUrl);
  const caseReady = Boolean(caseUrl);
  const handsReady = Boolean(renderWithoutHands || handsRefUrl);
  const strapReady = Boolean(bandUrl);
  const fullReadyCount = [dialReady, caseReady, handsReady, strapReady].filter(Boolean).length;

  const watchReady = Boolean(myWatchUrl);
  const candReady = Boolean(candidateBandUrl);
  const strapReadyCount = [watchReady, candReady].filter(Boolean).length;

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${isVisible ? '' : 'hidden'}`}>
      {/* STUDIO SUB-HEADER / ACTION BAR */}
      <div className="shrink-0 h-11 bg-walnut border-b border-outline-variant/60 px-gutter-md md:px-page-margin flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          {!isBandSwap ? (
            <>
              <input
                type="text"
                value={buildName}
                onChange={(e) => setBuildName(e.target.value)}
                aria-label="Watch Build Name"
                className="bg-transparent border-0 border-b border-transparent hover:border-outline-variant focus:border-burnished-brass focus:ring-0 px-0 py-0.5 font-headline text-title-md text-parchment w-48 sm:w-64 outline-none transition-colors"
              />
              <span className="hidden md:inline-block font-mono text-mono-sm text-sand tracking-wider">
                AI MOCKUP WORKBENCH · 4 ELEMENTS
              </span>
            </>
          ) : (
            <>
              <span className="font-headline text-title-md text-parchment truncate">
                {stageLabel || buildName}
              </span>
              <span className="hidden md:inline-block font-mono text-mono-sm text-sand tracking-wider">
                AI STRAP TRY-ON · 2 ELEMENTS
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          {isBandSwap && (
            <button
              type="button"
              onClick={() => setStrapGridMode((g) => !g)}
              aria-pressed={strapGridMode}
              className={`px-gutter-sm py-1 rounded-sm font-label text-label-sm border transition-colors whitespace-nowrap ${
                strapGridMode
                  ? 'bg-espresso text-burnished-brass border-burnished-brass/60'
                  : 'text-sand hover:text-parchment hover:bg-surface-container-high/50 border-transparent'
              }`}
            >
              Side-by-Side Previews
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAiSettings}
            className="px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            title={geminiConfigured ? 'Gemini API Key Connected' : 'Configure Gemini API Key'}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                geminiConfigured ? 'bg-emerald-500' : 'bg-outline'
              }`}
            />
            <span>AI Key</span>
          </button>

          <button
            type="button"
            onClick={() => handleSlotPaste('stage')}
            className="hidden sm:inline-block px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors whitespace-nowrap"
          >
            Reload External Mockup
          </button>

          {stageImg && (
            <button
              type="button"
              onClick={handleDownloadFinalWatch}
              className="hidden md:inline-block px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors whitespace-nowrap"
            >
              Export Image
            </button>
          )}

          {!isBandSwap && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('strap-lab')}
              className="ml-gutter-xs px-gutter-md py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass font-label text-label-sm hover:bg-brass-soft transition-colors whitespace-nowrap"
            >
              Send to Strap Lab →
            </button>
          )}
        </div>
      </div>

      {/* MAIN WORKSPACE: TWO-COLUMN BENCH SPLIT */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* LEFT COLUMN (~66%): AI MOCKUP STAGE */}
        <section
          aria-label={isBandSwap ? 'Strap AI Mockup Stage' : 'Photorealistic Watch Stage'}
          className="relative w-full lg:w-[66%] flex-1 min-h-0 bg-espresso flex flex-col justify-between overflow-hidden"
        >
          {/* Full-Clarity Studio Bench Backdrop */}
          <img
            src={workbenchBackdropSrc || resolveAtelierImage('asset:bench-backdrop')}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-100 pointer-events-none select-none"
          />
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_48%,rgba(22,18,16,0.08)_0%,rgba(22,18,16,0.42)_100%)]" />

          {/* Top Stage Bar */}
          <div className="relative z-20 shrink-0 px-gutter-md py-gutter-sm bg-espresso/85 backdrop-blur-md border-b border-outline-variant/50 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            {!isBandSwap ? (
              <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-burnished-brass">
                  <input
                    type="checkbox"
                    checked={showLiveHands}
                    onChange={(e) => setShowLiveHands(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C89B3C]"
                  />
                  <span>LIVE HANDS</span>
                </label>

                {showLiveHands && (
                  <>
                    <select
                      value={handStyleId}
                      onChange={(e) => setHandStyleId(e.target.value)}
                      className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-0.5 font-mono text-[10px] text-parchment outline-none focus:border-burnished-brass max-w-[132px]"
                      title="Hand Style"
                    >
                      <optgroup label="Built-in Classics">
                        {BUILTIN_HAND_STYLES.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </optgroup>
                      {customHandSets.length > 0 && (
                        <optgroup label="My Cloned Hands">
                          {customHandSets.map((h) => (
                            <option key={h.id} value={h.id}>{h.name}</option>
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
                        className="p-0.5 rounded text-red-300 hover:bg-red-950/60"
                        title="Delete cloned hand set"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setCloneError('');
                        setCloneModalOpen(true);
                      }}
                      className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-xs bg-walnut border border-outline-variant hover:border-burnished-brass font-mono text-[10px] text-burnished-brass"
                      title="Clone live vector hands from any photo"
                    >
                      <Plus size={10} /> Clone
                    </button>

                    <select
                      value={handFinishId}
                      onChange={(e) => setHandFinishId(e.target.value)}
                      className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-0.5 font-mono text-[11px] text-parchment outline-none focus:border-burnished-brass"
                    >
                      {HAND_FINISHES.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>

                    <select
                      value={secondHandColor}
                      onChange={(e) => setSecondHandColor(e.target.value)}
                      className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-0.5 font-mono text-[11px] text-parchment outline-none focus:border-burnished-brass"
                    >
                      <option value="#D32F2F">Red Sec</option>
                      <option value="#1D4ED8">Blue Sec</option>
                      <option value="#C89B3C">Brass Sec</option>
                      <option value="#FFFFFF">White Sec</option>
                      <option value="#000000">Black Sec</option>
                      <option value="none">No Sec</option>
                    </select>

                    <label className="inline-flex items-center gap-1 font-mono text-[10px] text-sand cursor-pointer">
                      <input
                        type="checkbox"
                        checked={liveClock}
                        onChange={(e) => setLiveClock(e.target.checked)}
                        className="w-3 h-3 accent-[#C89B3C]"
                      />
                      Ticking
                    </label>

                    {!liveClock && (
                      <div className="hidden xl:flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[10px] text-sand w-8 text-right shrink-0">
                          {Math.floor((timeMinutes / 60) % 12 || 12)}:
                          {String(Math.floor(timeMinutes % 60)).padStart(2, '0')}
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="720"
                          value={timeMinutes}
                          onChange={(e) => setTimeMinutes(parseInt(e.target.value, 10))}
                          className="atelier-slider shrink-0"
                          style={{ width: '56px' }}
                        />
                      </div>
                    )}

                    <div className="hidden xl:flex items-center gap-1 shrink-0" title="Hand length radius">
                      <Crosshair size={11} className="text-sand shrink-0" />
                      <input
                        type="range"
                        min="80"
                        max="420"
                        value={handRadius}
                        onChange={(e) => setHandRadius(parseInt(e.target.value, 10))}
                        className="atelier-slider shrink-0"
                        style={{ width: '52px' }}
                      />
                    </div>

                    <label className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] text-sand cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showCrystalSheen}
                        onChange={(e) => setShowCrystalSheen(e.target.checked)}
                        className="w-3 h-3 accent-[#C89B3C]"
                      />
                      Sheen
                    </label>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-gutter-xs flex-wrap">
                <button
                  type="button"
                  onClick={() => setStrapGridMode(false)}
                  className={`px-gutter-sm py-1 rounded-full font-label text-label-sm border transition-colors ${
                    !strapGridMode
                      ? 'bg-walnut border-burnished-brass/70 text-burnished-brass'
                      : 'bg-espresso/70 border-outline-variant text-sand hover:text-parchment'
                  }`}
                >
                  Single Stage
                </button>
                <button
                  type="button"
                  onClick={() => setStrapGridMode(true)}
                  className={`px-gutter-sm py-1 rounded-full font-label text-label-sm border transition-colors ${
                    strapGridMode
                      ? 'bg-walnut border-burnished-brass/70 text-burnished-brass'
                      : 'bg-espresso/70 border-outline-variant text-sand hover:text-parchment'
                  }`}
                >
                  Many Side-by-Side ({renderGallery.length})
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              <button
                type="button"
                onClick={() => handleSlotPaste('stage')}
                title="Paste watch image from clipboard (Ctrl+V)"
                className="px-gutter-sm py-1 rounded-full bg-walnut/80 border border-outline-variant/70 hover:border-burnished-brass font-mono text-[11px] text-sand hover:text-parchment transition-colors whitespace-nowrap shrink-0"
              >
                Paste Result
              </button>
              <button
                type="button"
                onClick={() => resultUploadRef.current?.click()}
                className="p-1.5 rounded-full bg-walnut/80 border border-outline-variant/70 hover:border-burnished-brass text-sand hover:text-parchment transition-colors shrink-0"
                title="Upload watch render"
              >
                <Upload size={12} />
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
                <div className="flex items-center gap-1">
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value)}
                    className="bg-espresso border border-outline-variant rounded-xs px-1 py-0.5 font-mono text-[10px] text-parchment outline-none"
                  >
                    <option value="png">PNG</option>
                    <option value="jpg">JPG</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleDownloadFinalWatch}
                    className="flex items-center gap-1 px-2 py-1 rounded-xs bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-mono text-[10px] transition-colors"
                  >
                    <Download size={11} /> Save
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Center Stage Area */}
          <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center p-gutter-lg overflow-hidden">
            {isBandSwap && strapGridMode ? (
              renderGallery.length > 0 ? (
                <div className="w-full h-full grid grid-cols-2 gap-gutter-md overflow-y-auto atelier-scroll">
                  {renderGallery.slice(0, 4).map((item) => (
                    <article
                      key={item.id}
                      onClick={() => {
                        setStageDataUrl(item.dataUrl);
                        setStageLabel(item.name);
                        setActiveRenderId(item.id);
                        setStrapGridMode(false);
                      }}
                      className={`relative rounded-md overflow-hidden border bg-walnut flex flex-col cursor-pointer transition-colors ${
                        activeRenderId === item.id
                          ? 'border-burnished-brass'
                          : 'border-outline-variant hover:border-burnished-brass/70'
                      }`}
                    >
                      <div className="relative flex-1 min-h-[140px]">
                        <img src={item.dataUrl} alt={item.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="px-gutter-sm py-1.5 bg-espresso/90 border-t border-outline-variant/60 flex items-center justify-between">
                        <span className="font-label text-label-sm text-parchment truncate">{item.name}</span>
                        <span className="font-mono text-[10px] text-burnished-brass">Open →</span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="w-full max-w-md bg-walnut/75 backdrop-blur-md border border-burnished-brass/25 rounded p-gutter-xl text-center space-y-2 shadow-2xl">
                  <h3 className="font-display text-headline-sm text-parchment">No renders to compare yet</h3>
                  <p className="font-body text-body-sm text-sand">
                    Generate or paste strap mockups to compare them side by side here.
                  </p>
                </div>
              )
            ) : stageImg ? (
              <div className="relative bg-walnut/70 p-2 rounded-md border border-burnished-brass/40 flex items-center justify-center max-h-full max-w-full">
                <canvas
                  ref={stageCanvasRef}
                  width={STAGE_SIZE}
                  height={STAGE_SIZE}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerLeave={handleStagePointerUp}
                  className={`rounded-sm touch-none max-h-[calc(100vh-260px)] w-auto max-w-full ${
                    showLiveHands ? 'cursor-crosshair' : 'cursor-default'
                  }`}
                />
                {showLiveHands && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-espresso/85 border border-outline-variant/60 text-parchment font-mono text-[10px] px-3 py-1 rounded-full pointer-events-none whitespace-nowrap">
                    Drag on dial center to align Live Hands pinion
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full max-w-lg bg-walnut/75 backdrop-blur-md border border-burnished-brass/25 rounded p-gutter-xl flex flex-col items-center text-center gap-gutter-md shadow-2xl">
                <span className="w-10 h-10 rounded-full border border-burnished-brass/60 bg-espresso/80 flex items-center justify-center text-burnished-brass">
                  <Watch size={20} />
                </span>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-burnished-brass tracking-wider">
                    {isBandSwap ? 'PHOTOREALISTIC STRAP STAGE' : 'PHOTOREALISTIC WATCH STAGE'}
                  </span>
                  <h2 className="font-display text-headline-sm text-parchment">
                    {isBandSwap
                      ? 'Source Watch & Strap to render your AI mockup'
                      : 'Source all 4 elements to render your AI mockup'}
                  </h2>
                  <p className="font-body text-body-sm text-sand max-w-md">
                    {isBandSwap
                      ? 'Keep your watch head exact and test any candidate strap—generate via the in-page API or export the package & prompt externally.'
                      : 'Choose a source in each tab on the right, then generate directly via the in-page API—or export the package & prompt for external rendering and paste the finished watch back here.'}
                  </p>
                </div>

                {/* Live Readiness Chips */}
                {!isBandSwap ? (
                  <div className="w-full grid grid-cols-4 gap-gutter-xs pt-gutter-xs">
                    {[
                      { label: 'Dial', ready: dialReady },
                      { label: 'Case', ready: caseReady },
                      { label: 'Hands', ready: handsReady },
                      { label: 'Strap', ready: strapReady }
                    ].map((c) => (
                      <div
                        key={c.label}
                        className={`px-gutter-xs py-1.5 rounded-xs font-mono text-[11px] flex items-center justify-center gap-1.5 border ${
                          c.ready
                            ? 'bg-espresso/75 border-burnished-brass/70 text-parchment'
                            : 'bg-espresso/75 border-outline-variant text-sand'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            c.ready ? 'bg-burnished-brass' : 'border border-outline'
                          }`}
                        />
                        <span>{c.label}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="w-full max-w-xs grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                    {[
                      { label: '1. Watch', ready: watchReady },
                      { label: '2. Strap', ready: candReady }
                    ].map((c) => (
                      <div
                        key={c.label}
                        className={`px-gutter-sm py-1.5 rounded-xs font-mono text-mono-sm flex items-center justify-center gap-1.5 border ${
                          c.ready
                            ? 'bg-espresso/75 border-burnished-brass/70 text-parchment'
                            : 'bg-espresso/75 border-outline-variant text-sand'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            c.ready ? 'bg-burnished-brass' : 'border border-outline'
                          }`}
                        />
                        <span>{c.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
                  <button
                    type="button"
                    onClick={() => handleSlotPaste('stage')}
                    className="px-gutter-md py-1.5 rounded-sm bg-espresso/85 border border-outline-variant hover:border-burnished-brass font-label text-label-sm text-parchment transition-colors"
                  >
                    Paste Watch Image (Ctrl+V)
                  </button>
                  <button
                    type="button"
                    onClick={() => resultUploadRef.current?.click()}
                    className="px-gutter-md py-1.5 rounded-sm bg-espresso/85 border border-outline-variant hover:border-burnished-brass font-label text-label-sm text-sand hover:text-parchment transition-colors"
                  >
                    Upload External Render
                  </button>
                </div>
              </div>
            )}

            {rendering && (
              <div className="absolute inset-0 bg-espresso/80 backdrop-blur-sm flex flex-col items-center justify-center text-parchment gap-2 z-20">
                <RefreshCw size={28} className="animate-spin text-burnished-brass" />
                <p className="font-mono text-mono-sm tracking-wider">
                  BUILDING PHOTOREALISTIC WATCH ({imageSize})...
                </p>
                <p className="font-body text-body-sm text-sand">
                  Matching metal reflections, lugs, shadows &amp; dial details
                </p>
              </div>
            )}
          </div>

          {/* Bottom Comparison Strip */}
          <div className="relative z-20 shrink-0 px-gutter-lg py-gutter-sm bg-espresso/85 backdrop-blur-md border-t border-outline-variant/50 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar min-w-0">
              <span className="font-mono text-[10px] text-sand tracking-wider shrink-0">
                COMPARISON ({renderGallery.length})
              </span>
              {renderGallery.length === 0 ? (
                <span className="font-body text-body-sm text-sand/70 truncate">
                  Saved mockups appear here offline.
                </span>
              ) : (
                renderGallery.map((item) => (
                  <div
                    key={item.id}
                    className={`relative group rounded-xs overflow-hidden border shrink-0 w-10 h-10 bg-walnut transition-colors ${
                      activeRenderId === item.id
                        ? 'border-burnished-brass'
                        : 'border-outline-variant hover:border-burnished-brass/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setStageDataUrl(item.dataUrl);
                        setStageLabel(item.name);
                        setActiveRenderId(item.id);
                        setStrapGridMode(false);
                      }}
                      className="w-full h-full block"
                      title={item.name}
                    >
                      <img src={item.dataUrl} alt={item.name} className="w-full h-full object-cover" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteRender?.(item.id);
                        if (activeRenderId === item.id) setActiveRenderId(null);
                      }}
                      className="absolute top-0 right-0 hidden group-hover:flex w-4 h-4 bg-espresso/90 text-parchment items-center justify-center text-[10px]"
                      title="Delete render"
                    >
                      ×
                    </button>
                  </div>
                ))
              )}
            </div>

            {onNavigate && !isBandSwap && (
              <span className="hidden sm:inline font-mono text-[10px] text-sand shrink-0">
                SAVED OFFLINE IN BROWSER
              </span>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN (~34%): TABBED ELEMENT SOURCE PICKER & PINNED AI FOOTER */}
        <aside
          aria-label="Element Sources and AI Mockup Controls"
          className="w-full lg:w-[34%] bg-walnut border-t lg:border-t-0 lg:border-l border-outline-variant/60 flex flex-col min-h-0 max-h-[46vh] lg:max-h-full"
        >
          {/* Element Tabs */}
          {!isBandSwap ? (
            <div role="tablist" aria-label="Element Source Tabs" className="shrink-0 grid grid-cols-4 border-b border-outline-variant/60 bg-espresso/40">
              {[
                { id: 'dial', label: 'Dial', ready: dialReady },
                { id: 'case', label: 'Case', ready: caseReady },
                { id: 'hands', label: 'Hands', ready: handsReady },
                { id: 'strap', label: 'Strap', ready: strapReady }
              ].map((t) => {
                const active = fullTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFullTab(t.id)}
                    className={`py-3 font-label text-label-sm border-b-2 inline-flex items-center justify-center gap-1.5 transition-colors ${
                      active
                        ? 'text-burnished-brass border-burnished-brass'
                        : 'text-sand hover:text-parchment border-transparent'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        t.ready ? 'bg-burnished-brass' : 'border border-outline'
                      }`}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div role="tablist" aria-label="Strap Source Tabs" className="shrink-0 grid grid-cols-2 border-b border-outline-variant/60 bg-espresso/40">
              {[
                { id: 'watch', label: '1. My Watch', ready: watchReady },
                { id: 'strap', label: '2. Candidate Strap', ready: candReady }
              ].map((t) => {
                const active = strapTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStrapTab(t.id)}
                    className={`py-3 font-label text-label-sm border-b-2 inline-flex items-center justify-center gap-1.5 transition-colors ${
                      active
                        ? 'text-burnished-brass border-burnished-brass'
                        : 'text-sand hover:text-parchment border-transparent'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        t.ready ? 'bg-burnished-brass' : 'border border-outline'
                      }`}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg space-y-4">
            {!isBandSwap ? (
              <>
                {fullTab === 'dial' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-sand">1. DIAL ARTWORK SOURCE</span>
                      <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-burnished-brass cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useLiveDial}
                          onChange={(e) => setUseLiveDial(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#C89B3C]"
                        />
                        <span>Use Live Dial Studio</span>
                      </label>
                    </div>
                    {useLiveDial ? (
                      <div className="p-3 rounded-sm bg-espresso border border-burnished-brass/70 flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full border border-outline-variant bg-white overflow-hidden shrink-0">
                          {liveDialDataUrl && (
                            <img src={liveDialDataUrl} alt="Live Dial" className="w-full h-full object-contain" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-label text-label-sm text-parchment block">Synced Live Dial Studio</span>
                          <span className="font-mono text-[11px] text-sand block">
                            {dialSettings.diameterMm || 42}mm · Auto-updates live
                          </span>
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
                )}

                {fullTab === 'case' && (
                  <div className="space-y-3">
                    <span className="font-mono text-mono-sm text-sand block">2. CASE &amp; BEZEL SOURCE</span>
                    <ReferenceSlotCard
                      title="Case / Bezel"
                      badge="Raw Photo OK"
                      dataUrl={caseUrl}
                      searchQuery="watch case bezel front view"
                      hint="No cropping needed — AI blends case lighting and crystal reflections automatically."
                      activePasteTarget={pasteTarget === 'case'}
                      onSetPasteTarget={() => setPasteTarget('case')}
                      onUpload={(url) => applyImageToSlot('case', url)}
                      onPaste={() => handleSlotPaste('case')}
                      onClear={() => setCaseUrl(null)}
                    />
                  </div>
                )}

                {fullTab === 'hands' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-sand">3. WATCH HANDS SOURCE</span>
                      <label className="inline-flex items-center gap-1.5 font-mono text-[11px] text-parchment cursor-pointer">
                        <input
                          type="checkbox"
                          checked={renderWithoutHands}
                          onChange={(e) => setRenderWithoutHands(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#C89B3C]"
                        />
                        <span>Leave clear for Live Hands</span>
                      </label>
                    </div>
                    <ReferenceSlotCard
                      title="Hands Reference (Optional)"
                      badge={renderWithoutHands ? 'For Cloning' : 'In AI Render'}
                      dataUrl={handsRefUrl}
                      searchQuery="watch hands set dauphine sword"
                      hint="Clone into crisp Live Hands (<0.1¢) or bake into render."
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
                )}

                {fullTab === 'strap' && (
                  <div className="space-y-3">
                    <span className="font-mono text-mono-sm text-sand block">4. BAND / STRAP SOURCE</span>
                    <ReferenceSlotCard
                      title="Band / Strap"
                      badge="Raw Photo OK"
                      dataUrl={bandUrl}
                      searchQuery="watch leather strap bracelet front view"
                      activePasteTarget={pasteTarget === 'band'}
                      onSetPasteTarget={() => setPasteTarget('band')}
                      onUpload={(url) => applyImageToSlot('band', url)}
                      onPaste={() => handleSlotPaste('band')}
                      onClear={() => setBandUrl(null)}
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                {strapTab === 'watch' && (
                  <div className="space-y-3">
                    <span className="font-mono text-mono-sm text-sand block">
                      1. MY WATCH (HEAD STAYS EXACT)
                    </span>
                    <div className="grid grid-cols-2 gap-gutter-xs">
                      {stageDataUrl && (
                        <button
                          type="button"
                          onClick={() => setMyWatchUrl(stageDataUrl)}
                          className="py-1.5 rounded-sm bg-espresso border border-outline-variant hover:border-burnished-brass font-mono text-[10px] text-parchment transition-colors"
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
                              setStatusMessage('Loaded Dial Studio preview into My Watch.');
                            }
                          }}
                          className="py-1.5 rounded-sm bg-espresso border border-burnished-brass/60 hover:border-burnished-brass font-mono text-[10px] text-burnished-brass transition-colors"
                        >
                          Use Dial Preview
                        </button>
                      )}
                    </div>
                    <ReferenceSlotCard
                      title="My Watch Photo"
                      dataUrl={myWatchUrl}
                      searchQuery="wristwatch front view"
                      hint="Paste a photo of a watch you own — only the strap and buckle are replaced."
                      activePasteTarget={pasteTarget === 'myWatch'}
                      onSetPasteTarget={() => setPasteTarget('myWatch')}
                      onUpload={(url) => applyImageToSlot('myWatch', url)}
                      onPaste={() => handleSlotPaste('myWatch')}
                      onClear={() => setMyWatchUrl(null)}
                    />
                  </div>
                )}

                {strapTab === 'strap' && (
                  <div className="space-y-3">
                    <span className="font-mono text-mono-sm text-sand block">
                      2. CANDIDATE BAND / STRAP
                    </span>
                    <ReferenceSlotCard
                      title="Candidate Band / Strap"
                      badge="Store Photo OK"
                      dataUrl={candidateBandUrl}
                      searchQuery="watch strap band replacement"
                      hint="Paste straight from a store listing before buying."
                      activePasteTarget={pasteTarget === 'newBand'}
                      onSetPasteTarget={() => setPasteTarget('newBand')}
                      onUpload={(url) => applyImageToSlot('newBand', url)}
                      onPaste={() => handleSlotPaste('newBand')}
                      onClear={() => setCandidateBandUrl(null)}
                    />
                  </div>
                )}
              </>
            )}

            {statusMessage && (
              <div className="p-2.5 rounded-sm bg-emerald-950/40 border border-emerald-800/60 font-body text-body-sm text-emerald-200 leading-snug">
                {statusMessage}
              </div>
            )}
            {errorMessage && (
              <div className="p-2.5 rounded-sm bg-rose-950/40 border border-rose-800/60 font-body text-body-sm text-rose-200 flex items-start gap-2 leading-snug">
                <AlertCircle size={14} className="shrink-0 mt-0.5 text-rose-400" />
                <span>{errorMessage}</span>
              </div>
            )}
          </div>

          {/* Pinned Bottom AI Execution Footer */}
          <div className="shrink-0 border-t border-outline-variant/60 bg-espresso/60 p-gutter-md flex flex-col gap-gutter-sm">
            <div className="grid grid-cols-3 gap-gutter-xs">
              <select
                value={viewpoint}
                onChange={(e) => setViewpoint(e.target.value)}
                aria-label="Viewpoint"
                className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-1 font-mono text-[10px] text-parchment outline-none focus:border-burnished-brass"
              >
                {VIEWPOINT_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.id === 'front' ? 'Front' : v.id === 'angle' ? '3/4 Angle' : 'On-Wrist'}
                  </option>
                ))}
              </select>
              <select
                value={backdrop}
                onChange={(e) => setBackdrop(e.target.value)}
                aria-label="Backdrop"
                className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-1 font-mono text-[10px] text-parchment outline-none focus:border-burnished-brass"
              >
                {BACKDROP_OPTIONS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id === 'white' ? 'White' : b.id === 'dark' ? 'Dark' : 'Mahogany'}
                  </option>
                ))}
              </select>
              <select
                value={imageSize}
                onChange={(e) => setImageSize(e.target.value)}
                aria-label="API Resolution"
                className="bg-espresso border border-outline-variant rounded-xs px-1.5 py-1 font-mono text-[10px] text-parchment outline-none focus:border-burnished-brass"
              >
                <option value="1K">1K (~3.5¢)</option>
                <option value="2K">2K HD (~5¢)</option>
              </select>
            </div>

            <input
              type="text"
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder={
                isBandSwap
                  ? 'Optional notes (e.g., brass buckle, curved spring bars)'
                  : 'Optional prompt notes (e.g., brushed lugs, domed crystal)'
              }
              className="bg-espresso border border-outline-variant rounded-xs px-gutter-sm py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/60 outline-none focus:border-burnished-brass"
            />

            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="text-burnished-brass">
                {isBandSwap
                  ? `${strapReadyCount} / 2 ELEMENTS SOURCED`
                  : `${fullReadyCount} / 4 ELEMENTS SOURCED`}
              </span>
              <span className="text-sand">
                {geminiConfigured ? 'API Key Ready' : 'External Kit Free'}
              </span>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <button
                type="button"
                disabled={rendering}
                onClick={handleRenderWithApi}
                className="w-full py-2 rounded-sm bg-burnished-brass hover:bg-brass-soft disabled:opacity-50 text-on-burnished-brass font-label text-label-sm transition-colors flex items-center justify-center gap-1.5"
              >
                {rendering ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    Rendering ({imageSize})...
                  </>
                ) : (
                  <>Generate AI Mockup (In-Page API)</>
                )}
              </button>
              <button
                type="button"
                onClick={handleBuildKit}
                className="w-full py-1.5 rounded-sm bg-espresso border border-outline-variant hover:border-burnished-brass text-parchment font-mono text-[11px] transition-colors flex items-center justify-center gap-1.5"
              >
                <Package size={12} className="text-burnished-brass" /> Prepare External Package &amp; Prompt
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Modal 1: Chrome Side-Window Build Kit */}
      {kitOpen && (
        <div className="fixed inset-0 z-50 bg-espresso/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-walnut rounded-md border border-burnished-brass/30 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant/60 bg-espresso/70 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Package size={16} className="text-burnished-brass" />
                <div>
                  <h3 className="font-headline text-title-md text-parchment leading-tight">
                    Gemini Side-Window Build Kit ($0 API Cost)
                  </h3>
                  <p className="font-body text-body-sm text-sand">
                    Copy Contact Sheet + Master Prompt into gemini.google.com, then Ctrl+V the result back here.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKitOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto atelier-scroll p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="border border-outline-variant rounded-sm overflow-hidden bg-espresso">
                  {kitSheetUrl && (
                    <img src={kitSheetUrl} alt="Reference Contact Sheet" className="w-full h-auto block" />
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
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-sm bg-espresso border border-outline-variant hover:border-burnished-brass text-parchment font-label text-label-sm"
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
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm"
                  >
                    <Download size={12} /> Download PNG
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="font-mono text-mono-sm text-sand">MASTER BUILD PROMPT</span>
                <textarea
                  readOnly
                  value={kitPrompt}
                  className="flex-1 min-h-[200px] p-2.5 text-[11px] font-mono bg-espresso border border-outline-variant rounded-sm text-parchment resize-none outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextSafe(kitPrompt);
                    setKitFeedback(
                      ok
                        ? 'Master Prompt copied! Paste it right under your Contact Sheet.'
                        : 'Select the text above and press Ctrl+C.'
                    );
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-sm bg-espresso border border-burnished-brass/70 text-burnished-brass hover:bg-burnished-brass/10 font-label text-label-sm"
                >
                  <Copy size={12} /> Copy Master Prompt
                </button>
                <div className="flex gap-1.5 pt-1 border-t border-outline-variant/60">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSlotPaste('stage');
                      setKitOpen(false);
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm"
                  >
                    <Clipboard size={12} /> Paste Gemini Result
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open('https://gemini.google.com/app', '_blank', 'noopener,noreferrer')}
                    className="flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-parchment font-label text-label-sm"
                  >
                    Open Gemini <ExternalLink size={10} />
                  </button>
                </div>
                {kitFeedback && (
                  <div className="text-[11px] font-body text-emerald-200 bg-emerald-950/50 border border-emerald-800/70 rounded-sm p-2 flex items-center gap-1.5">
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
        <div className="fixed inset-0 z-50 bg-espresso/80 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-walnut rounded-md border border-burnished-brass/30 w-full max-w-md overflow-hidden">
            <div className="px-4 py-3 border-b border-outline-variant/60 bg-espresso/70 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 size={15} className="text-burnished-brass" />
                <div>
                  <h3 className="font-headline text-title-md text-parchment leading-tight">
                    AI Vector Hand Cloner
                  </h3>
                  <p className="font-body text-body-sm text-sand">
                    Turns any photo into live ticking hands (&lt;0.1¢).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCloneModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <label className="font-mono text-mono-sm text-sand block mb-1">
                  HAND SET NAME
                </label>
                <input
                  type="text"
                  value={cloneHandName}
                  onChange={(e) => setCloneHandName(e.target.value)}
                  placeholder="e.g., Snowflake Diver, Breguet Pomme"
                  className="w-full px-2.5 py-1.5 text-xs bg-espresso border border-outline-variant rounded-sm text-parchment outline-none focus:border-burnished-brass"
                />
              </div>

              <div className="border border-dashed border-outline rounded-sm p-3 flex flex-col items-center justify-center gap-2 bg-espresso/60 min-h-[150px]">
                {clonePhotoUrl ? (
                  <img
                    src={clonePhotoUrl}
                    alt="Hands to clone"
                    className="max-h-36 rounded-sm object-contain"
                  />
                ) : (
                  <p className="font-body text-body-sm text-sand text-center">
                    Upload a watch or hands photo, or press <strong className="text-parchment">Ctrl+V</strong> to paste.
                  </p>
                )}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => cloneUploadRef.current?.click()}
                    className="px-2.5 py-1 rounded-sm bg-walnut border border-outline-variant hover:border-burnished-brass font-label text-label-sm text-parchment"
                  >
                    Upload Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSlotPaste('cloneHands')}
                    className="px-2.5 py-1 rounded-sm bg-walnut border border-burnished-brass/60 font-label text-label-sm text-burnished-brass"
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
                <div className="text-[11px] text-rose-200 bg-rose-950/50 border border-rose-800/70 rounded-sm p-2">
                  {cloneError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCloneModalOpen(false)}
                  className="px-3 py-1.5 rounded-sm border border-outline-variant bg-espresso text-sand hover:text-parchment font-label text-label-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!clonePhotoUrl || cloningHands}
                  onClick={() => handleCloneHands(clonePhotoUrl, cloneHandName.trim() || 'Cloned Hands')}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft disabled:opacity-40 text-on-burnished-brass font-label text-label-sm"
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
