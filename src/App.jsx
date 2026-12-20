import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Header } from './components/Header.jsx';
import { CanvasEditor } from './components/CanvasEditor.jsx';
import { WatchStudio } from './components/WatchStudio.jsx';
import { DialCanvasPanel } from './components/Sidebar/DialCanvasPanel.jsx';
import { CompositionPanel } from './components/Sidebar/CompositionPanel.jsx';
import { IndicesPanel } from './components/Sidebar/IndicesPanel.jsx';
import { DomePanel } from './components/Sidebar/DomePanel.jsx';
import { OutputPanel } from './components/Sidebar/OutputPanel.jsx';
import { PrintQueuePanel } from './components/Sidebar/PrintQueuePanel.jsx';
import { ColorExtractorModal } from './components/ColorExtractorModal.jsx';
import { PartPrepModal } from './components/PartPrepModal.jsx';
import { AiSettingsModal } from './components/AiSettingsModal.jsx';
import { DEFAULT_FONTS, PRESET_INDEX_STYLES, PRESET_WATCH_MODELS } from './constants/presets.js';
import { downloadDialImage, generatePrintSheet } from './utils/printEngine.js';
import { drawDialToContext } from './utils/dialRenderer.js';
import { hydrateLayersImages } from './utils/history.js';
import { listWatchParts, deleteWatchPart } from './utils/watchPartsDb.js';
import { loadImageFromSrc } from './utils/imageCleanup.js';
import { hasGeminiApiKey } from './utils/aiPartExtractor.js';

const createDefaultTransform = (overrides = {}) => ({
  x: 400,
  y: 520,
  scale: 1,
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  ...overrides
});

const INITIAL_WATCH_ASSEMBLY = {
  backdrop: 'white',
  backdropColor: '#f8fafc',
  showCrystalSheen: false,
  caseLayerOrder: 'behind',
  selectedPart: 'dial',
  bandMode: 'single',
  selectedModelId: 'rolex-silver',

  casePart: {
    ...createDefaultTransform({ x: 400, y: 520, scale: 1 }),
    name: 'Rolex Silver',
    img: null,
    imgSrc: null
  },
  bandPart: {
    ...createDefaultTransform({ x: 400, y: 520, scale: 1 }),
    name: '',
    img: null,
    imgSrc: null
  },
  topBandPart: {
    ...createDefaultTransform({ x: 400, y: 240, scale: 1 }),
    name: '',
    img: null,
    imgSrc: null
  },
  bottomBandPart: {
    ...createDefaultTransform({ x: 400, y: 800, scale: 1 }),
    name: '',
    img: null,
    imgSrc: null
  },
  dialPart: {
    ...createDefaultTransform({ x: 400, y: 552, scale: 1 }),
    r: 200
  },
  handsPart: {
    ...createDefaultTransform({ x: 400, y: 552, scale: 1 }),
    mode: 'vector',
    handFinishId: 'silver',
    secondHandColor: '#D32F2F',
    timeMinutes: 610,
    liveClock: false,
    name: '',
    img: null,
    imgSrc: null
  }
};

