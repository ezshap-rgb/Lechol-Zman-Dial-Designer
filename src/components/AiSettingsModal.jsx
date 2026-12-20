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
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-3 border-b flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-orange-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles size={15} />
            </div>
            <div>
              <h2 className="text-xs lg:text-sm font-black uppercase tracking-wider text-slate-800">
                AI Part Extractor Settings
              </h2>
              <p className="text-[10px] text-slate-500 font-medium">
                Bring your own Google Gemini API key (browser-direct, no backend)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close AI Settings"
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key-input"
                className="text-[10px] font-black uppercase tracking-wider text-slate-600 flex items-center gap-1"
              >
                <Key size={12} className="text-orange-600" />
                Gemini API Key
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-[10px] font-bold text-orange-600 hover:text-orange-700 hover:underline flex items-center gap-1"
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
                className="w-full pr-10 pl-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                title={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2 p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          {/* Model Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="gemini-model-select"
              className="text-[10px] font-black uppercase tracking-wider text-slate-600 block"
            >
              Image Extraction Model
            </label>
            <select
              id="gemini-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 transition-all"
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
                  className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/40 focus:border-orange-500 transition-all"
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
              className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed text-slate-700 text-xs font-bold shadow-sm transition-colors"
            >
              <RefreshCw
                size={13}
                className={isTesting ? 'animate-spin text-orange-600' : 'text-slate-500'}
              />
              <span>{isTesting ? 'Testing Connection...' : 'Test Connection'}</span>
            </button>

            {testResult && (
              <div
                className={`flex items-start gap-2 p-2.5 rounded-xl border text-[11px] leading-snug ${
                  testResult.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                )}
                <div className="space-y-0.5">
                  {testResult.ok ? (
                    <>
                      <p className="font-bold">
                        Connected! {testResult.modelCount} model{testResult.modelCount === 1 ? '' : 's'} accessible
                        {' '}({testResult.imageModels.length} image model{testResult.imageModels.length === 1 ? '' : 's'} detected).
                      </p>
                      {testResult.imageModels.length > 0 && (
                        <p className="text-[10px] font-mono text-emerald-700/90 break-all">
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
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start gap-2.5 text-[10px] text-slate-600 leading-relaxed">
            <ShieldCheck size={16} className="shrink-0 mt-0.5 text-slate-500" />
            <div className="space-y-1">
              <p>
                <span className="font-bold text-slate-700">Local &amp; Direct Privacy:</span> Your API key is stored only in this browser&apos;s <code className="font-mono text-[9px] bg-slate-200/70 px-1 py-0.5 rounded">localStorage</code> and sent directly to <code className="font-mono text-[9px] bg-slate-200/70 px-1 py-0.5 rounded">generativelanguage.googleapis.com</code> with no backend server.
              </p>
              <p>
                <span className="font-bold text-slate-700">Quota Note:</span> Gemini image-generation models require an API key with image-generation quota / billing enabled in Google AI Studio.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t bg-slate-50 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClearKey}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-bold transition-colors"
          >
            <Trash2 size={13} />
            <span>Clear Key</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-md transition-colors flex items-center gap-1"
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
