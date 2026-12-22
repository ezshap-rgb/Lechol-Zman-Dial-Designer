import React, { useState, useEffect } from 'react';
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
  X,
  Check,
} from 'lucide-react';
import {
  GEMINI_IMAGE_MODELS,
  DEFAULT_GEMINI_MODEL,
  getGeminiConfig,
  saveGeminiConfig,
  clearGeminiConfig,
  testGeminiConnection,
} from '../utils/aiPartExtractor.js';

const CUSTOM_MODEL_VALUE = '__custom__';

export const AiSettingsModal = ({ isOpen, onClose, onSaved }) => {
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState(DEFAULT_GEMINI_MODEL);
  const [customModel, setCustomModel] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen]);

  if (!isOpen) return null;

  const resolvedModel =
    selectedModel === CUSTOM_MODEL_VALUE
      ? customModel.trim() || DEFAULT_GEMINI_MODEL
      : selectedModel;

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const result = await testGeminiConnection(apiKey);
    setTestResult(result);
    setIsTesting(false);
  };

  const handleSave = () => {
    saveGeminiConfig({ apiKey, model: resolvedModel });
    onSaved?.();
    onClose?.();
  };

  const handleClearKey = () => {
    clearGeminiConfig();
    setApiKey('');
    setSelectedModel(DEFAULT_GEMINI_MODEL);
    setCustomModel('');
    setTestResult(null);
    onSaved?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-espresso/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-walnut rounded-md border border-burnished-brass/30 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3 border-b border-outline-variant/60 flex items-center justify-between bg-espresso/70">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-sm bg-burnished-brass flex items-center justify-center text-on-burnished-brass">
              <Sparkles size={15} />
            </div>
            <div>
              <h2 className="font-headline text-title-md text-parchment leading-tight">
                AI Mockup &amp; API Settings
              </h2>
              <p className="font-body text-body-sm text-sand">
                Bring your own Google Gemini API key (browser-direct, no backend)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close AI Settings"
            className="w-8 h-8 rounded-full flex items-center justify-center text-sand hover:text-parchment hover:bg-walnut transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto atelier-scroll flex-1 space-y-4">
          {/* API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key-input"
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
                id="gemini-api-key-input"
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
              htmlFor="gemini-model-select"
              className="font-mono text-mono-sm text-sand block"
            >
              IMAGE EXTRACTION MODEL
            </label>
            <select
              id="gemini-model-select"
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
              onClick={handleTestConnection}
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
                        Connected! {testResult.modelCount} model{testResult.modelCount === 1 ? '' : 's'} accessible
                        {' '}({testResult.imageModels.length} image model{testResult.imageModels.length === 1 ? '' : 's'} detected).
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

          {/* Privacy & Billing Note */}
          <div className="bg-espresso/60 border border-outline-variant/60 rounded-sm p-3 flex items-start gap-2.5 font-body text-body-sm text-sand leading-relaxed">
            <ShieldCheck size={16} className="shrink-0 mt-0.5 text-burnished-brass" />
            <div className="space-y-1">
              <p>
                <span className="font-medium text-parchment">Local &amp; Direct Privacy:</span> Your API key is stored only in this browser&apos;s <code className="font-mono text-[10px] bg-walnut px-1 py-0.5 rounded-xs text-brass-soft">localStorage</code> and sent directly to <code className="font-mono text-[10px] bg-walnut px-1 py-0.5 rounded-xs text-brass-soft">generativelanguage.googleapis.com</code> with no backend server.
              </p>
              <p>
                <span className="font-medium text-parchment">Quota Note:</span> Gemini image-generation models require an API key with image-generation quota / billing enabled in Google AI Studio.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-outline-variant/60 bg-espresso/70 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClearKey}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-sm border border-rose-900/70 bg-espresso hover:bg-rose-950/50 text-rose-300 font-label text-label-sm transition-colors"
          >
            <Trash2 size={13} />
            <span>Clear Key</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-sm border border-outline-variant bg-walnut text-sand hover:text-parchment font-label text-label-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm transition-colors flex items-center gap-1"
            >
              <Check size={14} />
              <span>Save Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
