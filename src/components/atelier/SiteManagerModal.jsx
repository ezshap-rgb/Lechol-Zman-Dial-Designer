import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Key,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Trash2,
  ShieldCheck,
  Check,
  Music,
  ListMusic,
  Plus,
  ArrowUp,
  ArrowDown,
  Upload,
} from 'lucide-react';
import { resolveAtelierImage, BESIMCHA_LOGO_SRC } from '../../data/atelierAssets.js';
import { WatchClassChart } from './WatchClassChart.jsx';
import {
  compressImageToDataUrl,
  exportSiteContentJson,
  parseImportedSiteContent,
  hashPasscode,
  verifyManagerPasscode,
  isManagerSessionUnlocked,
  setManagerSessionUnlocked,
} from '../../utils/siteContentStore.js';
import {
  GEMINI_IMAGE_MODELS,
  DEFAULT_GEMINI_MODEL,
  getGeminiConfig,
  saveGeminiConfig,
  clearGeminiConfig,
  testGeminiConnection,
} from '../../utils/aiPartExtractor.js';
import { DEFAULT_IMAGINE_CONTENT, DEFAULT_AUDIO_CONTENT } from '../../utils/imagineUtils.js';

const CUSTOM_MODEL_VALUE = '__custom__';

const TABS = [
  { id: 'workbench', label: 'Featured Workbench' },
  { id: 'collection', label: 'Collector Box' },
  { id: 'stories', label: 'Watch Stories' },
  { id: 'anatomy', label: 'Anatomy' },
  { id: 'tools', label: 'Tools' },
  { id: 'collecting', label: 'Collecting' },
  { id: 'watch-classes', label: 'Watch Classes' },
  { id: 'atelier', label: 'The Atelier' },
  { id: 'on-watches', label: 'On Watches' },
  { id: 'imagine', label: 'Imagine' },
  { id: 'audio', label: 'Audio & Playlists' },
  { id: 'ai-api', label: 'AI & API Key' },
];

const inputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none';
const monoInputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-mono text-mono-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none';
const textareaCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none resize-y';
const labelCls = 'block font-mono text-[11px] text-sand tracking-wider uppercase mb-1';
const btnSmallCls =
  'px-2.5 py-1 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass text-sand hover:text-parchment font-label text-label-sm transition-colors duration-state-change whitespace-nowrap';

const ImageUploader = ({ label, value, onChange, onPasteRequest, isPasteTarget }) => {
  const fileRef = useRef(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      onChange(dataUrl);
    } catch {
      // ignore read failure
    }
    e.target.value = '';
  };

  return (
    <div
      className={`p-2 rounded-sm border bg-espresso/60 flex items-center gap-3 ${
        isPasteTarget ? 'border-burnished-brass' : 'border-outline-variant/70'
      }`}
    >
      <div className="w-16 h-12 rounded-xs bg-espresso border border-outline-variant/60 overflow-hidden flex items-center justify-center shrink-0">
        {value ? (
          <img
            src={resolveAtelierImage(value)}
            alt={label}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-mono text-[10px] text-sand/50">None</span>
        )}
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="font-mono text-[10px] text-sand truncate uppercase">{label}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => fileRef.current?.click()} className={btnSmallCls}>
            Upload
          </button>
          {onPasteRequest && (
            <button
              type="button"
              onClick={onPasteRequest}
              className={`${btnSmallCls} ${isPasteTarget ? 'border-burnished-brass text-burnished-brass' : ''}`}
            >
              {isPasteTarget ? 'Press Ctrl+V…' : 'Paste Target'}
            </button>
          )}
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-2 py-1 text-sand/70 hover:text-parchment font-mono text-[10px]"
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
};

