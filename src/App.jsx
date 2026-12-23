import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { AtelierNav } from './components/atelier/AtelierNav.jsx';
import { HomeWorkbench } from './components/atelier/HomeWorkbench.jsx';
import { WatchStoryModal } from './components/atelier/WatchStoryModal.jsx';
import { CollectingView } from './components/atelier/CollectingView.jsx';
import { AnatomyView } from './components/atelier/AnatomyView.jsx';
import { ToolsView } from './components/atelier/ToolsView.jsx';
import { AtelierStoryView } from './components/atelier/AtelierStoryView.jsx';
import { OnWatchesView } from './components/atelier/OnWatchesView.jsx';
import { ImagineView } from './components/atelier/ImagineView.jsx';
import { DialStudioView } from './components/atelier/DialStudioView.jsx';
import { SiteManagerModal } from './components/atelier/SiteManagerModal.jsx';
import { WatchBuilder } from './components/WatchBuilder.jsx';
import { ColorExtractorModal } from './components/ColorExtractorModal.jsx';
import { DEFAULT_FONTS, PRESET_INDEX_STYLES } from './constants/presets.js';
import { downloadDialImage, generatePrintSheet } from './utils/printEngine.js';
import { drawDialToContext } from './utils/dialRenderer.js';
import { hydrateLayersImages } from './utils/history.js';
import { saveWatchPart, listWatchParts, deleteWatchPart } from './utils/watchPartsDb.js';
import { hasGeminiApiKey } from './utils/aiPartExtractor.js';
import {
  getDefaultSiteContent,
  loadSiteContent,
  saveSiteContent,
  resetSiteContent,
} from './utils/siteContentStore.js';
import { resolveAtelierImage } from './data/atelierAssets.js';
import { loadImagineSeed, saveImagineSeed, DEFAULT_IMAGINE_CONTENT } from './utils/imagineUtils.js';
import { useAmbientAudio } from './hooks/useAmbientAudio.js';

