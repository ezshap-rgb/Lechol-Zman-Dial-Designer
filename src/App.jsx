import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { Header } from './components/Header.jsx';
import { CanvasEditor } from './components/CanvasEditor.jsx';
import { WatchPreview } from './components/WatchPreview.jsx';
import { WatchBuilder } from './components/WatchBuilder.jsx';
import { DialCanvasPanel } from './components/Sidebar/DialCanvasPanel.jsx';
import { CompositionPanel } from './components/Sidebar/CompositionPanel.jsx';
import { IndicesPanel } from './components/Sidebar/IndicesPanel.jsx';
import { DomePanel } from './components/Sidebar/DomePanel.jsx';
import { OutputPanel } from './components/Sidebar/OutputPanel.jsx';
import { PrintQueuePanel } from './components/Sidebar/PrintQueuePanel.jsx';
import { ColorExtractorModal } from './components/ColorExtractorModal.jsx';
import { AiSettingsModal } from './components/AiSettingsModal.jsx';
import { DEFAULT_FONTS, PRESET_INDEX_STYLES } from './constants/presets.js';
import { downloadDialImage, generatePrintSheet } from './utils/printEngine.js';
import { drawDialToContext } from './utils/dialRenderer.js';
import { hydrateLayersImages } from './utils/history.js';
import { saveWatchPart, listWatchParts, deleteWatchPart } from './utils/watchPartsDb.js';
import { hasGeminiApiKey } from './utils/aiPartExtractor.js';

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

  // Top-level workspace tab: 'dial' | 'builder'
  const [activeTab, setActiveTab] = useState('dial');

  // Original quick watch preview drawer inside Dial Designer
  const [showQuickPreview, setShowQuickPreview] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [previewConfig, setPreviewConfig] = useState({ x: 250, y: 345, r: 125, scale: 1.0 });
  const quickPreviewCaptureRef = useRef(null);

  // Offline Libraries (IndexedDB)
  const [customHandSets, setCustomHandSets] = useState([]);
  const [renderGallery, setRenderGallery] = useState([]);

  // Sidebar collapse states
  const [canvasExpanded, setCanvasExpanded] = useState(false);
  const [compExpanded, setCompExpanded] = useState(false);
  const [indicesExpanded, setIndicesExpanded] = useState(false);
  const [domeExpanded, setDomeExpanded] = useState(false);

  // Modals state
  const [extractorModalOpen, setExtractorModalOpen] = useState(false);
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

  // Load saved custom live hand sets & watch renders from IndexedDB on mount
  useEffect(() => {
    listWatchParts('live-hands')
      .then((parts) => setCustomHandSets(parts))
      .catch(() => {});
    listWatchParts('watch-render')
      .then((parts) => setRenderGallery(parts))
      .catch(() => {});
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

  // IndexedDB handlers for cloned Live Hands & Watch Comparison Strip
  const handleSaveCustomHandSet = useCallback(async (handDef, sourceDataUrl = '') => {
    const saved = await saveWatchPart({
      name: handDef.name || 'Cloned Hands',
      category: 'live-hands',
      dataUrl: sourceDataUrl,
      meta: handDef
    });
    const refreshed = await listWatchParts('live-hands');
    setCustomHandSets(refreshed);
    return saved;
  }, []);

  const handleDeleteCustomHandSet = useCallback(async (id) => {
    await deleteWatchPart(id);
    const refreshed = await listWatchParts('live-hands');
    setCustomHandSets(refreshed);
  }, []);

  const handleAddRender = useCallback(async ({ name, dataUrl }) => {
    const saved = await saveWatchPart({
      name: name || 'Watch Render',
      category: 'watch-render',
      dataUrl
    });
    const refreshed = await listWatchParts('watch-render');
    setRenderGallery(refreshed);
    return saved;
  }, []);

  const handleDeleteRender = useCallback(async (id) => {
    await deleteWatchPart(id);
    const refreshed = await listWatchParts('watch-render');
    setRenderGallery(refreshed);
  }, []);

  return (
    <div className="flex flex-col h-screen overflow-hidden text-slate-800 no-select bg-[#1a0f0d]">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        showQuickPreview={showQuickPreview}
        setShowQuickPreview={setShowQuickPreview}
        downloadDialImage={handleDownloadImage}
        generatePrint={handleGeneratePrint}
        layers={layers}
        dialSettings={dialSettings}
        previewConfig={previewConfig}
        setLayers={setLayers}
        setDialSettings={setDialSettings}
        setPreviewConfig={setPreviewConfig}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        undo={undo}
        redo={redo}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        geminiConfigured={geminiConfigured}
      />

      <main className="flex flex-col lg:flex-row flex-1 overflow-hidden">
        {activeTab === 'dial' ? (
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

            <WatchPreview
              showPreview={showQuickPreview}
              previewPhoto={previewPhoto}
              setPreviewPhoto={setPreviewPhoto}
              previewConfig={previewConfig}
              setPreviewConfig={setPreviewConfig}
              layers={layers}
              dialSettings={dialSettings}
              customMarkerImg={customMarkerImg}
              loadedAssetImages={loadedAssetImages}
              customHandSets={customHandSets}
              onRegisterCapture={(fn) => {
                quickPreviewCaptureRef.current = fn;
              }}
            />
          </>
        ) : (
          <WatchBuilder
            layers={layers}
            dialSettings={dialSettings}
            customMarkerImg={customMarkerImg}
            loadedAssetImages={loadedAssetImages}
            customHandSets={customHandSets}
            onSaveCustomHandSet={handleSaveCustomHandSet}
            onDeleteCustomHandSet={handleDeleteCustomHandSet}
            renderGallery={renderGallery}
            onAddRender={handleAddRender}
            onDeleteRender={handleDeleteRender}
            onOpenAiSettings={() => setAiSettingsOpen(true)}
            geminiConfigured={geminiConfigured}
            onCaptureQuickPreview={() => quickPreviewCaptureRef.current?.() || null}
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
