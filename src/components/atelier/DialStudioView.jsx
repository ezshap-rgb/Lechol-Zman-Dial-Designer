import React, { useState, useRef } from 'react';
import { CanvasEditor } from '../CanvasEditor.jsx';
import { WatchPreview } from '../WatchPreview.jsx';
import { DialCanvasPanel } from '../Sidebar/DialCanvasPanel.jsx';
import { CompositionPanel } from '../Sidebar/CompositionPanel.jsx';
import { IndicesPanel } from '../Sidebar/IndicesPanel.jsx';
import { DomePanel } from '../Sidebar/DomePanel.jsx';
import { OutputPanel } from '../Sidebar/OutputPanel.jsx';
import { PrintQueuePanel } from '../Sidebar/PrintQueuePanel.jsx';
import { saveProjectFile, loadProjectFile } from '../../utils/history.js';
import { resolveAtelierImage } from '../../data/atelierAssets.js';

const INSPECTOR_TABS = [
  { id: 'base', label: 'Base' },
  { id: 'indices', label: 'Indices' },
  { id: 'details', label: 'Details' },
  { id: 'dome', label: 'Dome' },
  { id: 'preview', label: 'Preview' },
];

export const DialStudioView = ({
  isVisible,
  draftName,
  setDraftName,
  canvasRef,
  layers,
  setLayers,
  selectedLayerIndex,
  setSelectedLayerIndex,
  availableFonts,
  customFonts,
  setCustomFonts,
  dialSettings,
  setDialSettings,
  customMarkerImg,
  setCustomMarkerImg,
  loadedAssetImages,
  recentColors,
  setRecentColors,
  batchList,
  setBatchList,
  previewPhoto,
  setPreviewPhoto,
  previewConfig,
  setPreviewConfig,
  customHandSets,
  onRegisterCapture,
  canUndo,
  canRedo,
  undo,
  redo,
  downloadDialImage,
  generatePrint,
  onOpenColorExtractor,
  onNavigate,
  workbenchBackdropSrc = '',
  imagineSeed = null,
  imagineGallery = [],
  ambientAudio = null,
}) => {
  const [inspectorTab, setInspectorTab] = useState('base');
  const [previewModelName, setPreviewModelName] = useState('Rolex Silver');
  const pipCanvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleFileLoad = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadProjectFile(file, ({ layers: loadedLayers, dialSettings: loadedSettings, previewConfig: loadedPreview }) => {
      setLayers(loadedLayers);
      setDialSettings(loadedSettings);
      if (loadedPreview && setPreviewConfig) setPreviewConfig(loadedPreview);
    });
    e.target.value = '';
  };

  return (
    <div className={`flex-1 min-h-0 flex flex-col ${isVisible ? '' : 'hidden'}`}>
      {/* STUDIO SUB-HEADER / ACTION BAR */}
      <div className="shrink-0 h-11 bg-walnut border-b border-outline-variant/60 px-gutter-md md:px-page-margin flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            aria-label="Dial Draft Name"
            className="bg-transparent border-0 border-b border-transparent hover:border-outline-variant focus:border-burnished-brass focus:ring-0 px-0 py-0.5 font-headline text-title-md text-parchment w-44 sm:w-64 outline-none transition-colors duration-state-change"
          />
          <span className="hidden md:inline-block font-mono text-mono-sm text-sand tracking-wider">
            STUDIO · {dialSettings.diameterMm || 42}MM
          </span>
          {((imagineSeed?.words?.length > 0) || (imagineSeed?.imageIds?.length > 0)) && (
            <button
              type="button"
              onClick={() => onNavigate('imagine')}
              title="Open Imagine creative seed"
              className="hidden lg:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-espresso/80 border border-outline-variant/70 hover:border-burnished-brass/70 transition-colors max-w-[300px]"
            >
              <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase shrink-0">
                Seed
              </span>
              {imagineSeed?.words?.length > 0 && (
                <span className="font-body text-[11.5px] text-parchment/90 truncate">
                  {imagineSeed.words.slice(0, 2).join(' · ')}
                  {imagineSeed.words.length > 2 ? ` +${imagineSeed.words.length - 2}` : ''}
                </span>
              )}
              {(imagineSeed?.imageIds || []).slice(0, 2).map((id) => {
                const match = imagineGallery.find((g) => g.id === id);
                const src = match ? resolveAtelierImage(match.imageUrl) : '';
                return src ? (
                  <img
                    key={id}
                    src={src}
                    alt={match.label || match.title}
                    className="w-4 h-4 rounded-xs object-cover border border-burnished-brass/50 shrink-0"
                  />
                ) : null;
              })}
            </button>
          )}
          {ambientAudio?.isPlaying && (
            <button
              type="button"
              onClick={() => ambientAudio.togglePlay()}
              title="Pause ambient Bach Prelude"
              className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-espresso/70 border border-burnished-brass/40 text-burnished-brass hover:text-brass-soft font-mono text-[10px] shrink-0"
            >
              ♪ Playing
            </button>
          )}
        </div>

        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          <div className="hidden sm:flex items-center gap-gutter-xs">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              className="px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 disabled:opacity-30 transition-colors inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[15px]">undo</span>
              <span className="hidden xl:inline">Undo</span>
            </button>
            <span className="text-outline-variant select-none" aria-hidden="true">/</span>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              className="px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 disabled:opacity-30 transition-colors inline-flex items-center gap-1"
            >
              <span className="hidden xl:inline">Redo</span>
              <span className="material-symbols-outlined text-[15px]">redo</span>
            </button>
          </div>

          <span className="hidden sm:inline text-outline-variant select-none" aria-hidden="true">·</span>

          <button
            type="button"
            onClick={() => saveProjectFile(layers, dialSettings, previewConfig)}
            className="hidden sm:inline-block px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors"
            title="Save Project JSON"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="hidden sm:inline-block px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors"
            title="Load Project JSON"
          >
            Load
          </button>
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".json"
            onChange={handleFileLoad}
          />

          <button
            type="button"
            onClick={downloadDialImage}
            className="px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors whitespace-nowrap"
            title="Export High-Res Dial Image"
          >
            Export {dialSettings.transparentBg ? 'PNG' : 'JPG'}
          </button>

          <button
            type="button"
            onClick={generatePrint}
            className="hidden md:inline-block px-gutter-sm py-1 rounded-sm font-label text-label-sm text-sand hover:text-parchment hover:bg-surface-container-high/50 transition-colors whitespace-nowrap"
            title="Generate 300 DPI Print Sheet"
          >
            Print 300 DPI
          </button>

          <button
            type="button"
            onClick={() => onNavigate('watch-builder')}
            className="ml-gutter-xs px-gutter-md py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass font-label text-label-sm hover:bg-brass-soft transition-colors whitespace-nowrap"
          >
            Send to Watch Builder →
          </button>
        </div>
      </div>

      {/* MAIN WORKSPACE: TWO-COLUMN BENCH SPLIT */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* LEFT COLUMN (~66%): DRAFT BENCH CANVAS */}
        <CanvasEditor
          canvasRef={canvasRef}
          layers={layers}
          setLayers={setLayers}
          selectedLayerIndex={selectedLayerIndex}
          dialSettings={dialSettings}
          customMarkerImg={customMarkerImg}
          loadedAssetImages={loadedAssetImages}
          onOpenColorExtractor={onOpenColorExtractor}
          onOpenPreviewTab={() => setInspectorTab('preview')}
          pipCanvasRef={pipCanvasRef}
          previewModelName={previewModelName}
          workbenchBackdropSrc={workbenchBackdropSrc}
        />

        {/* RIGHT COLUMN (~34%): CONTROL INSPECTOR */}
        <aside
          aria-label="Dial Control Inspector"
          className="w-full lg:w-[34%] bg-walnut border-t lg:border-t-0 lg:border-l border-outline-variant/60 flex flex-col min-h-0 max-h-[46vh] lg:max-h-full"
        >
          <div role="tablist" aria-label="Inspector Tabs" className="shrink-0 grid grid-cols-5 border-b border-outline-variant/60 bg-espresso/40">
            {INSPECTOR_TABS.map((t) => {
              const active = inspectorTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInspectorTab(t.id)}
                  className={`py-3 font-label text-label-sm border-b-2 transition-colors duration-state-change ${
                    active
                      ? 'text-burnished-brass border-burnished-brass'
                      : 'text-sand hover:text-parchment border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg">
            {inspectorTab === 'base' && (
              <div className="flex flex-col gap-gutter-lg">
                <DialCanvasPanel
                  embedded
                  canvasExpanded
                  setCanvasExpanded={() => {}}
                  dialSettings={dialSettings}
                  setDialSettings={setDialSettings}
                  recentColors={recentColors}
                  setRecentColors={setRecentColors}
                  onOpenColorExtractor={onOpenColorExtractor}
                />
                <OutputPanel
                  embedded
                  dialSettings={dialSettings}
                  setDialSettings={setDialSettings}
                />
                <PrintQueuePanel
                  batchList={batchList}
                  setBatchList={setBatchList}
                  canvasRef={canvasRef}
                  dialSettings={dialSettings}
                />
              </div>
            )}

            {inspectorTab === 'indices' && (
              <IndicesPanel
                embedded
                indicesExpanded
                setIndicesExpanded={() => {}}
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
                customMarkerImg={customMarkerImg}
                setCustomMarkerImg={setCustomMarkerImg}
                recentColors={recentColors}
                setRecentColors={setRecentColors}
              />
            )}

            {inspectorTab === 'details' && (
              <CompositionPanel
                embedded
                compExpanded
                setCompExpanded={() => {}}
                layers={layers}
                setLayers={setLayers}
                selectedLayerIndex={selectedLayerIndex}
                setSelectedLayerIndex={setSelectedLayerIndex}
                availableFonts={availableFonts}
                customFonts={customFonts}
                setCustomFonts={setCustomFonts}
              />
            )}

            {inspectorTab === 'dome' && (
              <DomePanel
                embedded
                domeExpanded
                setDomeExpanded={() => {}}
                dialSettings={dialSettings}
                setDialSettings={setDialSettings}
              />
            )}

            {/* Always keep WatchPreview mounted so onRegisterCapture stays active */}
            <WatchPreview
              embedded
              showPreview={inspectorTab === 'preview'}
              previewPhoto={previewPhoto}
              setPreviewPhoto={setPreviewPhoto}
              previewConfig={previewConfig}
              setPreviewConfig={setPreviewConfig}
              layers={layers}
              dialSettings={dialSettings}
              customMarkerImg={customMarkerImg}
              loadedAssetImages={loadedAssetImages}
              customHandSets={customHandSets}
              onRegisterCapture={onRegisterCapture}
              pipCanvasRef={pipCanvasRef}
              onModelNameChange={setPreviewModelName}
            />
          </div>
        </aside>
      </main>
    </div>
  );
};
