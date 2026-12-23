import React, { useState, useEffect, useMemo } from 'react';
import { X, Copy, Check, Download, ImageDown, Sparkles } from 'lucide-react';
import { resolveAtelierImage } from '../../data/atelierAssets.js';
import {
  assembleAiPrompt,
  downloadGalleryImage,
  downloadSelectedImages,
  exportMoodboardPng,
} from '../../utils/imagineUtils.js';

export const ImagineExportModal = ({
  isOpen,
  onClose,
  template,
  words = [],
  selectedImages = [],
  note = '',
  onChangeNote,
}) => {
  const autoPrompt = useMemo(
    () => assembleAiPrompt({ template, words, selectedImages, note }),
    [template, words, selectedImages, note]
  );

  const [modalStep, setModalStep] = useState('intro'); // 'intro' | 'packager'
  const [promptText, setPromptText] = useState(autoPrompt);
  const [isCustomEdited, setIsCustomEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imgStatus, setImgStatus] = useState('');
  const [boardStatus, setBoardStatus] = useState('');

  useEffect(() => {
    if (isOpen && !isCustomEdited) {
      setPromptText(autoPrompt);
    }
  }, [isOpen, autoPrompt, isCustomEdited]);

  useEffect(() => {
    if (isOpen) {
      setModalStep('intro');
      setCopied(false);
      setImgStatus('');
      setBoardStatus('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = promptText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadAll = async () => {
    if (!selectedImages.length) return;
    setImgStatus('Downloading…');
    const res = await downloadSelectedImages(selectedImages, resolveAtelierImage);
    if (res.downloaded > 0 || res.openedTabs > 0) {
      setImgStatus(
        res.openedTabs > 0
          ? `${res.downloaded} saved · ${res.openedTabs} opened`
          : `Saved ${res.downloaded}`
      );
    } else {
      setImgStatus('Blocked by host');
    }
    setTimeout(() => setImgStatus(''), 2500);
  };

  const handleExportMoodboard = async () => {
    setBoardStatus('Rendering…');
    try {
      await exportMoodboardPng({
        words,
        selectedImages,
        note,
        resolveFn: resolveAtelierImage,
      });
      setBoardStatus('Saved PNG ✓');
    } catch {
      setBoardStatus('Export failed');
    }
    setTimeout(() => setBoardStatus(''), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="imagine-export-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-[70] bg-espresso/85 backdrop-blur-md flex items-center justify-center p-gutter-md md:p-gutter-lg"
    >
      <div
        className={`w-full ${
          modalStep === 'intro' ? 'max-w-2xl' : 'max-w-4xl'
        } max-h-[88vh] bg-walnut border border-burnished-brass/50 rounded-md overflow-hidden flex flex-col transition-all`}
      >
        {/* Header */}
        <header className="shrink-0 px-gutter-lg py-3 bg-espresso/85 border-b border-outline-variant/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-sm bg-burnished-brass text-on-burnished-brass flex items-center justify-center shrink-0">
              <Sparkles size={14} />
            </span>
            <div className="min-w-0">
              <span className="block font-mono text-[10px] text-burnished-brass tracking-[0.2em] uppercase">
                {modalStep === 'intro'
                  ? 'How It Works · Continue in AI'
                  : 'AI Experimentation Packager'}
              </span>
              <h2
                id="imagine-export-title"
                className="font-display text-headline-sm text-parchment leading-tight truncate"
              >
                {modalStep === 'intro'
                  ? 'Continue Creating in AI'
                  : 'Export Creative Seed for AI'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export for AI modal"
            className="w-8 h-8 rounded-full border border-outline-variant flex items-center justify-center text-sand hover:text-parchment hover:border-burnished-brass transition-colors"
          >
            <X size={15} />
          </button>
        </header>

        {modalStep === 'intro' ? (
          <>
            {/* Explanation & Instruction Card */}
            <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
              <p className="font-body text-body-md text-sand leading-relaxed">
                The words and visual references you gathered in{' '}
                <span className="text-parchment font-medium">Imagine</span> can now be handed to an external AI (ChatGPT, Claude, Gemini, or any creative chat) to brainstorm dial palettes, surface textures, layouts, and concept directions before you start drafting.
              </p>

              <div className="flex flex-col gap-gutter-sm">
                {[
                  {
                    step: '01',
                    title: 'Copy Your Creative Brief',
                    body: 'We assemble your selected Spark words, visual aphorisms, and any personal note into a ready-to-paste watchmaking prompt you can edit freely.',
                  },
                  {
                    step: '02',
                    title: 'Attach Your Visuals',
                    body: 'If you selected visual references in Stage II, download them individually—or export them together as one Moodboard Card PNG—and drop them into your AI chat alongside the prompt.',
                  },
                  {
                    step: '03',
                    title: 'Return to the Workbench',
                    body: 'Bring the directions you love back here to draft your dial at true millimeter scale inside Dial Studio and Watch Builder.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="p-gutter-md rounded-sm bg-espresso/75 border border-outline-variant/70 flex items-start gap-gutter-md"
                  >
                    <span className="font-mono text-mono-sm text-burnished-brass tracking-widest shrink-0 pt-0.5">
                      {item.step}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <h3 className="font-headline text-title-md text-parchment leading-snug">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-sm text-sand leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="px-gutter-md py-2 rounded-sm bg-espresso/60 border border-outline-variant/60 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-sand">
                <span>
                  READY TO PACKAGE:{' '}
                  <span className="text-burnished-brass">{words.length}</span> Spark{' '}
                  {words.length === 1 ? 'word' : 'words'} ·{' '}
                  <span className="text-burnished-brass">{selectedImages.length}</span> Reference{' '}
                  {selectedImages.length === 1 ? 'image' : 'images'}
                </span>
                <span className="text-sand/70">Next: Edit prompt &amp; download assets</span>
              </div>
            </div>

            <footer className="shrink-0 px-gutter-lg py-3 bg-espresso/85 border-t border-outline-variant/70 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-sm border border-outline-variant text-sand hover:text-parchment hover:border-outline font-label text-label-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setModalStep('packager')}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm font-medium transition-colors"
              >
                Export Prompt &amp; Assets →
              </button>
            </footer>
          </>
        ) : (
          <>
            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto atelier-scroll p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              {/* Left: Seed Words, Note & Selected Images */}
              <div className="lg:col-span-5 flex flex-col gap-gutter-md min-w-0">
                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-[10.5px] text-sand tracking-wider uppercase">
                    Selected Spark Words ({words.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {words.length > 0 ? (
                      words.map((w) => (
                        <span
                          key={w}
                          className="px-2 py-0.5 rounded-sm bg-espresso border border-burnished-brass/60 text-parchment font-label text-label-sm"
                        >
                          {w}
                        </span>
                      ))
                    ) : (
                      <span className="font-body text-body-sm text-sand/70 italic">
                        No words selected yet.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="imagine-export-note"
                    className="font-mono text-[10.5px] text-sand tracking-wider uppercase"
                  >
                    Anything else to carry in?
                  </label>
                  <input
                    id="imagine-export-note"
                    type="text"
                    value={note}
                    onChange={(e) => onChangeNote?.(e.target.value)}
                    placeholder="e.g. 38mm dress case, Hebrew numerals, matte finish…"
                    className="w-full bg-espresso border border-outline-variant rounded-sm px-2.5 py-1.5 font-body text-body-sm text-parchment placeholder:text-sand/45 focus:border-burnished-brass focus:ring-0 outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5 min-h-0">
                  <span className="font-mono text-[10.5px] text-sand tracking-wider uppercase">
                    Selected Reference Images ({selectedImages.length})
                  </span>
                  {selectedImages.length > 0 ? (
                    <div className="flex flex-col gap-2 max-h-56 overflow-y-auto atelier-scroll pr-1">
                      {selectedImages.map((img) => {
                        const resolved = resolveAtelierImage(img.imageUrl);
                        return (
                          <div
                            key={img.id}
                            className="flex items-center gap-2.5 p-1.5 rounded-sm bg-espresso/80 border border-outline-variant/70"
                          >
                            <img
                              src={resolved}
                              alt={img.label || img.title}
                              className="w-14 h-10 object-cover rounded-xs shrink-0 bg-espresso"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="font-headline text-[13px] tracking-wider uppercase text-burnished-brass truncate">
                                {img.title}
                                {img.label ? ` · ${img.label}` : ''}
                              </div>
                              <div className="font-body text-[11.5px] text-sand truncate">
                                {img.aphorism}
                              </div>
                            </div>
                            <button
                              type="button"
                              title="Download image"
                              onClick={() => downloadGalleryImage(img, resolved)}
                              className="p-1.5 rounded-xs border border-outline-variant text-sand hover:text-parchment hover:border-burnished-brass transition-colors shrink-0"
                            >
                              <Download size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="font-body text-body-sm text-sand/70 italic">
                      No gallery images selected yet.
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Live Editable Prompt */}
              <div className="lg:col-span-7 flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="imagine-export-prompt"
                    className="font-mono text-[10.5px] text-sand tracking-wider uppercase"
                  >
                    Creative Brief Prompt (Editable)
                  </label>
                  {isCustomEdited && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomEdited(false);
                        setPromptText(autoPrompt);
                      }}
                      className="font-mono text-[10px] text-burnished-brass hover:text-brass-soft"
                    >
                      Reset to Auto
                    </button>
                  )}
                </div>
                <textarea
                  id="imagine-export-prompt"
                  value={promptText}
                  onChange={(e) => {
                    setIsCustomEdited(true);
                    setPromptText(e.target.value);
                  }}
                  className="flex-1 min-h-[260px] w-full bg-espresso border border-outline-variant rounded-sm p-3 font-mono text-[11.5px] leading-relaxed text-parchment focus:border-burnished-brass focus:ring-0 outline-none resize-none atelier-scroll"
                />
                <p className="font-body text-[11.5px] text-sand/75">
                  Drop the copied prompt alongside your downloaded images or moodboard card into any AI chat to explore three distinct dial directions.
                </p>
              </div>
            </div>

            {/* Footer Actions */}
            <footer className="shrink-0 px-gutter-lg py-3 bg-espresso/85 border-t border-outline-variant/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalStep('intro')}
                  className="px-2.5 py-1.5 rounded-sm border border-outline-variant text-sand hover:text-parchment hover:border-outline font-label text-label-sm transition-colors"
                >
                  ← Instructions
                </button>
                <button
                  type="button"
                  onClick={handleExportMoodboard}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-walnut border border-outline-variant hover:border-burnished-brass text-parchment font-label text-label-sm transition-colors"
                >
                  <ImageDown size={14} />
                  <span>{boardStatus || 'Download Moodboard Card (PNG)'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAll}
                  disabled={selectedImages.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-walnut border border-outline-variant hover:border-burnished-brass disabled:opacity-40 text-sand hover:text-parchment font-label text-label-sm transition-colors"
                >
                  <Download size={14} />
                  <span>{imgStatus || 'Download Images'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-sm bg-burnished-brass text-on-burnished-brass hover:bg-brass-soft font-label text-label-sm transition-colors"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Copied ✓' : 'Copy Prompt'}</span>
              </button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
};