export function App() {
  // Editorial Site Structure Navigation
  const [activeView, setActiveView] = useState('home');
  const [storyModalIndex, setStoryModalIndex] = useState(null);
  const [siteManagerOpen, setSiteManagerOpen] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('manage') === '1';
    } catch {
      return false;
    }
  });
  const [siteManagerInitialTab, setSiteManagerInitialTab] = useState('workbench');
  const [siteContent, setSiteContent] = useState(() => getDefaultSiteContent());
  const [cmsSaveStatus, setCmsSaveStatus] = useState('Saved locally');
  const [dialDraftName, setDialDraftName] = useState('Untitled Dial — Draft 01');
  const [imagineSeed, setImagineSeed] = useState(() => loadImagineSeed());

  useEffect(() => {
    saveImagineSeed(imagineSeed);
  }, [imagineSeed]);

  const ambientAudio = useAmbientAudio(
    siteContent.imagine?.audioUrl || DEFAULT_IMAGINE_CONTENT.audioUrl
  );

  // Existing Core Dial Designer State (UNALTERED)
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

  // Original quick watch preview state inside Dial Studio
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [previewConfig, setPreviewConfig] = useState({ x: 250, y: 345, r: 125, scale: 1.0 });
  const quickPreviewCaptureRef = useRef(null);

  // Offline Libraries (IndexedDB)
  const [customHandSets, setCustomHandSets] = useState([]);
  const [renderGallery, setRenderGallery] = useState([]);

  // Modals state
  const [extractorModalOpen, setExtractorModalOpen] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(() => hasGeminiApiKey());

  const openSiteManager = useCallback((tab = 'workbench') => {
    setSiteManagerInitialTab(tab);
    setSiteManagerOpen(true);
  }, []);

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

  // Hydrate Site Content from IndexedDB on mount
  useEffect(() => {
    loadSiteContent()
      .then((loaded) => setSiteContent(loaded))
      .catch(() => {});
  }, []);

  const handleUpdateSiteContent = useCallback((nextContent) => {
    setSiteContent(nextContent);
    setCmsSaveStatus('Saving...');
    saveSiteContent(nextContent)
      .then(() => setCmsSaveStatus('Saved locally'))
      .catch(() => setCmsSaveStatus('Save failed'));
  }, []);

  const handleResetSiteContent = useCallback(() => {
    resetSiteContent()
      .then((defaults) => {
        setSiteContent(defaults);
        setCmsSaveStatus('Reset to defaults');
      })
      .catch(() => {});
  }, []);

  const handleOpenStoryById = useCallback(
    (storyId) => {
      const stories = siteContent.watchStories || [];
      if (!stories.length) return;
      const idx = storyId ? stories.findIndex((s) => s.id === storyId) : 0;
      setStoryModalIndex(idx >= 0 ? idx : 0);
    },
    [siteContent.watchStories]
  );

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

  // Record History State for Undo / Redo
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

  // Global Keyboard Shortcuts: Ctrl+Shift+M or Ctrl+Shift+E (Site Manager), Ctrl+Z / Ctrl+Y (Undo/Redo)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        (e.key.toLowerCase() === 'm' || e.key.toLowerCase() === 'e')
      ) {
        e.preventDefault();
        setSiteManagerOpen((open) => {
          if (!open) setSiteManagerInitialTab('workbench');
          return !open;
        });
        return;
      }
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

  // Reusable dial rendering callback for print & export (UNALTERED)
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

  const isBuilderVisible = activeView === 'watch-builder' || activeView === 'strap-lab';
  const workbenchBackdropSrc =
    resolveAtelierImage(siteContent.workbench?.studioBackdrop) ||
    resolveAtelierImage('asset:bench-backdrop');

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-surface text-on-surface no-select">
      {/* Persistent opt-in ambient audio element across Imagine & Dial Studio */}
      <audio
        ref={ambientAudio.audioRef}
        src={siteContent.imagine?.audioUrl || DEFAULT_IMAGINE_CONTENT.audioUrl}
        loop
        preload="none"
        crossOrigin="anonymous"
      />
      <AtelierNav
        activeView={activeView}
        onNavigate={setActiveView}
        onOpenStories={() => handleOpenStoryById(siteContent.watchStories?.[2]?.id || siteContent.watchStories?.[0]?.id)}
        onOpenSiteManager={() => openSiteManager('workbench')}
      />

      {activeView === 'home' && (
        <HomeWorkbench
          workbench={siteContent.workbench}
          collectionBox={siteContent.collectionBox}
          watchStories={siteContent.watchStories}
          onNavigate={setActiveView}
          onOpenStoryById={handleOpenStoryById}
        />
      )}

      {activeView === 'collecting' && (
        <CollectingView
          collecting={siteContent.collecting}
          onNavigate={setActiveView}
          onOpenStories={() => handleOpenStoryById(siteContent.watchStories?.[2]?.id || siteContent.watchStories?.[0]?.id)}
        />
      )}

      {activeView === 'anatomy' && (
        <AnatomyView
          anatomy={siteContent.anatomy}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'tools' && (
        <ToolsView
          tools={siteContent.tools}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'atelier' && (
        <AtelierStoryView
          atelierStory={siteContent.atelierStory}
          onNavigate={setActiveView}
          onOpenStories={() => handleOpenStoryById(siteContent.watchStories?.[2]?.id || siteContent.watchStories?.[0]?.id)}
        />
      )}

      {activeView === 'on-watches' && (
        <OnWatchesView
          onWatches={siteContent.onWatches}
          onNavigate={setActiveView}
        />
      )}

      {activeView === 'imagine' && (
        <ImagineView
          imagine={siteContent.imagine}
          seed={imagineSeed}
          onChangeSeed={setImagineSeed}
          audio={ambientAudio}
          onBringToDialStudio={() => setActiveView('dial-studio')}
        />
      )}

      {/* Keep Dial Studio mounted so canvas ref, layers & quickPreviewCaptureRef stay warm */}
      <DialStudioView
        isVisible={activeView === 'dial-studio'}
        draftName={dialDraftName}
        setDraftName={setDialDraftName}
        canvasRef={canvasRef}
        layers={layers}
        setLayers={setLayers}
        selectedLayerIndex={selectedLayerIndex}
        setSelectedLayerIndex={setSelectedLayerIndex}
        availableFonts={availableFonts}
        customFonts={customFonts}
        setCustomFonts={setCustomFonts}
        dialSettings={dialSettings}
        setDialSettings={setDialSettings}
        customMarkerImg={customMarkerImg}
        setCustomMarkerImg={setCustomMarkerImg}
        loadedAssetImages={loadedAssetImages}
        recentColors={recentColors}
        setRecentColors={setRecentColors}
        batchList={batchList}
        setBatchList={setBatchList}
        previewPhoto={previewPhoto}
        setPreviewPhoto={setPreviewPhoto}
        previewConfig={previewConfig}
        setPreviewConfig={setPreviewConfig}
        customHandSets={customHandSets}
        onRegisterCapture={(fn) => {
          quickPreviewCaptureRef.current = fn;
        }}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        undo={undo}
        redo={redo}
        downloadDialImage={handleDownloadImage}
        generatePrint={handleGeneratePrint}
        onOpenColorExtractor={() => setExtractorModalOpen(true)}
        onNavigate={setActiveView}
        workbenchBackdropSrc={workbenchBackdropSrc}
        imagineSeed={imagineSeed}
        imagineGallery={siteContent.imagine?.galleryItems || DEFAULT_IMAGINE_CONTENT.galleryItems}
        ambientAudio={ambientAudio}
      />

      {/* Keep Watch Builder / Strap Lab mounted so slots & stage renders stay warm */}
      <WatchBuilder
        isVisible={isBuilderVisible}
        activeMode={activeView === 'strap-lab' ? 'band-swap' : 'full'}
        onNavigate={setActiveView}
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
        onOpenAiSettings={() => openSiteManager('ai-api')}
        geminiConfigured={geminiConfigured}
        onCaptureQuickPreview={() => quickPreviewCaptureRef.current?.() || null}
        workbenchBackdropSrc={workbenchBackdropSrc}
      />

      {/* Watch Story Modal */}
      <WatchStoryModal
        isOpen={storyModalIndex !== null}
        stories={siteContent.watchStories}
        storyIndex={storyModalIndex ?? 0}
        onChangeIndex={setStoryModalIndex}
        onClose={() => setStoryModalIndex(null)}
        onNavigate={setActiveView}
      />

      {/* Dynamic Site Manager CMS Modal (Ctrl+Shift+M / double-click BeSimcha logo / ?manage=1) */}
      <SiteManagerModal
        isOpen={siteManagerOpen}
        content={siteContent}
        saveStatus={cmsSaveStatus}
        initialTab={siteManagerInitialTab}
        onUpdate={handleUpdateSiteContent}
        onResetDefaults={handleResetSiteContent}
        onGeminiConfigChanged={() => setGeminiConfigured(hasGeminiApiKey())}
        onClose={() => setSiteManagerOpen(false)}
      />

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
    </div>
  );
}
