import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  SlidersHorizontal,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  buildExternalAIPrompt,
  parseExternalAIJson,
  getCurveParams,
  evaluateWatchValue,
  formatPriceApprox,
} from '../../utils/watchEngine.js';

const inputCls =
  'w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/50 focus:border-burnished-brass focus:ring-0 outline-none';

export const AiResearchHelperModal = ({
  isOpen,
  defaultMode = 'brand_line',
  allWatches = [],
  curveMode = 'calibrated',
  canAddDirectly = true,
  directAddLabel = 'Add Directly to Chart',
  onLoadIntoCalculator = null,
  onAddDirectly = null,
  onClose,
}) => {
  const [targetName, setTargetName] = useState('');
  const [mode, setMode] = useState(defaultMode);
  const [splitLines, setSplitLines] = useState(true);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [parseError, setParseError] = useState('');
  const [parsedItems, setParsedItems] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    setMode(defaultMode);
    setParseError('');
    setCopiedNotice('');
  }, [isOpen, defaultMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const promptText = useMemo(
    () => buildExternalAIPrompt(targetName.trim() || 'Seiko Alpinist SPB121', mode, splitLines),
    [targetName, mode, splitLines]
  );

  const curveParams = useMemo(
    () => getCurveParams(allWatches, curveMode),
    [allWatches, curveMode]
  );

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    const cleanTarget = targetName.trim();
    const finalPrompt = buildExternalAIPrompt(
      cleanTarget || 'Seiko Alpinist SPB121',
      mode,
      splitLines
    );
    try {
      await navigator.clipboard.writeText(finalPrompt);
      setCopiedNotice(
        cleanTarget
          ? `Prompt for "${cleanTarget}" copied to clipboard!`
          : 'Sample prompt copied to clipboard!'
      );
    } catch {
      const ta = document.createElement('textarea');
      ta.value = finalPrompt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopiedNotice('Prompt copied to clipboard!');
      } catch {
        setCopiedNotice('Select the preview box below to copy manually.');
        setShowPromptPreview(true);
      }
      document.body.removeChild(ta);
    }
    setTimeout(() => setCopiedNotice(''), 3400);
  };

  const handleParse = () => {
    setParseError('');
    setParsedItems([]);
    if (!rawJson.trim()) {
      setParseError('Paste the JSON array returned by the external AI first.');
      return;
    }
    try {
      const items = parseExternalAIJson(rawJson);
      setParsedItems(items);
    } catch (err) {
      setParseError(err.message || 'Could not parse JSON array.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] bg-espresso/85 backdrop-blur-sm flex items-center justify-center p-gutter-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Research Helper"
        className="w-full max-w-2xl bg-walnut border border-burnished-brass/50 rounded-md overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <header className="shrink-0 px-gutter-lg py-3 bg-espresso/85 border-b border-outline-variant/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-sm bg-burnished-brass text-on-burnished-brass flex items-center justify-center shrink-0">
              <Sparkles size={15} />
            </span>
            <div>
              <h2 className="font-display text-headline-sm text-parchment leading-tight">
                AI Research Helper
              </h2>
              <p className="font-mono text-[10px] text-sand tracking-wider">
                GENERATE RESEARCH PROMPT → PASTE EXTERNAL AI JSON
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Research Helper"
            className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
          >
            <X size={16} />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg flex flex-col gap-gutter-md">
          {/* STEP 1 */}
          <section className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase">
                Step 1 · Generate Research Prompt
              </span>
              {copiedNotice && (
                <span className="font-mono text-[10px] text-emerald-300 inline-flex items-center gap-1">
                  <CheckCircle2 size={12} /> {copiedNotice}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-7">
                <label
                  htmlFor="ai-research-target"
                  className="block font-mono text-[10px] text-sand tracking-wider uppercase mb-1"
                >
                  Watch or Brand Name
                </label>
                <input
                  id="ai-research-target"
                  type="text"
                  autoFocus
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  placeholder='e.g., "Seiko Alpinist SPB121" or "Certina"'
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-5">
                <span className="block font-mono text-[10px] text-sand tracking-wider uppercase mb-1">
                  Research Mode
                </span>
                <div className="grid grid-cols-2 bg-walnut border border-outline-variant rounded-sm p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode('brand_line')}
                    className={`py-1 rounded-xs font-label text-[11px] transition-colors ${
                      mode === 'brand_line'
                        ? 'bg-burnished-brass text-on-burnished-brass'
                        : 'text-sand hover:text-parchment'
                    }`}
                  >
                    Brand / Line
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('specific_watch')}
                    className={`py-1 rounded-xs font-label text-[11px] transition-colors ${
                      mode === 'specific_watch'
                        ? 'bg-burnished-brass text-on-burnished-brass'
                        : 'text-sand hover:text-parchment'
                    }`}
                  >
                    Specific Watch
                  </button>
                </div>
              </div>
            </div>

            {mode === 'brand_line' && (
              <label className="inline-flex items-center gap-2 font-body text-body-sm text-sand cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={splitLines}
                  onChange={(e) => setSplitLines(e.target.checked)}
                  className="rounded-xs border-outline-variant bg-espresso accent-burnished-brass"
                />
                <span>Split into separate lines if multiple movement types or precious metals exist</span>
              </label>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-3.5 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
              >
                {copiedNotice ? <Check size={14} /> : <Copy size={14} />}
                <span>Generate &amp; Copy Prompt</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPromptPreview((v) => !v)}
                className="px-2.5 py-1.5 rounded-sm border border-outline-variant bg-walnut text-sand hover:text-parchment font-mono text-[10px] inline-flex items-center gap-1 transition-colors"
              >
                {showPromptPreview ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                <span>{showPromptPreview ? 'Hide Prompt' : 'Preview Prompt'}</span>
              </button>
            </div>

            {showPromptPreview && (
              <textarea
                readOnly
                rows={8}
                value={promptText}
                onFocus={(e) => e.target.select()}
                className="w-full bg-espresso border border-outline-variant rounded-sm p-2.5 font-mono text-[10.5px] text-sand leading-relaxed outline-none"
              />
            )}
          </section>

          {/* STEP 2 */}
          <section className="p-gutter-md rounded-sm bg-espresso/60 border border-outline-variant/70 flex flex-col gap-3">
            <span className="font-mono text-[11px] text-burnished-brass tracking-wider uppercase">
              Step 2 · Paste &amp; Auto-Populate
            </span>

            <div>
              <label
                htmlFor="ai-research-json"
                className="block font-mono text-[10px] text-sand tracking-wider uppercase mb-1"
              >
                Paste External AI JSON Output
              </label>
              <textarea
                id="ai-research-json"
                rows={5}
                value={rawJson}
                onChange={(e) => {
                  setRawJson(e.target.value);
                  if (parseError) setParseError('');
                }}
                placeholder='Paste the JSON array [...] returned by ChatGPT, Gemini, or Claude (markdown ```json fences are stripped automatically)...'
                className="w-full bg-espresso border border-outline-variant rounded-sm p-2.5 font-mono text-[11px] text-parchment placeholder:text-sand/45 focus:border-burnished-brass outline-none resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleParse}
                className="px-3.5 py-1.5 rounded-sm border border-burnished-brass/80 bg-walnut hover:bg-burnished-brass/15 text-brass-soft font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <CheckCircle2 size={14} />
                <span>Parse &amp; Preview</span>
              </button>
              {rawJson && (
                <button
                  type="button"
                  onClick={() => {
                    setRawJson('');
                    setParsedItems([]);
                    setParseError('');
                  }}
                  className="px-2.5 py-1.5 text-sand/75 hover:text-parchment font-mono text-[10px]"
                >
                  Clear
                </button>
              )}
            </div>

            {parseError && (
              <div className="flex items-start gap-2 p-2.5 rounded-sm bg-rose-950/50 border border-rose-800/70 text-rose-200 font-body text-body-sm">
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-400" />
                <span>{parseError}</span>
              </div>
            )}

            {parsedItems.length > 0 && (
              <div className="flex flex-col gap-2 pt-1">
                <span className="font-mono text-[10px] text-emerald-300 tracking-wider uppercase">
                  ✓ Parsed {parsedItems.length} entr{parsedItems.length === 1 ? 'y' : 'ies'} ({curveParams.mode === 'ols' ? 'Live OLS' : 'Calibrated v3'} curve)
                </span>
                <div className="flex flex-col gap-2 max-h-56 overflow-y-auto atelier-scroll pr-1">
                  {parsedItems.map((item) => {
                    const ev = evaluateWatchValue(item, curveParams);
                    const deltaSign = ev.valueDelta >= 0 ? '+' : '';
                    return (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-sm bg-walnut border border-outline-variant/80 flex flex-col gap-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-label text-[13px] font-medium text-parchment truncate">
                              {item.brandLine}
                            </span>
                            {item.outlier && (
                              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded-xs border border-amber-500/70 bg-amber-950/40 text-amber-300">
                                ◆ OUTLIER
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] text-sand">
                            Class {item.classId} · {item.structuralClass}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 font-mono text-[10.5px]">
                          <span className="text-parchment">
                            EXEC <strong>{ev.executionScore}</strong>
                          </span>
                          <span className="text-sand">
                            PRICE {formatPriceApprox(ev.typicalPrice)}
                          </span>
                          <span className="text-sand">
                            EXP {ev.expectedExecution.toFixed(1)}
                          </span>
                          <span
                            className={
                              ev.valueDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }
                          >
                            Δ {deltaSign}
                            {ev.valueDelta.toFixed(1)}
                          </span>
                          <span className="text-burnished-brass">
                            RATING {ev.valueRating.toFixed(1)}/10
                          </span>
                        </div>

                        {item.comments && (
                          <p className="font-body text-[11.5px] text-sand/90 leading-snug">
                            {item.comments}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <footer className="shrink-0 px-gutter-lg py-3 bg-espresso/85 border-t border-outline-variant/70 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-sm border border-outline-variant bg-walnut text-sand hover:text-parchment font-label text-label-sm"
          >
            Close
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {parsedItems.length > 0 && onLoadIntoCalculator && (
              <button
                type="button"
                onClick={() => {
                  onLoadIntoCalculator(parsedItems[0]);
                  onClose?.();
                }}
                className="px-3 py-1.5 rounded-sm border border-outline-variant bg-walnut hover:border-burnished-brass text-parchment font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal size={13} />
                <span>Load into Calculator</span>
              </button>
            )}
            {parsedItems.length > 0 && canAddDirectly && onAddDirectly && (
              <button
                type="button"
                onClick={() => {
                  onAddDirectly(parsedItems);
                  setRawJson('');
                  setParsedItems([]);
                  onClose?.();
                }}
                className="px-3.5 py-1.5 rounded-sm bg-burnished-brass hover:bg-brass-soft text-on-burnished-brass font-label text-label-sm inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus size={14} />
                <span>{directAddLabel}</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
