import React, { useRef } from 'react';
import {
  Eye,
  Download,
  Printer,
  Save,
  FolderOpen,
  RotateCcw,
  RotateCw,
  Watch,
  Sparkles,
  CircleDot
} from 'lucide-react';
import { saveProjectFile, loadProjectFile } from '../utils/history.js';
import brandLogoUrl from '../../assets/favicon.png';

export const Header = ({
  activeTab,
  setActiveTab,
  showQuickPreview,
  setShowQuickPreview,
  downloadDialImage,
  generatePrint,
  layers,
  dialSettings,
  previewConfig,
  setLayers,
  setDialSettings,
  setPreviewConfig,
  canUndo,
  canRedo,
  undo,
  redo,
  onOpenAiSettings,
  geminiConfigured = false
}) => {
  const fileInputRef = useRef(null);

  const handleFileLoad = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    loadProjectFile(file, ({ layers: loadedLayers, dialSettings: loadedSettings, previewConfig: loadedPreview }) => {
      setLayers(loadedLayers);
      setDialSettings(loadedSettings);
      if (loadedPreview && setPreviewConfig) setPreviewConfig(loadedPreview);
    });
    e.target.value = '';
  };

  return (
    <header className="bg-white border-b px-3 lg:px-4 py-1 flex items-center justify-between shadow-sm z-10 shrink-0 h-10 lg:h-11 gap-2">
      <div className="flex items-center gap-2 lg:gap-3 min-w-0">
        <div className="w-7 h-7 lg:w-8 lg:h-8 bg-slate-900 rounded-md flex items-center justify-center p-0.5 shadow-md shrink-0">
          <img
            src={brandLogoUrl}
            alt="Studio Lechol Zman Logo"
            className="w-full h-full object-contain"
          />
        </div>
        <h1 className="text-[11px] lg:text-xs font-bold tracking-tight text-slate-700 truncate">
          Studio Lechol Zman{' '}
          <span className="text-[9px] lg:text-[10px] text-slate-400 font-normal ml-1 uppercase tracking-widest hidden md:inline">
            Watch Designer
          </span>
        </h1>
      </div>

      {/* Clean 2-Tab Mode Switcher: DIAL | WATCH BUILDER */}
      <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('dial')}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[9px] lg:text-[10px] font-black uppercase tracking-wider transition-all ${
            activeTab === 'dial'
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
          title="Dial Designer & Quick Preview"
        >
          <CircleDot size={11} />
          <span>Dial</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          className={`flex items-center gap-1 px-2.5 py-0.5 rounded text-[9px] lg:text-[10px] font-black uppercase tracking-wider transition-all ${
            activeTab === 'builder'
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
          title="AI Watch Builder & Quick Band Try-On"
        >
          <Watch size={11} />
          <span>Watch Builder</span>
        </button>
      </div>

      <div className="flex items-center gap-1 lg:gap-1.5 shrink-0">
        {/* Undo / Redo */}
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-30 transition-all border border-slate-200"
          title="Undo (Ctrl+Z)"
        >
          <RotateCcw size={13} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-30 transition-all border border-slate-200"
          title="Redo (Ctrl+Y)"
        >
          <RotateCw size={13} />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

        {/* Save & Load JSON */}
        <button
          type="button"
          onClick={() => saveProjectFile(layers, dialSettings, previewConfig)}
          className="flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-700 px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] border shadow-sm transition-all"
          title="Save Project as JSON"
        >
          <Save size={12} className="text-orange-600" />
          <span className="hidden sm:inline">SAVE</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current.click()}
          className="flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-700 px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] border shadow-sm transition-all"
          title="Load Project JSON File"
        >
          <FolderOpen size={12} className="text-blue-600" />
          <span className="hidden sm:inline">LOAD</span>
        </button>
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept=".json"
          onChange={handleFileLoad}
        />

        <div className="h-4 w-px bg-slate-200 mx-0.5 hidden sm:block" />

        {/* Restored Quick Preview toggle (in Dial Designer mode) */}
        {activeTab === 'dial' && (
          <button
            type="button"
            onClick={() => setShowQuickPreview(!showQuickPreview)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] transition-all border ${
              showQuickPreview
                ? 'bg-orange-50 border-orange-500 text-orange-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Quick Dial-on-Watch Preview"
          >
            <Eye size={12} />
            <span className="hidden sm:inline">{showQuickPreview ? 'CLOSE' : 'PREVIEW'}</span>
          </button>
        )}

        {/* AI Settings button */}
        <button
          type="button"
          onClick={onOpenAiSettings}
          className="relative flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-700 px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] border border-slate-200 shadow-sm transition-all"
          title={geminiConfigured ? 'Gemini AI Connected (BYOK)' : 'Configure Google Gemini API Key'}
        >
          <Sparkles size={12} className="text-orange-500" />
          <span className="hidden sm:inline">AI</span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              geminiConfigured ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          />
        </button>

        {/* Download Dial Image */}
        <button
          type="button"
          onClick={downloadDialImage}
          className="flex items-center gap-1 bg-white text-slate-700 px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] border shadow-sm hover:bg-slate-50"
          title="Download High-Res Dial Image"
        >
          <Download size={12} /> {dialSettings.transparentBg ? 'PNG' : 'JPG'}
        </button>

        {/* Print Sheet */}
        <button
          type="button"
          onClick={generatePrint}
          className="flex items-center gap-1 bg-orange-600 hover:bg-orange-700 text-white px-2 py-0.5 rounded font-bold text-[9px] lg:text-[10px] shadow-md transition-colors"
          title="Generate 300 DPI Dial Print Sheet"
        >
          <Printer size={12} /> <span className="hidden sm:inline">PRINT</span>
        </button>
      </div>
    </header>
  );
};