export const SiteManagerModal = ({
  isOpen,
  content,
  saveStatus = 'Saved locally',
  initialTab = 'workbench',
  onUpdate,
  onResetDefaults,
  onGeminiConfigChanged,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState('workbench');
  const [selectedFeatIdx, setSelectedFeatIdx] = useState(0);
  const [selectedBoxIdx, setSelectedBoxIdx] = useState(0);
  const [selectedStoryIdx, setSelectedStoryIdx] = useState(0);
  const [selectedAnatIdx, setSelectedAnatIdx] = useState(0);
  const [selectedToolIdx, setSelectedToolIdx] = useState(0);
  const [selectedLensIdx, setSelectedLensIdx] = useState(0);
  const [imagineSubTab, setImagineSubTab] = useState('gallery'); // 'gallery' | 'words' | 'prompts'
  const [selectedSparkCatIdx, setSelectedSparkCatIdx] = useState(0);
  const [newSparkWord, setNewSparkWord] = useState('');
  const [newSparkCat, setNewSparkCat] = useState({ heading: '', label: '', question: '' });
  const [newSparkImg, setNewSparkImg] = useState({
    title: '',
    label: '',
    aphorism: '',
    imageUrl: '',
    type: 'representative',
    tags: '',
  });
  const [pasteTarget, setPasteTarget] = useState(null);
  const [notice, setNotice] = useState('');

  // Audio & Playlists manager state
  const [selectedPlaylistIdx, setSelectedPlaylistIdx] = useState(0);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newTrackForm, setNewTrackForm] = useState({
    title: '',
    artist: '',
    url: '',
    fileName: '',
    fileSize: 0,
  });
  const audioFileInputRef = useRef(null);

  // Owner passcode lock state
  const [unlocked, setUnlocked] = useState(() => isManagerSessionUnlocked());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [changingPasscode, setChangingPasscode] = useState(false);
  const [showPublishGuide, setShowPublishGuide] = useState(true);
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');

  // Gemini API Key settings state (localStorage only — never exported in atelierContent.json)
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_GEMINI_MODEL);
  const [customModel, setCustomModel] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const importRef = useRef(null);

  const showNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  };

  const hydrateGeminiForm = () => {
    const cfg = getGeminiConfig();
    setApiKey(cfg.apiKey || '');
    const isKnown = GEMINI_IMAGE_MODELS.some((m) => m.id === cfg.model);
    if (isKnown) {
      setSelectedModel(cfg.model);
      setCustomModel('');
    } else {
      setSelectedModel(CUSTOM_MODEL_VALUE);
      setCustomModel(cfg.model || '');
    }
    setShowKey(false);
    setTestResult(null);
    setIsTesting(false);
  };

  useEffect(() => {
    if (isOpen) {
      setUnlocked(isManagerSessionUnlocked());
      setPasscodeInput('');
      setPasscodeError('');
      hydrateGeminiForm();
      setActiveTab(initialTab || 'workbench');
    }
  }, [isOpen, initialTab]);

  const handleUnlockSubmit = async (e) => {
    e.preventDefault();
    setPasscodeError('');
    const storedHash = content?.managerLock?.passcodeHash || '';
    const ok = await verifyManagerPasscode(passcodeInput, storedHash);
    if (ok) {
      setManagerSessionUnlocked(true);
      setUnlocked(true);
      setPasscodeInput('');
    } else {
      setPasscodeError('Incorrect passcode. Please try again.');
    }
  };

  const handleLockNow = () => {
    setManagerSessionUnlocked(false);
    setUnlocked(false);
    setChangingPasscode(false);
    setPasscodeInput('');
    setPasscodeError('');
    setShowKey(false);
    setTestResult(null);
  };

  const handleTestGemini = async () => {
    setIsTesting(true);
    setTestResult(null);
    const result = await testGeminiConnection(apiKey);
    setTestResult(result);
    setIsTesting(false);
  };

  const handleSaveGemini = () => {
    const resolvedModel =
      selectedModel === CUSTOM_MODEL_VALUE
        ? customModel.trim() || DEFAULT_GEMINI_MODEL
        : selectedModel;
    saveGeminiConfig({ apiKey, model: resolvedModel });
    onGeminiConfigChanged?.();
    showNotice('AI API settings saved in this browser only.');
  };

  const handleClearGemini = () => {
    clearGeminiConfig();
    setApiKey('');
    setSelectedModel(DEFAULT_GEMINI_MODEL);
    setCustomModel('');
    setShowKey(false);
    setTestResult(null);
    onGeminiConfigChanged?.();
    showNotice('Gemini API key cleared from this browser.');
  };

  const handleSaveNewPasscode = async (e) => {
    e.preventDefault();
    const trimmed = newPasscode.trim();
    if (trimmed.length < 4) {
      showNotice('Passcode must be at least 4 characters.');
      return;
    }
    if (trimmed !== confirmPasscode.trim()) {
      showNotice('Passcodes do not match.');
      return;
    }
    const newHash = await hashPasscode(trimmed);
    patch((d) => {
      if (!d.managerLock) d.managerLock = {};
      d.managerLock.passcodeHash = newHash;
    });
    setNewPasscode('');
    setConfirmPasscode('');
    setChangingPasscode(false);
    showNotice('Passcode updated. Export atelierContent.json to publish it.');
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !pasteTarget) return;
    const onPaste = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type?.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            const dataUrl = await compressImageToDataUrl(file);
            pasteTarget.apply(dataUrl);
            showNotice('Image pasted and saved locally.');
            setPasteTarget(null);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isOpen, pasteTarget]);

  if (!isOpen || !content) return null;

  if (!unlocked) {
    return (
      <div
        className="fixed inset-0 z-[70] bg-espresso/85 backdrop-blur-md flex items-center justify-center p-gutter-md"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <form
          onSubmit={handleUnlockSubmit}
          role="dialog"
          aria-modal="true"
          aria-label="Site Manager Owner Lock"
          className="w-full max-w-md bg-walnut border border-burnished-brass/40 rounded-md p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-[10px] text-burnished-brass tracking-widest uppercase">
                Owner Access Only
              </span>
              <h2 className="font-display text-headline-sm text-parchment leading-tight">
                Atelier Site Manager
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Site Manager lock"
              className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>

          <p className="font-body text-body-sm text-sand leading-relaxed">
            Enter your manager passcode to edit featured watches, collector box pieces, editorial pages, and AI API key settings.
          </p>

          <div>
            <label htmlFor="sm-passcode-input" className={labelCls}>
              Manager Passcode
            </label>
            <input
              id="sm-passcode-input"
              type="password"
              autoFocus
              value={passcodeInput}
              onChange={(e) => {
                setPasscodeInput(e.target.value);
                if (passcodeError) setPasscodeError('');
              }}
              placeholder="Enter passcode..."
              className={inputCls}
            />
            {passcodeError && (
              <p className="mt-1.5 font-mono text-[11px] text-rose-300">{passcodeError}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={btnSmallCls}>
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm transition-colors duration-state-change"
            >
              Unlock
            </button>
          </div>
        </form>
      </div>
    );
  }

  const patch = (updater) => {
    const next = JSON.parse(JSON.stringify(content));
    updater(next);
    onUpdate?.(next);
  };

  const handleImportJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseImportedSiteContent(file);
      onUpdate?.(parsed);
      showNotice('Imported atelierContent.json successfully.');
    } catch (err) {
      showNotice(err.message || 'Could not import JSON.');
    }
    e.target.value = '';
  };

  const handleReset = () => {
    if (window.confirm('Reset all site content and uploaded editorial photos back to built-in defaults?')) {
      onResetDefaults?.();
      showNotice('Reset to built-in defaults.');
    }
  };

  const getClickPercent = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(2, Math.min(98, ((e.clientY - rect.top) / rect.height) * 100));
    return { left: `${Math.round(x)}%`, top: `${Math.round(y)}%` };
  };

  // Safe indices
  const wbScenes = content.workbench.scenes || [];
  const wbWatches = content.workbench.featuredWatches || [];
  const safeFeatIdx = Math.min(selectedFeatIdx, Math.max(0, wbWatches.length - 1));
  const currentFeat = wbWatches[safeFeatIdx];

  const boxWatches = content.collectionBox.watches || [];
  const safeBoxIdx = Math.min(selectedBoxIdx, Math.max(0, boxWatches.length - 1));
  const currentBoxWatch = boxWatches[safeBoxIdx];

  const stories = content.watchStories || [];
  const safeStoryIdx = Math.min(selectedStoryIdx, Math.max(0, stories.length - 1));
  const currentStory = stories[safeStoryIdx];

  const anatEls = content.anatomy.elements || [];
  const safeAnatIdx = Math.min(selectedAnatIdx, Math.max(0, anatEls.length - 1));
  const currentAnatEl = anatEls[safeAnatIdx];

  const toolItems = content.tools?.items || [];
  const safeToolIdx = Math.min(selectedToolIdx, Math.max(0, toolItems.length - 1));
  const currentTool = toolItems[safeToolIdx];

  const lenses = content.collecting.lenses || [];
  const safeLensIdx = Math.min(selectedLensIdx, Math.max(0, lenses.length - 1));
  const currentLens = lenses[safeLensIdx];

  return (
    <div
      className="fixed inset-0 z-[70] bg-espresso/85 backdrop-blur-md flex items-center justify-center p-gutter-md md:p-gutter-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atelier Site Manager"
        className="w-full max-w-6xl h-[88vh] bg-walnut border border-burnished-brass/40 rounded-md overflow-hidden flex flex-col"
      >
        {/* Modal Top Header */}
        <header className="shrink-0 px-gutter-lg py-3 bg-espresso/80 border-b border-outline-variant/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-full border border-burnished-brass/70 bg-walnut p-1 flex items-center justify-center shrink-0">
              <img
                src={BESIMCHA_LOGO_SRC}
                alt="BeSimcha"
                className="w-full h-full object-contain select-none"
              />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-headline-sm text-parchment leading-tight">
                Atelier Site Manager
              </h2>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
                  ● {saveStatus}
                </span>
                {notice && (
                  <span className="font-mono text-[10px] text-parchment/90">· {notice}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => importRef.current?.click()} className={btnSmallCls}>
              Import JSON
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportJson}
            />
            <button
              type="button"
              onClick={() => {
                exportSiteContentJson(content);
                setShowPublishGuide(true);
                showNotice('Exported atelierContent.json — replace src/data/atelierContent.json and run npm run build.');
              }}
              className="px-3 py-1 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm transition-colors duration-state-change whitespace-nowrap"
            >
              Export atelierContent.json
            </button>
            <button
              type="button"
              onClick={() => setShowPublishGuide((v) => !v)}
              aria-expanded={showPublishGuide}
              className={`${btnSmallCls} ${showPublishGuide ? 'border-burnished-brass text-burnished-brass' : ''}`}
            >
              Publish Guide
            </button>
            <button type="button" onClick={handleReset} className={btnSmallCls}>
              Reset Defaults
            </button>
            <button
              type="button"
              onClick={() => setChangingPasscode((v) => !v)}
              className={btnSmallCls}
            >
              Passcode
            </button>
            <button
              type="button"
              onClick={handleLockNow}
              className={btnSmallCls}
              title="Lock Site Manager"
            >
              Lock
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Site Manager"
              className="ml-1 w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>
        </header>

        {showPublishGuide && (
          <div className="shrink-0 px-gutter-lg py-2.5 bg-espresso/90 border-b border-outline-variant/60 flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase">
                Publishing &amp; Backup Instructions
              </span>
              <p className="font-body text-body-sm text-parchment/90 leading-relaxed">
                Edits here are saved locally in this browser only. To publish your edits permanently for all visitors, click{' '}
                <strong className="font-medium text-parchment">Export atelierContent.json</strong>, replace{' '}
                <code className="font-mono text-[11px] bg-walnut border border-outline-variant/60 px-1.5 py-0.5 rounded-xs text-brass-soft">
                  src/data/atelierContent.json
                </code>{' '}
                with that downloaded file, and run{' '}
                <code className="font-mono text-[11px] bg-walnut border border-outline-variant/60 px-1.5 py-0.5 rounded-xs text-brass-soft">
                  npm run build
                </code>
                . Use <strong className="font-medium text-parchment">Import JSON</strong> to restore a backup or transfer edits to another browser.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPublishGuide(false)}
              className={btnSmallCls}
              aria-label="Hide publishing instructions"
            >
              Hide
            </button>
          </div>
        )}

        {changingPasscode && (
          <form
            onSubmit={handleSaveNewPasscode}
            className="shrink-0 px-gutter-lg py-2.5 bg-espresso border-b border-outline-variant/60 flex flex-wrap items-center gap-2"
          >
            <span className="font-mono text-[10px] text-burnished-brass tracking-wider uppercase mr-1">
              Change Passcode:
            </span>
            <input
              type="password"
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder="New passcode (min 4 chars)"
              className="w-48 bg-walnut border border-outline-variant rounded-sm px-2.5 py-1 font-body text-body-sm text-parchment focus:border-burnished-brass outline-none"
            />
            <input
              type="password"
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder="Confirm new passcode"
              className="w-48 bg-walnut border border-outline-variant rounded-sm px-2.5 py-1 font-body text-body-sm text-parchment focus:border-burnished-brass outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm"
            >
              Save Passcode
            </button>
            <button
              type="button"
              onClick={() => {
                setChangingPasscode(false);
                setNewPasscode('');
                setConfirmPasscode('');
              }}
              className={btnSmallCls}
            >
              Cancel
            </button>
          </form>
        )}

        {/* Tab Bar */}
        <nav className="shrink-0 flex overflow-x-auto no-scrollbar border-b border-outline-variant/60 bg-espresso/40 px-gutter-lg gap-1">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setPasteTarget(null);
                }}
                className={`px-3.5 py-2.5 font-label text-label-sm border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-burnished-brass border-burnished-brass'
                    : 'text-sand hover:text-parchment border-transparent'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg">
          {/* TAB 1: FEATURED WORKBENCH */}
          {activeTab === 'workbench' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Hero Title</label>
                    <input
                      className={inputCls}
                      value={content.workbench.title}
                      onChange={(e) => patch((d) => { d.workbench.title = e.target.value; })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Pronunciation</label>
                    <input
                      className={monoInputCls}
                      value={content.workbench.pronunciation || ''}
                      placeholder="a·te·lier · /ˌatəlˈyā/"
                      onChange={(e) => patch((d) => { d.workbench.pronunciation = e.target.value; })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Definition / Subtitle</label>
                    <input
                      className={inputCls}
                      value={content.workbench.subtitle}
                      onChange={(e) => patch((d) => { d.workbench.subtitle = e.target.value; })}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {wbScenes[0] && (
                    <ImageUploader
                      label="Workbench Hero Photo"
                      value={wbScenes[0].image}
                      isPasteTarget={pasteTarget?.key === 'wb-scene-0'}
                      onPasteRequest={() =>
                        setPasteTarget({
                          key: 'wb-scene-0',
                          apply: (url) => patch((d) => { d.workbench.scenes[0].image = url; }),
                        })
                      }
                      onChange={(url) => patch((d) => { d.workbench.scenes[0].image = url; })}
                    />
                  )}
                  <ImageUploader
                    label="Studio Bench Backdrop (Dial Studio / Watch Builder / Strap Lab)"
                    value={content.workbench.studioBackdrop || 'asset:bench-backdrop'}
                    isPasteTarget={pasteTarget?.key === 'wb-studio-backdrop'}
                    onPasteRequest={() =>
                      setPasteTarget({
                        key: 'wb-studio-backdrop',
                        apply: (url) => patch((d) => { d.workbench.studioBackdrop = url; }),
                      })
                    }
                    onChange={(url) => patch((d) => { d.workbench.studioBackdrop = url || 'asset:bench-backdrop'; })}
                  />
                </div>

                <div className="border-t border-outline-variant/60 pt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className={labelCls}>Featured Watches ({wbWatches.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        patch((d) => {
                          d.workbench.featuredWatches.push({
                            id: `feat-${Date.now()}`,
                            title: 'New Watch Piece',
                            spec: 'Custom Dial · 2026',
                            storyId: d.watchStories[0]?.id || '',
                            coords: [
                              { left: '50%', top: '50%' },
                              { left: '50%', top: '50%' },
                            ],
                          });
                        });
                        setSelectedFeatIdx(wbWatches.length);
                      }}
                      className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft"
                    >
                      + Add Watch
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto atelier-scroll pr-1">
                    {wbWatches.map((w, idx) => (
                      <button
                        key={w.id || idx}
                        type="button"
                        onClick={() => setSelectedFeatIdx(idx)}
                        className={`text-left px-3 py-2 rounded-sm border flex items-center justify-between gap-2 ${
                          idx === safeFeatIdx
                            ? 'bg-espresso border-burnished-brass text-parchment'
                            : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                        }`}
                      >
                        <span className="truncate font-body text-body-sm">
                          {idx + 1}. {w.title}
                        </span>
                        <span className="font-mono text-[10px] text-burnished-brass shrink-0">
                          {w.coords?.[0]?.left || '50%'}, {w.coords?.[0]?.top || '50%'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-gutter-md">
                {/* Interactive Click-to-Place Hotspot Canvas */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-burnished-brass">
                    CLICK PHOTO TO PLACE HOTSPOT FOR: {currentFeat?.title || '—'}
                  </span>
                </div>

                <div
                  onClick={(e) => {
                    if (!currentFeat) return;
                    const pos = getClickPercent(e);
                    patch((d) => {
                      const target = d.workbench.featuredWatches[safeFeatIdx];
                      if (!target.coords) target.coords = [{ left: '50%', top: '50%' }];
                      target.coords[0] = pos;
                    });
                  }}
                  className="relative aspect-video w-full rounded-sm overflow-hidden border border-outline-variant bg-espresso cursor-crosshair select-none"
                >
                  {wbScenes[0]?.image && (
                    <img
                      src={resolveAtelierImage(wbScenes[0].image)}
                      alt="Workbench preview"
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  )}
                  {wbWatches.map((w, idx) => {
                    const c = w.coords?.[0] || { left: '50%', top: '50%' };
                    const active = idx === safeFeatIdx;
                    return (
                      <span
                        key={w.id || idx}
                        style={{ left: c.left, top: c.top }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] pointer-events-none ${
                          active
                            ? 'bg-burnished-brass text-on-burnished-brass ring-4 ring-burnished-brass/30'
                            : 'bg-espresso/85 text-parchment border border-burnished-brass/70'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    );
                  })}
                </div>

                {currentFeat && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Title</label>
                        <input
                          className={inputCls}
                          value={currentFeat.title}
                          onChange={(e) =>
                            patch((d) => { d.workbench.featuredWatches[safeFeatIdx].title = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>One-line Spec</label>
                        <input
                          className={inputCls}
                          value={currentFeat.spec}
                          onChange={(e) =>
                            patch((d) => { d.workbench.featuredWatches[safeFeatIdx].spec = e.target.value; })
                          }
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div className="flex-1 min-w-[200px]">
                        <label className={labelCls}>Linked Watch Story</label>
                        <select
                          className={inputCls}
                          value={currentFeat.storyId || ''}
                          onChange={(e) =>
                            patch((d) => { d.workbench.featuredWatches[safeFeatIdx].storyId = e.target.value; })
                          }
                        >
                          {stories.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          patch((d) => {
                            d.workbench.featuredWatches.splice(safeFeatIdx, 1);
                          });
                          setSelectedFeatIdx(Math.max(0, safeFeatIdx - 1));
                        }}
                        className="px-3 py-1.5 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 font-label text-label-sm"
                      >
                        Delete Watch
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: COLLECTOR BOX */}
          {activeTab === 'collection' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 flex flex-col gap-gutter-md">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Section Title</label>
                    <input
                      className={inputCls}
                      value={content.collectionBox.title}
                      onChange={(e) => patch((d) => { d.collectionBox.title = e.target.value; })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Subtitle</label>
                    <input
                      className={inputCls}
                      value={content.collectionBox.subtitle}
                      onChange={(e) => patch((d) => { d.collectionBox.subtitle = e.target.value; })}
                    />
                  </div>
                </div>

                <ImageUploader
                  label="Collection Box Photo"
                  value={content.collectionBox.boxImage}
                  isPasteTarget={pasteTarget?.key === 'box-main'}
                  onPasteRequest={() =>
                    setPasteTarget({
                      key: 'box-main',
                      apply: (url) => patch((d) => { d.collectionBox.boxImage = url; }),
                    })
                  }
                  onChange={(url) => patch((d) => { d.collectionBox.boxImage = url; })}
                />

                <div className="border-t border-outline-variant/60 pt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className={labelCls}>Collection Pieces ({boxWatches.length})</span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextNum = boxWatches.length + 1;
                        patch((d) => {
                          d.collectionBox.watches.push({
                            id: `box-${Date.now()}`,
                            slot: `Slot ${String(nextNum).padStart(2, '0')}`,
                            title: 'New Collection Watch',
                            subtitle: '38mm · Atelier Piece',
                            boxSpec: 'Steel · Leather Strap',
                            caseSpec: '38mm Brushed Steel',
                            dialSpec: 'Custom Dial',
                            movementSpec: 'Automatic',
                            strapSpec: 'Espresso Leather',
                            story: 'Notes about this watch.',
                            photo: '',
                            showOnBox: true,
                            boxLeft: '50%',
                            boxTop: '50%',
                            closeupLeft: '50%',
                            closeupTop: '50%',
                          });
                        });
                        setSelectedBoxIdx(boxWatches.length);
                      }}
                      className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft"
                    >
                      + Add Piece
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto atelier-scroll pr-1">
                    {boxWatches.map((w, idx) => (
                      <button
                        key={w.id || idx}
                        type="button"
                        onClick={() => setSelectedBoxIdx(idx)}
                        className={`text-left px-3 py-1.5 rounded-sm border flex items-center justify-between gap-2 ${
                          idx === safeBoxIdx
                            ? 'bg-espresso border-burnished-brass text-parchment'
                            : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                        }`}
                      >
                        <span className="truncate font-body text-body-sm">
                          {idx + 1}. {w.title}
                        </span>
                        {w.showOnBox && (
                          <span className="font-mono text-[10px] text-burnished-brass shrink-0">
                            BOX
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-burnished-brass">
                    CLICK TO PIN #{safeBoxIdx + 1} ({currentBoxWatch?.title || '—'})
                  </span>
                </div>

                <div
                  onClick={(e) => {
                    if (!currentBoxWatch) return;
                    const pos = getClickPercent(e);
                    patch((d) => {
                      const target = d.collectionBox.watches[safeBoxIdx];
                      target.boxLeft = pos.left;
                      target.boxTop = pos.top;
                      target.showOnBox = true;
                    });
                  }}
                  className="relative aspect-video w-full rounded-sm overflow-hidden border border-outline-variant bg-espresso cursor-crosshair select-none"
                >
                  <img
                    src={resolveAtelierImage(content.collectionBox.boxImage)}
                    alt="Collector box preview"
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {boxWatches.map((w, idx) => {
                    if (w.showOnBox === false && idx !== safeBoxIdx) return null;
                    const left = w.boxLeft;
                    const top = w.boxTop;
                    const active = idx === safeBoxIdx;
                    return (
                      <span
                        key={w.id || idx}
                        style={{ left: left || '50%', top: top || '50%' }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center font-mono text-[10px] pointer-events-none ${
                          active
                            ? 'bg-burnished-brass text-on-burnished-brass ring-4 ring-burnished-brass/30'
                            : 'bg-espresso/85 text-parchment border border-burnished-brass/70'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    );
                  })}
                </div>

                {currentBoxWatch && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Slot Label</label>
                        <input
                          className={monoInputCls}
                          value={currentBoxWatch.slot}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].slot = e.target.value; })
                          }
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Watch Title</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.title}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].title = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Subtitle</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.subtitle}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].subtitle = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Short Box Spec</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.boxSpec || ''}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].boxSpec = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Case</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.caseSpec}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].caseSpec = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Dial</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.dialSpec}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].dialSpec = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Movement</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.movementSpec}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].movementSpec = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Strap</label>
                        <input
                          className={inputCls}
                          value={currentBoxWatch.strapSpec}
                          onChange={(e) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].strapSpec = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Story</label>
                      <textarea
                        rows={2}
                        className={textareaCls}
                        value={currentBoxWatch.story}
                        onChange={(e) =>
                          patch((d) => { d.collectionBox.watches[safeBoxIdx].story = e.target.value; })
                        }
                      />
                    </div>

                    <ImageUploader
                      label="Optional Detail Photo"
                      value={currentBoxWatch.photo || ''}
                      isPasteTarget={pasteTarget?.key === `box-watch-${safeBoxIdx}`}
                      onPasteRequest={() =>
                        setPasteTarget({
                          key: `box-watch-${safeBoxIdx}`,
                          apply: (url) =>
                            patch((d) => { d.collectionBox.watches[safeBoxIdx].photo = url; }),
                        })
                      }
                      onChange={(url) =>
                        patch((d) => { d.collectionBox.watches[safeBoxIdx].photo = url; })
                      }
                    />

                    <div className="flex items-center justify-between pt-1">
                      <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-parchment">
                        <input
                          type="checkbox"
                          checked={Boolean(currentBoxWatch.showOnBox)}
                          onChange={(e) =>
                            patch((d) => {
                              d.collectionBox.watches[safeBoxIdx].showOnBox = e.target.checked;
                            })
                          }
                          className="rounded-xs bg-espresso border-outline text-burnished-brass focus:ring-0"
                        />
                        <span>Show hotspot on Panel 2 Box View</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          patch((d) => { d.collectionBox.watches.splice(safeBoxIdx, 1); });
                          setSelectedBoxIdx(Math.max(0, safeBoxIdx - 1));
                        }}
                        className="px-3 py-1 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 font-label text-label-sm"
                      >
                        Delete Piece
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: WATCH STORIES */}
          {activeTab === 'stories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-4 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Entries ({stories.length})</span>
                  <button
                    type="button"
                    onClick={() => {
                      const n = stories.length + 1;
                      patch((d) => {
                        d.watchStories.push({
                          id: `story-${Date.now()}`,
                          eyebrow: `ENTRY ${String(n).padStart(2, '0')} · 2026`,
                          title: 'New Watch Story',
                          p1: 'Write how this dial began...',
                          p2: 'Describe how it feels and wears on the wrist...',
                          dial: 'DIAL: Custom Finish',
                          caseSpec: 'CASE: Brushed 316L',
                          strap: 'STRAP: Espresso Suede',
                          views: [
                            { label: 'Dial Macro', src: '', alt: 'Dial macro' },
                            { label: 'On Wrist', src: '', alt: 'On wrist' },
                            { label: 'Table View', src: '', alt: 'Table view' },
                          ],
                        });
                      });
                      setSelectedStoryIdx(stories.length);
                    }}
                    className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft"
                  >
                    + Add Story
                  </button>
                </div>
                {stories.map((st, idx) => (
                  <button
                    key={st.id || idx}
                    type="button"
                    onClick={() => setSelectedStoryIdx(idx)}
                    className={`text-left px-3 py-2.5 rounded-sm border flex flex-col gap-0.5 ${
                      idx === safeStoryIdx
                        ? 'bg-espresso border-burnished-brass text-parchment'
                        : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-burnished-brass">{st.eyebrow}</span>
                    <span className="font-headline text-title-md">{st.title}</span>
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8">
                {currentStory && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Eyebrow</label>
                        <input
                          className={monoInputCls}
                          value={currentStory.eyebrow}
                          onChange={(e) =>
                            patch((d) => { d.watchStories[safeStoryIdx].eyebrow = e.target.value; })
                          }
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Title</label>
                        <input
                          className={inputCls}
                          value={currentStory.title}
                          onChange={(e) =>
                            patch((d) => { d.watchStories[safeStoryIdx].title = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Paragraph 1</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentStory.p1}
                        onChange={(e) =>
                          patch((d) => { d.watchStories[safeStoryIdx].p1 = e.target.value; })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Paragraph 2</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentStory.p2}
                        onChange={(e) =>
                          patch((d) => { d.watchStories[safeStoryIdx].p2 = e.target.value; })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Dial Note</label>
                        <input
                          className={monoInputCls}
                          value={currentStory.dial}
                          onChange={(e) =>
                            patch((d) => { d.watchStories[safeStoryIdx].dial = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Case Note</label>
                        <input
                          className={monoInputCls}
                          value={currentStory.caseSpec}
                          onChange={(e) =>
                            patch((d) => { d.watchStories[safeStoryIdx].caseSpec = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Strap Note</label>
                        <input
                          className={monoInputCls}
                          value={currentStory.strap}
                          onChange={(e) =>
                            patch((d) => { d.watchStories[safeStoryIdx].strap = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-outline-variant/60">
                      {(currentStory.views || []).slice(0, 3).map((v, vIdx) => (
                        <ImageUploader
                          key={vIdx}
                          label={v.label || `View ${vIdx + 1}`}
                          value={v.src}
                          isPasteTarget={pasteTarget?.key === `story-${safeStoryIdx}-${vIdx}`}
                          onPasteRequest={() =>
                            setPasteTarget({
                              key: `story-${safeStoryIdx}-${vIdx}`,
                              apply: (url) =>
                                patch((d) => {
                                  d.watchStories[safeStoryIdx].views[vIdx].src = url;
                                }),
                            })
                          }
                          onChange={(url) =>
                            patch((d) => { d.watchStories[safeStoryIdx].views[vIdx].src = url; })
                          }
                        />
                      ))}
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (stories.length <= 1) return;
                          patch((d) => { d.watchStories.splice(safeStoryIdx, 1); });
                          setSelectedStoryIdx(Math.max(0, safeStoryIdx - 1));
                        }}
                        disabled={stories.length <= 1}
                        className="px-3 py-1.5 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 disabled:opacity-40 font-label text-label-sm"
                      >
                        Delete Story
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: ANATOMY */}
          {activeTab === 'anatomy' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <label className={labelCls}>Page Intro</label>
                  <input
                    className={inputCls}
                    value={content.anatomy.intro}
                    onChange={(e) => patch((d) => { d.anatomy.intro = e.target.value; })}
                  />
                </div>
                <ImageUploader
                  label="Exploded Watch Diagram"
                  value={content.anatomy.diagramImage}
                  isPasteTarget={pasteTarget?.key === 'anatomy-img'}
                  onPasteRequest={() =>
                    setPasteTarget({
                      key: 'anatomy-img',
                      apply: (url) => patch((d) => { d.anatomy.diagramImage = url; }),
                    })
                  }
                  onChange={(url) => patch((d) => { d.anatomy.diagramImage = url; })}
                />

                <span className="font-mono text-[10px] text-burnished-brass pt-1">
                  CLICK DIAGRAM TO POSITION: {currentAnatEl?.heading || '—'}
                </span>
                <div
                  onClick={(e) => {
                    if (!currentAnatEl) return;
                    const pos = getClickPercent(e);
                    patch((d) => {
                      d.anatomy.elements[safeAnatIdx].left = pos.left;
                      d.anatomy.elements[safeAnatIdx].top = pos.top;
                    });
                  }}
                  className="relative aspect-square w-full max-w-[340px] mx-auto rounded-sm border border-outline-variant bg-espresso overflow-hidden cursor-crosshair select-none"
                >
                  {content.anatomy.diagramImage && (
                    <img
                      src={resolveAtelierImage(content.anatomy.diagramImage)}
                      alt="Anatomy diagram"
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  )}
                  {anatEls.map((el, idx) => (
                    <span
                      key={el.id || idx}
                      style={{ left: el.left || '50%', top: el.top || '50%' }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] pointer-events-none ${
                        idx === safeAnatIdx
                          ? 'bg-burnished-brass text-on-burnished-brass ring-4 ring-burnished-brass/30'
                          : 'bg-espresso/85 text-parchment border border-burnished-brass/70'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {anatEls.map((el, idx) => (
                    <button
                      key={el.id || idx}
                      type="button"
                      onClick={() => setSelectedAnatIdx(idx)}
                      className={`px-2.5 py-1 rounded-sm font-label text-label-sm border ${
                        idx === safeAnatIdx
                          ? 'bg-burnished-brass text-on-burnished-brass border-burnished-brass'
                          : 'bg-espresso border-outline-variant text-sand'
                      }`}
                    >
                      {el.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7">
                {currentAnatEl && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Eyebrow</label>
                        <input
                          className={monoInputCls}
                          value={currentAnatEl.eyebrow}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].eyebrow = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Heading</label>
                        <input
                          className={inputCls}
                          value={currentAnatEl.heading}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].heading = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Pill Label</label>
                        <input
                          className={inputCls}
                          value={currentAnatEl.shortLabel}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].shortLabel = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Paragraph 1</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentAnatEl.p1}
                        onChange={(e) =>
                          patch((d) => { d.anatomy.elements[safeAnatIdx].p1 = e.target.value; })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Paragraph 2</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentAnatEl.p2}
                        onChange={(e) =>
                          patch((d) => { d.anatomy.elements[safeAnatIdx].p2 = e.target.value; })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Taxonomy 1</label>
                        <input
                          className={monoInputCls}
                          value={currentAnatEl.tax1}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].tax1 = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Taxonomy 2</label>
                        <input
                          className={monoInputCls}
                          value={currentAnatEl.tax2}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].tax2 = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Taxonomy 3</label>
                        <input
                          className={monoInputCls}
                          value={currentAnatEl.tax3}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].tax3 = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>CTA Label</label>
                        <input
                          className={inputCls}
                          value={currentAnatEl.ctaText}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].ctaText = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>CTA Destination</label>
                        <select
                          className={inputCls}
                          value={currentAnatEl.ctaView}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].ctaView = e.target.value; })
                          }
                        >
                          <option value="dial-studio">Dial Studio</option>
                          <option value="watch-builder">Watch Builder</option>
                          <option value="strap-lab">Strap Lab</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Callout Label Side</label>
                        <select
                          className={inputCls}
                          value={currentAnatEl.labelSide || 'right'}
                          onChange={(e) =>
                            patch((d) => { d.anatomy.elements[safeAnatIdx].labelSide = e.target.value; })
                          }
                        >
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4B: TOOLS */}
          {activeTab === 'tools' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <label className={labelCls}>Page Intro</label>
                  <input
                    className={inputCls}
                    value={content.tools?.intro || ''}
                    onChange={(e) =>
                      patch((d) => {
                        if (!d.tools) d.tools = { items: [] };
                        d.tools.intro = e.target.value;
                      })
                    }
                  />
                </div>
                <ImageUploader
                  label="Tools Flat-Lay Diagram"
                  value={content.tools?.diagramImage || ''}
                  isPasteTarget={pasteTarget?.key === 'tools-img'}
                  onPasteRequest={() =>
                    setPasteTarget({
                      key: 'tools-img',
                      apply: (url) =>
                        patch((d) => {
                          if (!d.tools) d.tools = { items: [] };
                          d.tools.diagramImage = url;
                        }),
                    })
                  }
                  onChange={(url) =>
                    patch((d) => {
                      if (!d.tools) d.tools = { items: [] };
                      d.tools.diagramImage = url;
                    })
                  }
                />

                <span className="font-mono text-[10px] text-burnished-brass pt-1">
                  CLICK DIAGRAM TO POSITION: {currentTool?.heading || '—'}
                </span>
                <div
                  onClick={(e) => {
                    if (!currentTool) return;
                    const pos = getClickPercent(e);
                    patch((d) => {
                      d.tools.items[safeToolIdx].left = pos.left;
                      d.tools.items[safeToolIdx].top = pos.top;
                    });
                  }}
                  className="relative aspect-square w-full max-w-[340px] mx-auto rounded-sm border border-outline-variant bg-espresso overflow-hidden cursor-crosshair select-none"
                >
                  {content.tools?.diagramImage && (
                    <img
                      src={resolveAtelierImage(content.tools.diagramImage)}
                      alt="Tools flat-lay diagram"
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  )}
                  {toolItems.map((el, idx) => (
                    <span
                      key={el.id || idx}
                      style={{ left: el.left || '50%', top: el.top || '50%' }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] pointer-events-none ${
                        idx === safeToolIdx
                          ? 'bg-burnished-brass text-on-burnished-brass ring-4 ring-burnished-brass/30'
                          : 'bg-espresso/85 text-parchment border border-burnished-brass/70'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {toolItems.map((el, idx) => (
                    <button
                      key={el.id || idx}
                      type="button"
                      onClick={() => setSelectedToolIdx(idx)}
                      className={`px-2.5 py-1 rounded-sm font-label text-label-sm border ${
                        idx === safeToolIdx
                          ? 'bg-burnished-brass text-on-burnished-brass border-burnished-brass'
                          : 'bg-espresso border-outline-variant text-sand'
                      }`}
                    >
                      {el.shortLabel || el.heading}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nextNum = toolItems.length + 1;
                      const padded = String(nextNum).padStart(2, '0');
                      patch((d) => {
                        if (!d.tools) d.tools = { items: [] };
                        d.tools.items.push({
                          id: `tool-${Date.now()}`,
                          shortLabel: `Tool ${nextNum}`,
                          dotLabel: `${padded} · New Tool`,
                          eyebrow: `TOOL ${padded} · BENCH`,
                          heading: 'New Tool',
                          p1: 'Describe what this tool does and why it belongs on the bench.',
                          p2: 'Bench tip: Add a practical note for beginners.',
                          starterName: 'Starter Option · ~$15',
                          starterUrl: '',
                          atelierName: 'Atelier Grade · ~$60',
                          atelierUrl: '',
                          ctaText: 'Open Watch Builder →',
                          ctaView: 'watch-builder',
                          left: '50%',
                          top: '50%',
                          labelSide: 'right',
                        });
                      });
                      setSelectedToolIdx(toolItems.length);
                    }}
                    className="px-2.5 py-1 rounded-sm border border-dashed border-burnished-brass/60 text-burnished-brass hover:text-brass-soft font-mono text-[11px]"
                  >
                    + Add Tool
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                {currentTool && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>Eyebrow</label>
                        <input
                          className={monoInputCls}
                          value={currentTool.eyebrow || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].eyebrow = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Heading</label>
                        <input
                          className={inputCls}
                          value={currentTool.heading || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].heading = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Pill Label</label>
                        <input
                          className={inputCls}
                          value={currentTool.shortLabel || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].shortLabel = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Dot Label</label>
                        <input
                          className={monoInputCls}
                          value={currentTool.dotLabel || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].dotLabel = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Paragraph 1 (Description)</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentTool.p1 || ''}
                        onChange={(e) =>
                          patch((d) => { d.tools.items[safeToolIdx].p1 = e.target.value; })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Paragraph 2 (Bench Tip)</label>
                      <textarea
                        rows={2}
                        className={textareaCls}
                        value={currentTool.p2 || ''}
                        onChange={(e) =>
                          patch((d) => { d.tools.items[safeToolIdx].p2 = e.target.value; })
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-outline-variant/50">
                      <div>
                        <label className={labelCls}>Starter Pick</label>
                        <input
                          className={inputCls}
                          value={currentTool.starterName || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].starterName = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Starter Source URL (optional)</label>
                        <input
                          className={monoInputCls}
                          placeholder="https://..."
                          value={currentTool.starterUrl || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].starterUrl = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Atelier Grade</label>
                        <input
                          className={inputCls}
                          value={currentTool.atelierName || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].atelierName = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Atelier Source URL (optional)</label>
                        <input
                          className={monoInputCls}
                          placeholder="https://..."
                          value={currentTool.atelierUrl || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].atelierUrl = e.target.value; })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-outline-variant/50">
                      <div>
                        <label className={labelCls}>CTA Label</label>
                        <input
                          className={inputCls}
                          value={currentTool.ctaText || ''}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].ctaText = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>CTA Destination</label>
                        <select
                          className={inputCls}
                          value={currentTool.ctaView || 'watch-builder'}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].ctaView = e.target.value; })
                          }
                        >
                          <option value="dial-studio">Dial Studio</option>
                          <option value="watch-builder">Watch Builder</option>
                          <option value="strap-lab">Strap Lab</option>
                          <option value="anatomy">Anatomy</option>
                          <option value="collecting">Collecting</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Callout Label Side</label>
                        <select
                          className={inputCls}
                          value={currentTool.labelSide || 'right'}
                          onChange={(e) =>
                            patch((d) => { d.tools.items[safeToolIdx].labelSide = e.target.value; })
                          }
                        >
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        disabled={toolItems.length <= 1}
                        onClick={() => {
                          if (toolItems.length <= 1) return;
                          patch((d) => {
                            d.tools.items.splice(safeToolIdx, 1);
                          });
                          setSelectedToolIdx(Math.max(0, safeToolIdx - 1));
                        }}
                        className="px-3 py-1.5 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 disabled:opacity-40 font-label text-label-sm"
                      >
                        Delete Tool
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: COLLECTING */}
          {activeTab === 'collecting' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-4 flex flex-col gap-3">
                <div>
                  <label className={labelCls}>Intro</label>
                  <textarea
                    rows={3}
                    className={textareaCls}
                    value={content.collecting.intro}
                    onChange={(e) => patch((d) => { d.collecting.intro = e.target.value; })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  {lenses.map((l, idx) => (
                    <button
                      key={l.id || idx}
                      type="button"
                      onClick={() => setSelectedLensIdx(idx)}
                      className={`text-left px-3 py-2 rounded-sm border ${
                        idx === safeLensIdx
                          ? 'bg-espresso border-burnished-brass text-parchment'
                          : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                      }`}
                    >
                      <span className="font-mono text-mono-sm block">{l.title}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-8">
                {currentLens && (
                  <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>List Title</label>
                        <input
                          className={monoInputCls}
                          value={currentLens.title}
                          onChange={(e) =>
                            patch((d) => { d.collecting.lenses[safeLensIdx].title = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Heading</label>
                        <input
                          className={inputCls}
                          value={currentLens.heading}
                          onChange={(e) =>
                            patch((d) => { d.collecting.lenses[safeLensIdx].heading = e.target.value; })
                          }
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Short Subtitle</label>
                      <input
                        className={inputCls}
                        value={currentLens.shortDesc}
                        onChange={(e) =>
                          patch((d) => { d.collecting.lenses[safeLensIdx].shortDesc = e.target.value; })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Paragraph 1</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentLens.p1}
                        onChange={(e) =>
                          patch((d) => { d.collecting.lenses[safeLensIdx].p1 = e.target.value; })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Paragraph 2</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={currentLens.p2}
                        onChange={(e) =>
                          patch((d) => { d.collecting.lenses[safeLensIdx].p2 = e.target.value; })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Left Pole</label>
                        <input
                          className={monoInputCls}
                          value={currentLens.poleLeft}
                          onChange={(e) =>
                            patch((d) => { d.collecting.lenses[safeLensIdx].poleLeft = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Right Pole</label>
                        <input
                          className={monoInputCls}
                          value={currentLens.poleRight}
                          onChange={(e) =>
                            patch((d) => { d.collecting.lenses[safeLensIdx].poleRight = e.target.value; })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Dot Position</label>
                        <input
                          className={monoInputCls}
                          value={currentLens.dotPos}
                          onChange={(e) =>
                            patch((d) => { d.collecting.lenses[safeLensIdx].dotPos = e.target.value; })
                          }
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5B: WATCH CLASSES CHART (Manager-editable, published via atelierContent.json) */}
          {activeTab === 'watch-classes' && (
            <div className="h-full min-h-[520px] flex flex-col">
              <WatchClassChart
                chartData={content.collecting?.watchClassChart}
                onChange={(nextChart) =>
                  patch((d) => {
                    if (!d.collecting) d.collecting = {};
                    d.collecting.watchClassChart = nextChart;
                  })
                }
              />
            </div>
          )}

          {/* TAB 6: THE ATELIER STORY */}
          {activeTab === 'atelier' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div>
                  <label className={labelCls}>Eyebrow</label>
                  <input
                    className={monoInputCls}
                    value={content.atelierStory.eyebrow}
                    onChange={(e) => patch((d) => { d.atelierStory.eyebrow = e.target.value; })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Page Title</label>
                  <input
                    className={inputCls}
                    value={content.atelierStory.title}
                    onChange={(e) => patch((d) => { d.atelierStory.title = e.target.value; })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Subtitle</label>
                  <textarea
                    rows={2}
                    className={textareaCls}
                    value={content.atelierStory.subtitle}
                    onChange={(e) => patch((d) => { d.atelierStory.subtitle = e.target.value; })}
                  />
                </div>
                <ImageUploader
                  label="Studio Photograph"
                  value={content.atelierStory.image}
                  isPasteTarget={pasteTarget?.key === 'atelier-hero'}
                  onPasteRequest={() =>
                    setPasteTarget({
                      key: 'atelier-hero',
                      apply: (url) => patch((d) => { d.atelierStory.image = url; }),
                    })
                  }
                  onChange={(url) => patch((d) => { d.atelierStory.image = url; })}
                />
                <div>
                  <label className={labelCls}>Photo Caption</label>
                  <input
                    className={monoInputCls}
                    value={content.atelierStory.imageCaption || ''}
                    onChange={(e) =>
                      patch((d) => { d.atelierStory.imageCaption = e.target.value; })
                    }
                  />
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Story Paragraphs</span>
                  <button
                    type="button"
                    onClick={() => patch((d) => { d.atelierStory.paragraphs.push(''); })}
                    className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft"
                  >
                    + Add Paragraph
                  </button>
                </div>
                {(content.atelierStory.paragraphs || []).map((p, idx) => (
                  <div key={idx} className="flex gap-2 items-start">
                    <textarea
                      rows={3}
                      className={textareaCls}
                      value={p}
                      onChange={(e) =>
                        patch((d) => { d.atelierStory.paragraphs[idx] = e.target.value; })
                      }
                    />
                    {content.atelierStory.paragraphs.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          patch((d) => { d.atelierStory.paragraphs.splice(idx, 1); })
                        }
                        className="px-2 py-1 text-sand/70 hover:text-red-300 font-mono text-xs"
                        title="Remove paragraph"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}

                <div className="border-t border-outline-variant/60 pt-3 flex flex-col gap-2">
                  <span className={labelCls}>Studio Notes Row</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(content.atelierStory.notes || []).map((n, idx) => (
                      <div key={idx} className="p-2 rounded-sm bg-espresso/60 border border-outline-variant flex flex-col gap-1.5">
                        <input
                          className={monoInputCls}
                          value={n.label}
                          placeholder="LABEL"
                          onChange={(e) =>
                            patch((d) => { d.atelierStory.notes[idx].label = e.target.value; })
                          }
                        />
                        <input
                          className={inputCls}
                          value={n.value}
                          placeholder="Value"
                          onChange={(e) =>
                            patch((d) => { d.atelierStory.notes[idx].value = e.target.value; })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: ON WATCHES ESSAY */}
          {activeTab === 'on-watches' && (() => {
            const ow = content.onWatches || {
              eyebrow: 'OUR STORY · AN ESSAY ON HOROLOGY',
              title: 'On Watches',
              subtitle: '',
              image: 'asset:collector-box-closeup',
              imageCaption: '',
              essayEyebrow: 'WHY WATCHES MATTER',
              essayHeading: 'The Quiet Beauty of the Watch Hobby',
              paragraphs: [],
              pillars: [],
            };
            const ensureOw = (d) => {
              if (!d.onWatches) {
                d.onWatches = {
                  eyebrow: 'OUR STORY · AN ESSAY ON HOROLOGY',
                  title: 'On Watches',
                  subtitle: '',
                  image: 'asset:collector-box-closeup',
                  imageCaption: '',
                  essayEyebrow: 'WHY WATCHES MATTER',
                  essayHeading: 'The Quiet Beauty of the Watch Hobby',
                  paragraphs: [],
                  pillars: [],
                };
              }
              if (!Array.isArray(d.onWatches.paragraphs)) d.onWatches.paragraphs = [];
              if (!Array.isArray(d.onWatches.pillars)) d.onWatches.pillars = [];
            };
            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                <div className="lg:col-span-5 flex flex-col gap-3">
                  <div>
                    <label className={labelCls}>Eyebrow</label>
                    <input
                      className={monoInputCls}
                      value={ow.eyebrow || ''}
                      onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.eyebrow = e.target.value; })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Page Title</label>
                    <input
                      className={inputCls}
                      value={ow.title || ''}
                      onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.title = e.target.value; })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Subtitle</label>
                    <textarea
                      rows={2}
                      className={textareaCls}
                      value={ow.subtitle || ''}
                      onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.subtitle = e.target.value; })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelCls}>Essay Eyebrow</label>
                      <input
                        className={monoInputCls}
                        value={ow.essayEyebrow || ''}
                        onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.essayEyebrow = e.target.value; })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Essay Heading</label>
                      <input
                        className={inputCls}
                        value={ow.essayHeading || ''}
                        onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.essayHeading = e.target.value; })}
                      />
                    </div>
                  </div>
                  <ImageUploader
                    label="Essay Photograph"
                    value={ow.image || ''}
                    isPasteTarget={pasteTarget?.key === 'on-watches-hero'}
                    onPasteRequest={() =>
                      setPasteTarget({
                        key: 'on-watches-hero',
                        apply: (url) => patch((d) => { ensureOw(d); d.onWatches.image = url; }),
                      })
                    }
                    onChange={(url) => patch((d) => { ensureOw(d); d.onWatches.image = url; })}
                  />
                  <div>
                    <label className={labelCls}>Photo Caption</label>
                    <input
                      className={monoInputCls}
                      value={ow.imageCaption || ''}
                      onChange={(e) => patch((d) => { ensureOw(d); d.onWatches.imageCaption = e.target.value; })}
                    />
                  </div>
                </div>

                <div className="lg:col-span-7 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className={labelCls}>Essay Paragraphs</span>
                    <button
                      type="button"
                      onClick={() => patch((d) => { ensureOw(d); d.onWatches.paragraphs.push(''); })}
                      className="font-mono text-[11px] text-burnished-brass hover:text-brass-soft"
                    >
                      + Add Paragraph
                    </button>
                  </div>
                  {(ow.paragraphs || []).map((p, idx) => (
                    <div key={idx} className="flex gap-2 items-start">
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={p}
                        onChange={(e) =>
                          patch((d) => { ensureOw(d); d.onWatches.paragraphs[idx] = e.target.value; })
                        }
                      />
                      {(ow.paragraphs || []).length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            patch((d) => { ensureOw(d); d.onWatches.paragraphs.splice(idx, 1); })
                          }
                          className="px-2 py-1 text-sand/70 hover:text-red-300 font-mono text-xs"
                          title="Remove paragraph"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}

                  <div className="border-t border-outline-variant/60 pt-3 flex flex-col gap-2">
                    <span className={labelCls}>Pillars Row</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(ow.pillars || []).map((item, idx) => (
                        <div key={idx} className="p-2 rounded-sm bg-espresso/60 border border-outline-variant flex flex-col gap-1.5">
                          <input
                            className={monoInputCls}
                            value={item.label || ''}
                            placeholder="LABEL"
                            onChange={(e) =>
                              patch((d) => { ensureOw(d); d.onWatches.pillars[idx].label = e.target.value; })
                            }
                          />
                          <textarea
                            rows={2}
                            className={textareaCls}
                            value={item.value || ''}
                            placeholder="Description"
                            onChange={(e) =>
                              patch((d) => { ensureOw(d); d.onWatches.pillars[idx].value = e.target.value; })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB: IMAGINE (2-STAGE CREATIVE STUDIO) */}
          {activeTab === 'imagine' && (() => {
            const im = content.imagine || DEFAULT_IMAGINE_CONTENT;
            const sparkCats = Array.isArray(im.sparkCategories) ? im.sparkCategories : [];
            const gallery = Array.isArray(im.galleryItems) ? im.galleryItems : [];
            const safeCatIdx = Math.min(selectedSparkCatIdx, Math.max(0, sparkCats.length - 1));
            const currentCat = sparkCats[safeCatIdx];

            const ensureIm = (d) => {
              if (!d.imagine) d.imagine = JSON.parse(JSON.stringify(DEFAULT_IMAGINE_CONTENT));
              if (!Array.isArray(d.imagine.sparkCategories)) {
                d.imagine.sparkCategories = JSON.parse(JSON.stringify(DEFAULT_IMAGINE_CONTENT.sparkCategories));
              }
              if (!Array.isArray(d.imagine.galleryItems)) {
                d.imagine.galleryItems = JSON.parse(JSON.stringify(DEFAULT_IMAGINE_CONTENT.galleryItems));
              }
            };

            const handleAddSparkImage = (e) => {
              e.preventDefault();
              if (!newSparkImg.title.trim() || !newSparkImg.imageUrl.trim()) {
                showNotice('Provide both a title and an image URL or upload.');
                return;
              }
              const parsedTags = newSparkImg.tags
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean);
              const nextItem = {
                id: `img-${Date.now()}`,
                title: newSparkImg.title.trim().toUpperCase(),
                label: newSparkImg.label.trim() || newSparkImg.title.trim(),
                aphorism: newSparkImg.aphorism.trim(),
                imageUrl: newSparkImg.imageUrl.trim(),
                type: newSparkImg.type === 'associative' ? 'associative' : 'representative',
                tags: parsedTags,
              };
              patch((d) => {
                ensureIm(d);
                d.imagine.galleryItems.push(nextItem);
              });
              setNewSparkImg({
                title: '',
                label: '',
                aphorism: '',
                imageUrl: '',
                type: 'representative',
                tags: '',
              });
              showNotice(`Added "${nextItem.title}" to Imagine gallery.`);
            };

            return (
              <div className="flex flex-col gap-gutter-md">
                {/* Sub-tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant/60">
                  <div className="inline-flex items-center gap-1 bg-espresso border border-outline-variant/70 rounded-sm p-0.5">
                    {[
                      { id: 'gallery', label: `Gallery Images (${gallery.length})` },
                      { id: 'words', label: `Spark Words (${sparkCats.length})` },
                      { id: 'prompts', label: 'Prompts & AI' },
                    ].map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setImagineSubTab(st.id)}
                        className={`px-3 py-1 rounded-xs font-label text-label-sm transition-colors ${
                          imagineSubTab === st.id
                            ? 'bg-walnut text-burnished-brass border border-burnished-brass/50'
                            : 'text-sand hover:text-parchment border border-transparent'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[10px] text-sand/75">
                    Export atelierContent.json to publish Imagine updates permanently.
                  </span>
                </div>

                {/* Sub-tab 1: Gallery Images (+ Add Spark Image) */}
                {imagineSubTab === 'gallery' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                    <form
                      onSubmit={handleAddSparkImage}
                      className="lg:col-span-5 p-gutter-md rounded-sm bg-espresso/60 border border-burnished-brass/40 flex flex-col gap-3 self-start"
                    >
                      <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase">
                        + Add Spark Image
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={labelCls}>Title</label>
                          <input
                            className={inputCls}
                            placeholder="e.g. PATIENCE"
                            value={newSparkImg.title}
                            onChange={(e) => setNewSparkImg((p) => ({ ...p, title: e.target.value }))}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Short Label</label>
                          <input
                            className={inputCls}
                            placeholder="e.g. Brushed Bronze"
                            value={newSparkImg.label}
                            onChange={(e) => setNewSparkImg((p) => ({ ...p, label: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>Aphorism</label>
                        <input
                          className={inputCls}
                          placeholder="e.g. Time shaped quietly by hand."
                          value={newSparkImg.aphorism}
                          onChange={(e) => setNewSparkImg((p) => ({ ...p, aphorism: e.target.value }))}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className={labelCls}>Type</label>
                          <div className="inline-flex w-full bg-espresso border border-outline-variant rounded-sm p-0.5">
                            {['representative', 'associative'].map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setNewSparkImg((p) => ({ ...p, type: t }))}
                                className={`flex-1 py-1 rounded-xs font-mono text-[10px] capitalize transition-colors ${
                                  newSparkImg.type === t
                                    ? 'bg-burnished-brass text-on-burnished-brass'
                                    : 'text-sand hover:text-parchment'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>Tags (comma-sep)</label>
                          <input
                            className={monoInputCls}
                            placeholder="brass, patina, quiet"
                            value={newSparkImg.tags}
                            onChange={(e) => setNewSparkImg((p) => ({ ...p, tags: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>Image URL (or upload below)</label>
                        <input
                          className={monoInputCls}
                          placeholder="https://... or asset:..."
                          value={newSparkImg.imageUrl.startsWith('data:') ? '(uploaded local image)' : newSparkImg.imageUrl}
                          onChange={(e) => setNewSparkImg((p) => ({ ...p, imageUrl: e.target.value }))}
                        />
                      </div>
                      <ImageUploader
                        label="Or Upload / Paste Image File"
                        value={newSparkImg.imageUrl}
                        isPasteTarget={pasteTarget?.key === 'imagine-new-img'}
                        onPasteRequest={() =>
                          setPasteTarget({
                            key: 'imagine-new-img',
                            apply: (url) => setNewSparkImg((p) => ({ ...p, imageUrl: url })),
                          })
                        }
                        onChange={(url) => setNewSparkImg((p) => ({ ...p, imageUrl: url }))}
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm transition-colors"
                      >
                        + Add Spark Image to Gallery
                      </button>
                    </form>

                    <div className="lg:col-span-7 flex flex-col gap-2.5 max-h-[60vh] overflow-y-auto atelier-scroll pr-1">
                      {gallery.map((item, idx) => (
                        <div
                          key={item.id || idx}
                          className="p-2.5 rounded-sm bg-espresso/60 border border-outline-variant flex gap-3 items-start"
                        >
                          <img
                            src={resolveAtelierImage(item.imageUrl)}
                            alt={item.label || item.title}
                            className="w-24 h-16 object-cover rounded-xs border border-outline-variant/60 shrink-0 bg-espresso"
                          />
                          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                              <input
                                className={inputCls}
                                value={item.title || ''}
                                placeholder="TITLE"
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.galleryItems[idx].title = e.target.value;
                                  })
                                }
                              />
                              <input
                                className={inputCls}
                                value={item.label || ''}
                                placeholder="Short label"
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.galleryItems[idx].label = e.target.value;
                                  })
                                }
                              />
                              <select
                                className={inputCls}
                                value={item.type || 'representative'}
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.galleryItems[idx].type = e.target.value;
                                  })
                                }
                              >
                                <option value="representative">Representative</option>
                                <option value="associative">Associative</option>
                              </select>
                            </div>
                            <input
                              className={inputCls}
                              value={item.aphorism || ''}
                              placeholder="Aphorism"
                              onChange={(e) =>
                                patch((d) => {
                                  ensureIm(d);
                                  d.imagine.galleryItems[idx].aphorism = e.target.value;
                                })
                              }
                            />
                            <div className="flex items-center gap-2">
                              <input
                                className={`${monoInputCls} text-[11px]`}
                                value={Array.isArray(item.tags) ? item.tags.join(', ') : ''}
                                placeholder="tags, comma, separated"
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.galleryItems[idx].tags = e.target.value
                                      .split(',')
                                      .map((t) => t.trim())
                                      .filter(Boolean);
                                  })
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.galleryItems.splice(idx, 1);
                                  })
                                }
                                title="Delete card"
                                className="px-2 py-1.5 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 shrink-0"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Sub-tab 2: Spark Words Constellations */}
                {imagineSubTab === 'words' && (() => {
                  const handleAddSparkCategory = (e) => {
                    e.preventDefault();
                    const heading = newSparkCat.heading.trim();
                    const label = newSparkCat.label.trim();
                    if (!heading && !label) {
                      showNotice('Provide a heading or label for the new category.');
                      return;
                    }
                    const nextCat = {
                      id: `cat-${Date.now()}`,
                      heading: heading || label,
                      label: (label || heading).toUpperCase(),
                      question: newSparkCat.question.trim(),
                      words: [],
                    };
                    patch((d) => {
                      ensureIm(d);
                      d.imagine.sparkCategories.push(nextCat);
                    });
                    setSelectedSparkCatIdx(sparkCats.length);
                    setNewSparkCat({ heading: '', label: '', question: '' });
                    showNotice(`Added category "${nextCat.heading}".`);
                  };

                  const handleMoveSparkCategory = (idx, dir) => {
                    const targetIdx = idx + dir;
                    if (targetIdx < 0 || targetIdx >= sparkCats.length) return;
                    patch((d) => {
                      ensureIm(d);
                      const arr = d.imagine.sparkCategories;
                      const [moved] = arr.splice(idx, 1);
                      arr.splice(targetIdx, 0, moved);
                    });
                    setSelectedSparkCatIdx((prev) => {
                      if (prev === idx) return targetIdx;
                      if (prev === targetIdx) return idx;
                      return prev;
                    });
                  };

                  const handleDeleteSparkCategory = (idx) => {
                    if (sparkCats.length <= 1) return;
                    const target = sparkCats[idx];
                    if (!target) return;
                    const wordCount = (target.words || []).length;
                    if (
                      wordCount > 0 &&
                      !window.confirm(
                        `Delete category "${target.heading || target.label}" and its ${wordCount} word(s)?`
                      )
                    ) {
                      return;
                    }
                    patch((d) => {
                      ensureIm(d);
                      d.imagine.sparkCategories.splice(idx, 1);
                    });
                    setSelectedSparkCatIdx((prev) =>
                      Math.max(0, Math.min(prev, sparkCats.length - 2))
                    );
                    showNotice(`Deleted category "${target.heading || target.label}".`);
                  };

                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                      <div className="lg:col-span-4 flex flex-col gap-3">
                        <form
                          onSubmit={handleAddSparkCategory}
                          className="bg-espresso/60 border border-burnished-brass/40 rounded-sm p-2.5 flex flex-col gap-2"
                        >
                          <span className="font-mono text-[10.5px] text-burnished-brass tracking-wider uppercase flex items-center gap-1.5">
                            <Plus size={12} />
                            Add Category
                          </span>
                          <input
                            className={inputCls}
                            placeholder="Heading (e.g. Sacred Rhythms)"
                            value={newSparkCat.heading}
                            onChange={(e) =>
                              setNewSparkCat((p) => ({ ...p, heading: e.target.value }))
                            }
                          />
                          <input
                            className={monoInputCls}
                            placeholder="Label (e.g. TRADITIONS)"
                            value={newSparkCat.label}
                            onChange={(e) =>
                              setNewSparkCat((p) => ({ ...p, label: e.target.value }))
                            }
                          />
                          <input
                            className={inputCls}
                            placeholder="Guiding question (optional)"
                            value={newSparkCat.question}
                            onChange={(e) =>
                              setNewSparkCat((p) => ({ ...p, question: e.target.value }))
                            }
                          />
                          <button
                            type="submit"
                            className="w-full py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Plus size={13} />
                            Add Category
                          </button>
                        </form>

                        <div className="max-h-[44vh] overflow-y-auto atelier-scroll pr-1 flex flex-col gap-1.5">
                          {sparkCats.map((cat, idx) => (
                            <div
                              key={cat.id || idx}
                              className={`rounded-sm border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                                idx === safeCatIdx
                                  ? 'bg-espresso border-burnished-brass text-parchment'
                                  : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedSparkCatIdx(idx)}
                                className="flex-1 min-w-0 text-left flex flex-col gap-0.5 cursor-pointer"
                              >
                                <span className="font-body text-body-sm font-medium truncate">
                                  {cat.heading || cat.label}
                                </span>
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[10px] text-burnished-brass tracking-wider truncate">
                                    {cat.label}
                                  </span>
                                  <span className="font-mono text-[10px] text-sand/75 shrink-0">
                                    · {(cat.words || []).length} words
                                  </span>
                                </div>
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveSparkCategory(idx, -1)}
                                  disabled={idx === 0}
                                  title="Move category up"
                                  aria-label={`Move ${cat.heading || cat.label} up`}
                                  className="p-1 rounded-sm border border-transparent hover:border-outline-variant text-sand/75 hover:text-parchment disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveSparkCategory(idx, 1)}
                                  disabled={idx === sparkCats.length - 1}
                                  title="Move category down"
                                  aria-label={`Move ${cat.heading || cat.label} down`}
                                  className="p-1 rounded-sm border border-transparent hover:border-outline-variant text-sand/75 hover:text-parchment disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown size={12} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSparkCategory(idx)}
                                  disabled={sparkCats.length <= 1}
                                  title={
                                    sparkCats.length <= 1
                                      ? 'Keep at least one category'
                                      : `Delete ${cat.heading || cat.label}`
                                  }
                                  aria-label={`Delete ${cat.heading || cat.label}`}
                                  className="p-1 rounded-sm border border-transparent hover:border-red-900/70 hover:bg-red-950/40 text-sand/75 hover:text-red-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {currentCat && (
                        <div className="lg:col-span-8 p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant flex flex-col gap-3 self-start">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div>
                              <label className={labelCls}>Heading</label>
                              <input
                                className={inputCls}
                                value={currentCat.heading || ''}
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.sparkCategories[safeCatIdx].heading = e.target.value;
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Category Label</label>
                              <input
                                className={monoInputCls}
                                value={currentCat.label || ''}
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.sparkCategories[safeCatIdx].label = e.target.value;
                                  })
                                }
                              />
                            </div>
                            <div>
                              <label className={labelCls}>Guiding Question</label>
                              <input
                                className={inputCls}
                                value={currentCat.question || ''}
                                onChange={(e) =>
                                  patch((d) => {
                                    ensureIm(d);
                                    d.imagine.sparkCategories[safeCatIdx].question = e.target.value;
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-outline-variant/50">
                            {(currentCat.words || []).length === 0 ? (
                              <span className="font-body text-body-sm text-sand/75 italic">
                                No words in this category yet. Add one below.
                              </span>
                            ) : (
                              (currentCat.words || []).map((w, wIdx) => (
                                <span
                                  key={`${w}-${wIdx}`}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-walnut border border-outline-variant text-parchment font-label text-label-sm"
                                >
                                  {w}
                                  <button
                                    type="button"
                                    aria-label={`Remove ${w}`}
                                    onClick={() =>
                                      patch((d) => {
                                        ensureIm(d);
                                        d.imagine.sparkCategories[safeCatIdx].words.splice(wIdx, 1);
                                      })
                                    }
                                    className="text-sand hover:text-red-300"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))
                            )}
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const trimmed = newSparkWord.trim();
                              if (!trimmed) return;
                              patch((d) => {
                                ensureIm(d);
                                if (!Array.isArray(d.imagine.sparkCategories[safeCatIdx].words)) {
                                  d.imagine.sparkCategories[safeCatIdx].words = [];
                                }
                                d.imagine.sparkCategories[safeCatIdx].words.push(trimmed);
                              });
                              setNewSparkWord('');
                            }}
                            className="flex gap-2"
                          >
                            <input
                              className={inputCls}
                              placeholder="Add a new seed word or phrase…"
                              value={newSparkWord}
                              onChange={(e) => setNewSparkWord(e.target.value)}
                            />
                            <button type="submit" className={btnSmallCls}>
                              + Add Word
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Sub-tab 3: Prompts & Audio */}
                {imagineSubTab === 'prompts' && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                    <div className="lg:col-span-5 flex flex-col gap-3">
                      <div>
                        <label className={labelCls}>Stage I Prompt (Spark)</label>
                        <textarea
                          rows={2}
                          className={textareaCls}
                          value={im.stage1Prompt || ''}
                          onChange={(e) =>
                            patch((d) => {
                              ensureIm(d);
                              d.imagine.stage1Prompt = e.target.value;
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Stage II Prompt (Image)</label>
                        <textarea
                          rows={2}
                          className={textareaCls}
                          value={im.stage2Prompt || ''}
                          onChange={(e) =>
                            patch((d) => {
                              ensureIm(d);
                              d.imagine.stage2Prompt = e.target.value;
                            })
                          }
                        />
                      </div>
                      <div className="p-3 rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-2">
                        <span className="font-mono text-[10.5px] text-burnished-brass tracking-wider uppercase flex items-center gap-1.5">
                          <ListMusic size={13} />
                          Ambient Music &amp; Playlists
                        </span>
                        <p className="font-body text-body-sm text-sand leading-relaxed">
                          Songs and playlists are now managed across the entire Atelier from the persistent header volume dropdown.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('audio')}
                          className={`${btnSmallCls} self-start border-burnished-brass/60 text-burnished-brass hover:text-parchment`}
                        >
                          Manage Audio &amp; Playlists →
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-7 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <label className={labelCls}>AI Export Prompt Template</label>
                        <span className="font-mono text-[10px] text-sand/75">
                          Placeholders: {'{{words}}'} · {'{{images}}'} · {'{{note}}'}
                        </span>
                      </div>
                      <textarea
                        rows={14}
                        className={`${monoInputCls} text-[11.5px] leading-relaxed`}
                        value={im.aiPromptTemplate || ''}
                        onChange={(e) =>
                          patch((d) => {
                            ensureIm(d);
                            d.imagine.aiPromptTemplate = e.target.value;
                          })
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: AUDIO & PLAYLISTS */}
          {activeTab === 'audio' && (() => {
            const audioData = content.audio || DEFAULT_AUDIO_CONTENT;
            const playlists = Array.isArray(audioData.playlists) ? audioData.playlists : [];
            const safePlIdx = Math.min(selectedPlaylistIdx, Math.max(0, playlists.length - 1));
            const currentPl = playlists[safePlIdx] || null;
            const tracks = Array.isArray(currentPl?.tracks) ? currentPl.tracks : [];

            const ensureAudio = (d) => {
              if (!d.audio || typeof d.audio !== 'object') {
                d.audio = JSON.parse(JSON.stringify(DEFAULT_AUDIO_CONTENT));
              }
              if (!Array.isArray(d.audio.playlists)) {
                d.audio.playlists = JSON.parse(JSON.stringify(DEFAULT_AUDIO_CONTENT.playlists));
              }
            };

            const handleAddPlaylist = (e) => {
              e.preventDefault();
              const trimmed = newPlaylistName.trim();
              if (!trimmed) {
                showNotice('Enter a playlist name first.');
                return;
              }
              const nextPl = {
                id: `pl-${Date.now()}`,
                name: trimmed,
                description: '',
                tracks: [],
              };
              patch((d) => {
                ensureAudio(d);
                d.audio.playlists.push(nextPl);
                if (!d.audio.activePlaylistId) {
                  d.audio.activePlaylistId = nextPl.id;
                  d.audio.activeTrackId = '';
                }
              });
              setSelectedPlaylistIdx(playlists.length);
              setNewPlaylistName('');
              showNotice(`Created playlist "${trimmed}".`);
            };

            const handleDeletePlaylist = (idx) => {
              const target = playlists[idx];
              if (!target) return;
              if (!window.confirm(`Delete playlist "${target.name}" and its ${target.tracks?.length || 0} song(s)?`)) {
                return;
              }
              patch((d) => {
                ensureAudio(d);
                d.audio.playlists.splice(idx, 1);
                if (d.audio.activePlaylistId === target.id) {
                  const nextFirst = d.audio.playlists[0] || null;
                  d.audio.activePlaylistId = nextFirst?.id || '';
                  d.audio.activeTrackId = nextFirst?.tracks?.[0]?.id || '';
                }
              });
              setSelectedPlaylistIdx((prev) => Math.max(0, Math.min(prev, playlists.length - 2)));
              showNotice(`Deleted playlist "${target.name}".`);
            };

            const handleAudioFileUpload = (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = (ev) => {
                const dataUrl = String(ev.target?.result || '');
                const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
                setNewTrackForm((prev) => ({
                  ...prev,
                  title: prev.title.trim() ? prev.title : baseName || 'Uploaded Track',
                  url: dataUrl,
                  fileName: file.name,
                  fileSize: file.size || 0,
                }));
                if (file.size > 8 * 1024 * 1024) {
                  showNotice('Large audio file (>8 MB) — consider hosting via URL before exporting JSON.');
                } else {
                  showNotice(`Loaded "${file.name}" — click Add Song to save it.`);
                }
              };
              reader.onerror = () => showNotice('Could not read audio file.');
              reader.readAsDataURL(file);
              e.target.value = '';
            };

            const handleAddTrack = (e) => {
              e.preventDefault();
              if (!currentPl) {
                showNotice('Create or select a playlist first.');
                return;
              }
              const title = newTrackForm.title.trim();
              const url = newTrackForm.url.trim();
              if (!title || !url) {
                showNotice('Provide both a song title and an audio URL or uploaded file.');
                return;
              }
              const nextTrack = {
                id: `trk-${Date.now()}`,
                title,
                artist: newTrackForm.artist.trim(),
                url,
              };
              patch((d) => {
                ensureAudio(d);
                const pl = d.audio.playlists[safePlIdx];
                if (!pl) return;
                if (!Array.isArray(pl.tracks)) pl.tracks = [];
                pl.tracks.push(nextTrack);
                if (!d.audio.activePlaylistId) {
                  d.audio.activePlaylistId = pl.id;
                  d.audio.activeTrackId = nextTrack.id;
                } else if (d.audio.activePlaylistId === pl.id && !d.audio.activeTrackId) {
                  d.audio.activeTrackId = nextTrack.id;
                }
              });
              setNewTrackForm({ title: '', artist: '', url: '', fileName: '', fileSize: 0 });
              showNotice(`Added "${title}" to "${currentPl.name}".`);
            };

            const handleMoveTrack = (tIdx, dir) => {
              const targetIdx = tIdx + dir;
              if (targetIdx < 0 || targetIdx >= tracks.length) return;
              patch((d) => {
                ensureAudio(d);
                const arr = d.audio.playlists[safePlIdx]?.tracks;
                if (!Array.isArray(arr)) return;
                const [moved] = arr.splice(tIdx, 1);
                arr.splice(targetIdx, 0, moved);
              });
            };

            const handleDeleteTrack = (tIdx) => {
              const target = tracks[tIdx];
              if (!target) return;
              patch((d) => {
                ensureAudio(d);
                const pl = d.audio.playlists[safePlIdx];
                if (!pl || !Array.isArray(pl.tracks)) return;
                pl.tracks.splice(tIdx, 1);
                if (d.audio.activeTrackId === target.id) {
                  d.audio.activeTrackId = pl.tracks[0]?.id || '';
                }
              });
              showNotice(`Removed "${target.title}".`);
            };

            const formatDataUrlSize = (dataUrl) => {
              if (!dataUrl || !dataUrl.startsWith('data:')) return '';
              const base64Len = dataUrl.length - (dataUrl.indexOf(',') + 1);
              const bytes = (base64Len * 3) / 4;
              if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
              return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
            };

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
                {/* Left Column: Playlists List & Create */}
                <div className="lg:col-span-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase flex items-center gap-1.5">
                      <ListMusic size={14} />
                      Playlists ({playlists.length})
                    </span>
                  </div>

                  <form onSubmit={handleAddPlaylist} className="flex gap-2">
                    <input
                      className={inputCls}
                      placeholder="New playlist name..."
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm inline-flex items-center gap-1 shrink-0 transition-colors"
                    >
                      <Plus size={13} />
                      Add
                    </button>
                  </form>

                  <div className="flex flex-col gap-1.5 max-h-[54vh] overflow-y-auto atelier-scroll pr-1">
                    {playlists.map((pl, idx) => {
                      const active = idx === safePlIdx;
                      const isDefault = pl.id === audioData.activePlaylistId;
                      return (
                        <div
                          key={pl.id || idx}
                          className={`rounded-sm border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-espresso border-burnished-brass text-parchment'
                              : 'bg-espresso/50 border-outline-variant text-sand hover:text-parchment'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedPlaylistIdx(idx)}
                            className="flex-1 min-w-0 text-left flex flex-col gap-0.5 cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-body text-body-sm font-medium truncate">
                                {pl.name}
                              </span>
                              {isDefault && (
                                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-xs border border-burnished-brass/50 bg-walnut text-burnished-brass tracking-wider uppercase shrink-0">
                                  Default
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-sand/75">
                              {pl.tracks?.length || 0} {(pl.tracks?.length || 0) === 1 ? 'song' : 'songs'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeletePlaylist(idx)}
                            title={`Delete playlist ${pl.name}`}
                            aria-label={`Delete playlist ${pl.name}`}
                            className="p-1.5 rounded-sm border border-transparent hover:border-red-900/70 hover:bg-red-950/40 text-sand/70 hover:text-red-200 transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}

                    {playlists.length === 0 && (
                      <div className="p-4 rounded-sm border border-outline-variant/60 bg-espresso/40 text-center font-body text-body-sm text-sand">
                        No playlists yet. Create one above to start adding songs.
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Selected Playlist Editor & Songs */}
                <div className="lg:col-span-8 flex flex-col gap-4">
                  {currentPl ? (
                    <>
                      {/* Playlist Metadata */}
                      <div className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase">
                            Editing Playlist
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              patch((d) => {
                                ensureAudio(d);
                                d.audio.activePlaylistId = currentPl.id;
                                d.audio.activeTrackId = currentPl.tracks?.[0]?.id || '';
                              });
                              showNotice(`"${currentPl.name}" set as default playlist.`);
                            }}
                            disabled={audioData.activePlaylistId === currentPl.id}
                            className={`${btnSmallCls} ${
                              audioData.activePlaylistId === currentPl.id
                                ? 'border-burnished-brass/60 text-burnished-brass cursor-default opacity-90'
                                : ''
                            }`}
                          >
                            {audioData.activePlaylistId === currentPl.id
                              ? '✓ Default Playlist'
                              : 'Set as Default Playlist'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>Playlist Name</label>
                            <input
                              className={inputCls}
                              value={currentPl.name || ''}
                              onChange={(e) =>
                                patch((d) => {
                                  ensureAudio(d);
                                  if (d.audio.playlists[safePlIdx]) {
                                    d.audio.playlists[safePlIdx].name = e.target.value;
                                  }
                                })
                              }
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Description</label>
                            <input
                              className={inputCls}
                              placeholder="Optional quiet note about this playlist..."
                              value={currentPl.description || ''}
                              onChange={(e) =>
                                patch((d) => {
                                  ensureAudio(d);
                                  if (d.audio.playlists[safePlIdx]) {
                                    d.audio.playlists[safePlIdx].description = e.target.value;
                                  }
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>

                      {/* Add Song Form */}
                      <form
                        onSubmit={handleAddTrack}
                        className="p-gutter-md rounded-sm bg-espresso/60 border border-burnished-brass/40 flex flex-col gap-3"
                      >
                        <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase flex items-center gap-1.5">
                          <Music size={13} />
                          + Add Song to &ldquo;{currentPl.name}&rdquo;
                        </span>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>Song Title</label>
                            <input
                              className={inputCls}
                              placeholder="e.g. Debussy — Clair de Lune"
                              value={newTrackForm.title}
                              onChange={(e) =>
                                setNewTrackForm((p) => ({ ...p, title: e.target.value }))
                              }
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Artist / Composer</label>
                            <input
                              className={inputCls}
                              placeholder="e.g. Claude Debussy"
                              value={newTrackForm.artist}
                              onChange={(e) =>
                                setNewTrackForm((p) => ({ ...p, artist: e.target.value }))
                              }
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label className={labelCls}>Audio URL (.mp3 / .ogg / .wav / .m4a)</label>
                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            {newTrackForm.url.startsWith('data:') ? (
                              <div className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm bg-walnut border border-burnished-brass/50 font-mono text-[11px] text-burnished-brass">
                                <span className="truncate">
                                  Uploaded: {newTrackForm.fileName || 'local audio'}{' '}
                                  {newTrackForm.fileSize > 0
                                    ? `(${(newTrackForm.fileSize / (1024 * 1024)).toFixed(2)} MB)`
                                    : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setNewTrackForm((p) => ({
                                      ...p,
                                      url: '',
                                      fileName: '',
                                      fileSize: 0,
                                    }))
                                  }
                                  className="text-sand hover:text-parchment underline shrink-0"
                                >
                                  Clear
                                </button>
                              </div>
                            ) : (
                              <input
                                className={monoInputCls}
                                placeholder="https://..."
                                value={newTrackForm.url}
                                onChange={(e) =>
                                  setNewTrackForm((p) => ({ ...p, url: e.target.value }))
                                }
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => audioFileInputRef.current?.click()}
                              className={`${btnSmallCls} inline-flex items-center gap-1.5 py-1.5 shrink-0`}
                            >
                              <Upload size={13} />
                              Upload File
                            </button>
                            <input
                              ref={audioFileInputRef}
                              type="file"
                              accept="audio/*"
                              className="hidden"
                              onChange={handleAudioFileUpload}
                            />
                          </div>
                          {newTrackForm.fileSize > 8 * 1024 * 1024 && (
                            <p className="font-mono text-[10.5px] text-amber-300">
                              Warning: This file is over 8 MB. Embedding large audio in local storage or atelierContent.json can slow down loading; an external URL is recommended.
                            </p>
                          )}
                        </div>

                        <button
                          type="submit"
                          className="self-start px-4 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Plus size={14} />
                          Add Song to Playlist
                        </button>
                      </form>

                      {/* Songs List */}
                      <div className="flex flex-col gap-2">
                        <span className={labelCls}>
                          Songs in Playlist ({tracks.length})
                        </span>
                        {tracks.length === 0 ? (
                          <div className="p-4 rounded-sm border border-outline-variant/60 bg-espresso/40 text-center font-body text-body-sm text-sand">
                            No songs in this playlist yet. Add one above.
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2 max-h-[40vh] overflow-y-auto atelier-scroll pr-1">
                            {tracks.map((track, tIdx) => {
                              const isUploaded = Boolean(track.url?.startsWith('data:'));
                              const isDefaultTrack =
                                audioData.activePlaylistId === currentPl.id &&
                                audioData.activeTrackId === track.id;
                              return (
                                <div
                                  key={track.id || tIdx}
                                  className="p-2.5 rounded-sm bg-espresso/60 border border-outline-variant flex flex-col gap-2"
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      className={inputCls}
                                      placeholder="Song title"
                                      value={track.title || ''}
                                      onChange={(e) =>
                                        patch((d) => {
                                          ensureAudio(d);
                                          const trk = d.audio.playlists[safePlIdx]?.tracks?.[tIdx];
                                          if (trk) trk.title = e.target.value;
                                        })
                                      }
                                    />
                                    <input
                                      className={inputCls}
                                      placeholder="Artist / composer"
                                      value={track.artist || ''}
                                      onChange={(e) =>
                                        patch((d) => {
                                          ensureAudio(d);
                                          const trk = d.audio.playlists[safePlIdx]?.tracks?.[tIdx];
                                          if (trk) trk.artist = e.target.value;
                                        })
                                      }
                                    />
                                  </div>

                                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                    {isUploaded ? (
                                      <div className="flex-1 flex items-center justify-between gap-2 px-2.5 py-1 rounded-sm bg-walnut border border-outline-variant/70 font-mono text-[11px] text-sand">
                                        <span>
                                          Uploaded local audio ({formatDataUrlSize(track.url)})
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            patch((d) => {
                                              ensureAudio(d);
                                              const trk = d.audio.playlists[safePlIdx]?.tracks?.[tIdx];
                                              if (trk) trk.url = '';
                                            })
                                          }
                                          className="text-burnished-brass hover:text-brass-soft underline shrink-0"
                                        >
                                          Switch to URL
                                        </button>
                                      </div>
                                    ) : (
                                      <input
                                        className={`${monoInputCls} text-[11px]`}
                                        placeholder="https://..."
                                        value={track.url || ''}
                                        onChange={(e) =>
                                          patch((d) => {
                                            ensureAudio(d);
                                            const trk = d.audio.playlists[safePlIdx]?.tracks?.[tIdx];
                                            if (trk) trk.url = e.target.value;
                                          })
                                        }
                                      />
                                    )}

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          patch((d) => {
                                            ensureAudio(d);
                                            d.audio.activePlaylistId = currentPl.id;
                                            d.audio.activeTrackId = track.id;
                                          });
                                          showNotice(`"${track.title}" set as default starting track.`);
                                        }}
                                        title={isDefaultTrack ? 'Default starting track' : 'Set as default starting track'}
                                        className={`px-2 py-1 rounded-sm border font-mono text-[10px] transition-colors cursor-pointer ${
                                          isDefaultTrack
                                            ? 'border-burnished-brass/60 bg-walnut text-burnished-brass'
                                            : 'border-outline-variant bg-espresso text-sand hover:text-parchment hover:border-burnished-brass'
                                        }`}
                                      >
                                        {isDefaultTrack ? 'Default' : 'Set Default'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveTrack(tIdx, -1)}
                                        disabled={tIdx === 0}
                                        title="Move up"
                                        aria-label="Move song up"
                                        className="p-1.5 rounded-sm border border-outline-variant bg-espresso text-sand hover:text-parchment hover:border-burnished-brass disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowUp size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleMoveTrack(tIdx, 1)}
                                        disabled={tIdx === tracks.length - 1}
                                        title="Move down"
                                        aria-label="Move song down"
                                        className="p-1.5 rounded-sm border border-outline-variant bg-espresso text-sand hover:text-parchment hover:border-burnished-brass disabled:opacity-30 cursor-pointer"
                                      >
                                        <ArrowDown size={12} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteTrack(tIdx)}
                                        title="Delete song"
                                        aria-label={`Delete ${track.title}`}
                                        className="p-1.5 rounded-sm border border-red-900/70 bg-red-950/40 text-red-200 hover:bg-red-900/50 cursor-pointer"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="p-6 rounded-sm border border-outline-variant/60 bg-espresso/40 text-center font-body text-body-sm text-sand">
                      Create a playlist on the left to add and organize ambient songs.
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 7: AI & API KEY (localStorage only, never included in atelierContent.json) */}
          {activeTab === 'ai-api' && (
            <div className="max-w-2xl flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline-variant/60">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-sm bg-burnished-brass flex items-center justify-center text-on-burnished-brass shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h3 className="font-headline text-title-md text-parchment leading-tight">
                      AI Mockup &amp; Gemini API Settings
                    </h3>
                    <p className="font-body text-body-sm text-sand">
                      Bring your own Google Gemini API key (browser-direct, passcode-gated)
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-[10px] px-2.5 py-1 rounded-xs border uppercase tracking-wider ${
                    apiKey.trim()
                      ? 'bg-emerald-950/50 border-emerald-700/70 text-emerald-300'
                      : 'bg-espresso/70 border-outline-variant text-sand'
                  }`}
                >
                  {apiKey.trim() ? '● API Key Configured' : '○ Not Configured'}
                </span>
              </div>

              {/* API Key Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sm-gemini-api-key-input"
                    className="font-mono text-mono-sm text-sand flex items-center gap-1"
                  >
                    <Key size={12} className="text-burnished-brass" />
                    GEMINI API KEY
                  </label>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="font-label text-label-sm text-burnished-brass hover:text-brass-soft flex items-center gap-1"
                  >
                    <span>Get API key</span>
                    <ExternalLink size={10} />
                  </a>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="sm-gemini-api-key-input"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => {
                      setApiKey(e.target.value);
                      if (testResult) setTestResult(null);
                    }}
                    placeholder="AIza..."
                    autoComplete="off"
                    spellCheck="false"
                    className="w-full pr-10 pl-3 py-2 text-xs font-mono border border-outline-variant rounded-sm bg-espresso text-parchment placeholder:text-sand/50 focus:outline-none focus:border-burnished-brass transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    title={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2 p-1 rounded text-sand hover:text-parchment transition-colors"
                  >
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {/* Model Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sm-gemini-model-select"
                  className="font-mono text-mono-sm text-sand block"
                >
                  IMAGE EXTRACTION MODEL
                </label>
                <select
                  id="sm-gemini-model-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-mono-sm border border-outline-variant rounded-sm bg-espresso text-parchment focus:outline-none focus:border-burnished-brass transition-colors"
                >
                  {GEMINI_IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.id}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL_VALUE}>Custom Model ID</option>
                </select>

                {selectedModel === CUSTOM_MODEL_VALUE && (
                  <div className="pt-1">
                    <input
                      type="text"
                      value={customModel}
                      onChange={(e) => setCustomModel(e.target.value)}
                      placeholder="e.g. gemini-2.5-flash-image"
                      spellCheck="false"
                      className="w-full px-3 py-1.5 text-xs font-mono border border-outline-variant rounded-sm bg-espresso text-parchment placeholder:text-sand/50 focus:outline-none focus:border-burnished-brass transition-colors"
                    />
                  </div>
                )}
              </div>

              {/* Test Connection */}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleTestGemini}
                  disabled={isTesting}
                  className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-outline-variant bg-espresso hover:border-burnished-brass disabled:opacity-60 disabled:cursor-not-allowed text-parchment font-label text-label-sm transition-colors"
                >
                  <RefreshCw
                    size={13}
                    className={isTesting ? 'animate-spin text-burnished-brass' : 'text-sand'}
                  />
                  <span>{isTesting ? 'Testing Connection...' : 'Test Connection'}</span>
                </button>

                {testResult && (
                  <div
                    className={`flex items-start gap-2 p-2.5 rounded-sm border text-[11px] leading-snug ${
                      testResult.ok
                        ? 'bg-emerald-950/50 border-emerald-800/70 text-emerald-200'
                        : 'bg-rose-950/50 border-rose-800/70 text-rose-200'
                    }`}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-400" />
                    ) : (
                      <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                    )}
                    <div className="space-y-0.5">
                      {testResult.ok ? (
                        <>
                          <p className="font-bold">
                            Connected! {testResult.modelCount} model{testResult.modelCount === 1 ? '' : 's'} accessible{' '}
                            ({testResult.imageModels.length} image model{testResult.imageModels.length === 1 ? '' : 's'} detected).
                          </p>
                          {testResult.imageModels.length > 0 && (
                            <p className="text-[10px] font-mono text-emerald-300/90 break-all">
                              {testResult.imageModels.join(', ')}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="font-semibold">{testResult.error}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Row */}
              <div className="pt-2 border-t border-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleClearGemini}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-rose-900/70 bg-espresso hover:bg-rose-950/50 text-rose-300 font-label text-label-sm transition-colors"
                >
                  <Trash2 size={13} />
                  <span>Clear Key</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveGemini}
                  className="px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>Save API Settings</span>
                </button>
              </div>

              {/* Privacy & Export Safety Note */}
              <div className="bg-espresso/60 border border-outline-variant/60 rounded-sm p-3.5 flex items-start gap-2.5 font-body text-body-sm text-sand leading-relaxed">
                <ShieldCheck size={16} className="shrink-0 mt-0.5 text-burnished-brass" />
                <div className="space-y-1.5">
                  <p>
                    <span className="font-medium text-parchment">Local &amp; Export-Safe Privacy:</span> Your API key is stored only in this browser&apos;s{' '}
                    <code className="font-mono text-[10px] bg-walnut px-1 py-0.5 rounded-xs text-brass-soft">localStorage</code>{' '}
                    and sent directly to{' '}
                    <code className="font-mono text-[10px] bg-walnut px-1 py-0.5 rounded-xs text-brass-soft">generativelanguage.googleapis.com</code>{' '}
                    with no backend server. It is <strong className="font-medium text-parchment">never included</strong> when you click{' '}
                    <strong className="font-medium text-parchment">Export atelierContent.json</strong>.
                  </p>
                  <p>
                    <span className="font-medium text-parchment">Quota Note:</span> Gemini image-generation models require an API key with image-generation quota / billing enabled in Google AI Studio.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer tip */}
        <footer className="shrink-0 px-gutter-lg py-2 bg-espresso/70 border-t border-outline-variant/60 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-sand">
            Shortcut: Ctrl + Shift + M / E or double-click the BeSimcha logo to open anytime.
          </span>
          <span className="font-mono text-[10px] text-sand/80">
            To publish permanently: Export atelierContent.json → replace src/data/atelierContent.json → run npm run build.
          </span>
        </footer>
      </div>
    </div>
  );
};