export function App() {
  const [layers, setLayers] = useState([]);
  const [selectedLayerIndex, setSelectedLayerIndex] = useState(null);
  const [customFonts, setCustomFonts] = useState([]);
  const [customMarkerImg, setCustomMarkerImg] = useState(null);
  const [loadedAssetImages, setLoadedAssetImages] = useState({});

  const [dialSettings, setDialSettings] = useState({
    indexStyle: 'ktm-3d-gold',
    indexColor: '#000000',
    dialColor: '#FFFFFF',
    indexSize: 35,
    indexWidth: 10,
    indexRadius: 195,
    showCenterDot: true,
    showShadow: false,
    diameterMm: 42,
    paperSize: '13x18',
    indexMask: Array(12).fill(true),
    rotateMarkers: true,
    transparentBg: false,
    domeEnabled: false,
    domeCurvature: 30,
    domeStartRadius: 0,
    domeGlassShine: 50,
    domeLightAngle: 315
  });

  // View mode: 'dial' | 'split' | 'watch'
  const [viewMode, setViewMode] = useState('dial');
  const [previewConfig, setPreviewConfig] = useState({ x: 250, y: 345, r: 125, scale: 1.0 });

  // Full Watch Assembly state
  const [watchAssembly, setWatchAssembly] = useState(INITIAL_WATCH_ASSEMBLY);

  // Offline Saved Watch Parts Library (IndexedDB)
  const [savedParts, setSavedParts] = useState([]);

  // Sidebar collapse states
  const [canvasExpanded, setCanvasExpanded] = useState(false);
  const [compExpanded, setCompExpanded] = useState(false);
  const [indicesExpanded, setIndicesExpanded] = useState(false);
  const [domeExpanded, setDomeExpanded] = useState(false);

  // Modals state
  const [extractorModalOpen, setExtractorModalOpen] = useState(false);
  const [partPrepModal, setPartPrepModal] = useState({ isOpen: false, category: 'case' });
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(() => hasGeminiApiKey());

  // Recent customized colors
  const [recentColors, setRecentColors] = useState(['#FF6600', '#B0B0B0', '#1E40AF', '#D4AF37', '#000000', '#FFFFFF']);

  // Batch print list queue
  const [batchList, setBatchList] = useState([]);

  // Undo / Redo History Stack (strictly deduplicated & capped)
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const isHistoryActionRef = useRef(false);
  const historyIndexRef = useRef(-1);
  historyIndexRef.current = historyIndex;
  const lastSavedSnapshotRef = useRef(null);
  const canvasRef = useRef(null);

  // Pre-load local asset images for image-based index presets
  useEffect(() => {
    const assetPresets = PRESET_INDEX_STYLES.filter((s) => s.type === 'asset-image');
    const imagesMap = {};
    let loadedCount = 0;
    const total = assetPresets.length;
    if (total === 0) return;

    const onFinished = (key, img) => {
      if (img) imagesMap[key] = img;
      loadedCount++;
      if (loadedCount === total) setLoadedAssetImages({ ...imagesMap });
    };

    assetPresets.forEach((preset) => {
      const img = new Image();
      img.onload = () => onFinished(preset.src, img);
      img.onerror = () => onFinished(preset.src, null);
      img.src = preset.src;
    });
  }, []);

  // Auto-load default watch case preset photo on mount
  useEffect(() => {
    const defaultModel = PRESET_WATCH_MODELS.find((m) => m.id === 'rolex-silver');
    if (!defaultModel) return;
    let cancelled = false;
    loadImageFromSrc(defaultModel.src)
      .then((img) => {
        if (cancelled) return;
        setWatchAssembly((prev) => {
          if (prev.casePart.img || prev.selectedModelId !== 'rolex-silver') return prev;
          return {
            ...prev,
            casePart: {
              ...prev.casePart,
              name: defaultModel.name,
              img,
              imgSrc: defaultModel.src
            }
          };
        });
      })
      .catch(() => {
        // ignore missing preset
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load saved custom watch parts from IndexedDB on mount
  useEffect(() => {
    listWatchParts().then((parts) => setSavedParts(parts)).catch(() => {});
  }, []);

  // Record History State for Undo / Redo (stable empty dep array prevents idle loop)
  const saveStateToHistory = useCallback((currentLayers, currentDialSettings) => {
    if (isHistoryActionRef.current) {
      isHistoryActionRef.current = false;
      return;
    }
    const stateSnapshot = {
      layers: currentLayers.map((l) => ({
        ...l,
        img: undefined,
        imgSrc: l.img ? l.img.src : l.imgSrc
      })),
      dialSettings: { ...currentDialSettings }
    };
    const serialized = JSON.stringify(stateSnapshot);
    if (serialized === lastSavedSnapshotRef.current) {
      return;
    }
    lastSavedSnapshotRef.current = serialized;

    setHistory((prev) => {
      const newHistory = prev.slice(0, historyIndexRef.current + 1);
      const next = [...newHistory, stateSnapshot];
      if (next.length > 30) {
        next.shift();
      }
      return next;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 29));
  }, []);

  // Debounced History Saver
  useEffect(() => {
    if (isHistoryActionRef.current) {
      isHistoryActionRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      saveStateToHistory(layers, dialSettings);
    }, 400);
    return () => clearTimeout(timer);
  }, [layers, dialSettings, saveStateToHistory]);

  const undo = () => {
    if (historyIndex > 0) {
      isHistoryActionRef.current = true;
      const targetIndex = historyIndex - 1;
      const snapshot = history[targetIndex];
      restoreSnapshot(snapshot);
      setHistoryIndex(targetIndex);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      isHistoryActionRef.current = true;
      const targetIndex = historyIndex + 1;
      const snapshot = history[targetIndex];
      restoreSnapshot(snapshot);
      setHistoryIndex(targetIndex);
    }
  };

  const restoreSnapshot = async (snapshot) => {
    const serialized = JSON.stringify(snapshot);
    lastSavedSnapshotRef.current = serialized;
    isHistoryActionRef.current = true;

    const restoredLayers = await hydrateLayersImages(snapshot.layers);
    setLayers(restoredLayers);
    setDialSettings(snapshot.dialSettings);
  };

  // Keyboard Shortcuts (Ctrl+Z / Ctrl+Y)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIndex, history]);

  const availableFonts = useMemo(() => [...DEFAULT_FONTS, ...customFonts], [customFonts]);

  // Reusable dial rendering callback for print & export
  const renderDial = useCallback((ctx, cx, cy, r, s) => {
    drawDialToContext(ctx, cx, cy, r, s, {
      layers,
      dialSettings,
      customMarkerImg,
      loadedAssetImages
    });
  }, [layers, dialSettings, customMarkerImg, loadedAssetImages]);

  const handleDownloadImage = () => {
    downloadDialImage(renderDial, dialSettings);
  };

  const handleGeneratePrint = () => {
    generatePrintSheet(renderDial, dialSettings, batchList);
  };

  const handleApplyDialColor = (color) => {
    setDialSettings((prev) => ({
      ...prev,
      dialColor: color,
      transparentBg: false
    }));
    setRecentColors((prev) => {
      const filtered = prev.filter((c) => c.toUpperCase() !== color.toUpperCase());
      return [color, ...filtered].slice(0, 8);
    });
  };

  const handleApplyIndexColor = (color) => {
    setDialSettings((prev) => ({
      ...prev,
      indexColor: color
    }));
    setRecentColors((prev) => {
      const filtered = prev.filter((c) => c.toUpperCase() !== color.toUpperCase());
      return [color, ...filtered].slice(0, 8);
    });
  };

  // Apply prepared part from PartPrepModal to Watch Assembly
  const handleApplyPreparedPart = async ({ category, name, dataUrl, savedPart }) => {
    try {
      const img = await loadImageFromSrc(dataUrl);
      setWatchAssembly((prev) => {
        if (category === 'case') {
          return {
            ...prev,
            selectedModelId: 'custom',
            caseLayerOrder: 'front',
            selectedPart: 'case',
            casePart: {
              ...prev.casePart,
              name,
              img,
              imgSrc: dataUrl,
              visible: true
            }
          };
        }
        if (category === 'band') {
          return {
            ...prev,
            bandMode: 'single',
            selectedPart: 'band',
            bandPart: {
              ...prev.bandPart,
              name,
              img,
              imgSrc: dataUrl,
              visible: true
            }
          };
        }
        if (category === 'band-top') {
          return {
            ...prev,
            bandMode: 'split',
            selectedPart: 'topBand',
            topBandPart: {
              ...prev.topBandPart,
              name,
              img,
              imgSrc: dataUrl,
              visible: true
            }
          };
        }
        if (category === 'band-bottom') {
          return {
            ...prev,
            bandMode: 'split',
            selectedPart: 'bottomBand',
            bottomBandPart: {
              ...prev.bottomBandPart,
              name,
              img,
              imgSrc: dataUrl,
              visible: true
            }
          };
        }
        if (category === 'hands') {
          return {
            ...prev,
            selectedPart: 'hands',
            handsPart: {
              ...prev.handsPart,
              mode: 'custom',
              name,
              img,
              imgSrc: dataUrl,
              visible: true
            }
          };
        }
        return prev;
      });
      if (savedPart) {
        const refreshed = await listWatchParts();
        setSavedParts(refreshed);
      }
    } catch {
      // ignore decode error
    }
  };

  const handleDeleteSavedPart = async (id) => {
    await deleteWatchPart(id);
    const refreshed = await listWatchParts();
    setSavedParts(refreshed);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden text-slate-800 no-select bg-[#1a0f0d]">
      <Header
        viewMode={viewMode}
        setViewMode={setViewMode}
        downloadDialImage={handleDownloadImage}
        generatePrint={handleGeneratePrint}
        layers={layers}
        dialSettings={dialSettings}
        previewConfig={previewConfig}
        watchAssembly={watchAssembly}
        setLayers={setLayers}
        setDialSettings={setDialSettings}
        setPreviewConfig={setPreviewConfig}
        setWatchAssembly={setWatchAssembly}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        undo={undo}
        redo={redo}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        geminiConfigured={geminiConfigured}
      />

      <main className="flex flex-col lg:flex-row flex-1 overflow-hidden">
        {/* Dial Designer Sidebar + Canvas (Dial & Split modes) */}
        {viewMode !== 'watch' && (
          <>
            <aside className="w-full lg:w-[280px] bg-white border-b lg:border-b-0 lg:border-r overflow-y-auto p-3 lg:p-4 flex flex-col scrollbar-thin shrink-0 shadow-xl z-10 h-auto lg:h-full">
              <DialCanvasPanel
                canvasExpanded={canvasExpanded}
                setCanvasExpanded={setCanvasExpanded}
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
                recentColors={recentColors}
                setRecentColors={setRecentColors}
                onOpenColorExtractor={() => setExtractorModalOpen(true)}
              />

              <CompositionPanel
                compExpanded={compExpanded}
                setCompExpanded={setCompExpanded}
                layers={layers}
                setLayers={setLayers}
                selectedLayerIndex={selectedLayerIndex}
                setSelectedLayerIndex={setSelectedLayerIndex}
                availableFonts={availableFonts}
                customFonts={customFonts}
                setCustomFonts={setCustomFonts}
              />

              <IndicesPanel
                indicesExpanded={indicesExpanded}
                setIndicesExpanded={setIndicesExpanded}
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
                customMarkerImg={customMarkerImg}
                setCustomMarkerImg={setCustomMarkerImg}
                recentColors={recentColors}
                setRecentColors={setRecentColors}
              />

              <DomePanel
                domeExpanded={domeExpanded}
                setDomeExpanded={setDomeExpanded}
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
              />

              <OutputPanel
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
              />

              <PrintQueuePanel
                batchList={batchList}
                setBatchList={setBatchList}
                canvasRef={canvasRef}
                dialSettings={dialSettings}
              />
            </aside>

            <CanvasEditor
              canvasRef={canvasRef}
              layers={layers}
              setLayers={setLayers}
              selectedLayerIndex={selectedLayerIndex}
              dialSettings={dialSettings}
              customMarkerImg={customMarkerImg}
              loadedAssetImages={loadedAssetImages}
              onOpenColorExtractor={() => setExtractorModalOpen(true)}
            />
          </>
        )}

        {/* Full Watch Designer Studio (Split & Watch modes) */}
        {viewMode !== 'dial' && (
          <WatchStudio
            mode={viewMode === 'split' ? 'split' : 'watch'}
            watchAssembly={watchAssembly}
            setWatchAssembly={setWatchAssembly}
            layers={layers}
            dialSettings={dialSettings}
            customMarkerImg={customMarkerImg}
            loadedAssetImages={loadedAssetImages}
            savedParts={savedParts}
            onDeleteSavedPart={handleDeleteSavedPart}
            onOpenPartPrep={(cat) => setPartPrepModal({ isOpen: true, category: cat })}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            geminiConfigured={geminiConfigured}
          />
        )}
      </main>

      {/* Color Extractor from Image Modal */}
      <ColorExtractorModal
        isOpen={extractorModalOpen}
        onClose={() => setExtractorModalOpen(false)}
        onApplyDialColor={handleApplyDialColor}
        onApplyIndexColor={handleApplyIndexColor}
        layers={layers}
        currentDialColor={dialSettings.dialColor || '#FFFFFF'}
        currentDialSettings={dialSettings}
      />

      {/* Watch Part Upload, Cleanup & Gemini AI Extract Modal */}
      <PartPrepModal
        isOpen={partPrepModal.isOpen}
        initialCategory={partPrepModal.category}
        onClose={() => setPartPrepModal((prev) => ({ ...prev, isOpen: false }))}
        onApplyPart={handleApplyPreparedPart}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        geminiConfigured={geminiConfigured}
      />

      {/* Google Gemini API BYOK Settings Modal */}
      <AiSettingsModal
        isOpen={aiSettingsOpen}
        onClose={() => setAiSettingsOpen(false)}
        onSaved={() => setGeminiConfigured(hasGeminiApiKey())}
      />

      <footer className="bg-slate-900 text-white px-6 py-1 lg:py-1.5 flex items-center justify-between text-[8px] lg:text-[9px] font-black tracking-widest uppercase italic shrink-0 h-8">
        <div className="flex items-center gap-6">
          <span className="text-orange-500 font-bold">Engine: Modular React Vite</span>
          <span>Resolution: 300 DPI</span>
        </div>
        <span className="opacity-40 tracking-tighter italic">Studio Precision Tool © 2026</span>
      </footer>
    </div>
  );
}
