const STORAGE_KEY = 'lechol_zman_gemini_config';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-image-preview';

export const GEMINI_IMAGE_MODELS = [
  { id: 'gemini-3.1-flash-image-preview', name: 'Gemini 3.1 Flash Image (Recommended)' },
  { id: 'gemini-2.5-flash-image', name: 'Gemini 2.5 Flash Image' },
  { id: 'gemini-3-pro-image-preview', name: 'Gemini 3 Pro Image (High Detail)' },
];

export const CHROMA_OPTIONS = [
  { name: 'bright magenta', label: 'Magenta', hex: '#FF00FF' },
  { name: 'bright green', label: 'Green', hex: '#00FF00' },
  { name: 'pure white', label: 'White', hex: '#FFFFFF' },
];

function getSafeStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof localStorage !== 'undefined') {
      return localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getGeminiConfig() {
  const defaults = { apiKey: '', model: DEFAULT_GEMINI_MODEL };
  const storage = getSafeStorage();
  if (!storage) return defaults;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const apiKey = typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
    const model = typeof parsed?.model === 'string' && parsed.model.trim()
      ? parsed.model.trim()
      : DEFAULT_GEMINI_MODEL;
    return { apiKey, model };
  } catch {
    return defaults;
  }
}

export function saveGeminiConfig({ apiKey = '', model = DEFAULT_GEMINI_MODEL } = {}) {
  const normalized = {
    apiKey: typeof apiKey === 'string' ? apiKey.trim() : '',
    model: typeof model === 'string' && model.trim() ? model.trim() : DEFAULT_GEMINI_MODEL,
  };
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota or sandbox errors
    }
  }
  return normalized;
}

export function clearGeminiConfig() {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasGeminiApiKey() {
  return Boolean(getGeminiConfig().apiKey?.trim());
}

async function parseErrorMessage(response) {
  try {
    const data = await response.json();
    const message = data?.error?.message;
    if (typeof message === 'string' && message.trim()) {
      return message.trim();
    }
  } catch {
    // Response may not be JSON
  }
  return '';
}

export async function testGeminiConnection(apiKey) {
  const key = typeof apiKey === 'string' ? apiKey.trim() : '';
  if (!key) {
    return { ok: false, error: 'Please enter a Gemini API key.' };
  }

  try {
    const response = await fetch(`${GEMINI_API_BASE}/models`, {
      method: 'GET',
      headers: {
        'x-goog-api-key': key,
      },
    });

    if (!response.ok) {
      const apiMessage = await parseErrorMessage(response);
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        return {
          ok: false,
          error: apiMessage
            ? `Invalid or unauthorized API key (${response.status}): ${apiMessage}`
            : `Invalid or unauthorized API key (HTTP ${response.status}). Please verify your key in Google AI Studio.`,
        };
      }
      return {
        ok: false,
        error: apiMessage
          ? `Connection failed (HTTP ${response.status}): ${apiMessage}`
          : `Connection failed (HTTP ${response.status}).`,
      };
    }

    const data = await response.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const imageModels = models
      .map((m) => (typeof m?.name === 'string' ? m.name.replace(/^models\//, '') : ''))
      .filter((id) => id && id.toLowerCase().includes('image'));

    return {
      ok: true,
      modelCount: models.length,
      imageModels,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Network error: ${err?.message || 'Unable to reach generativelanguage.googleapis.com.'}`,
    };
  }
}

export function buildPartExtractionPrompt(
  partType,
  chromaColorName = 'bright magenta',
  chromaHex = '#FF00FF',
  customInstruction = ''
) {
  const prompts = {
    case: `Isolate ONLY the watch case, lugs, crown, and bezel straight-on from the photo. Completely remove the watch strap/band, the watch dial face, the hour markers, and the watch hands. Fill BOTH the entire exterior background AND the circular interior dial opening with flat, uniform, solid ${chromaColorName} (${chromaHex}) with zero shadows, zero gradients, and zero reflections on the ${chromaColorName} background. Keep the metal/bezel details, lighting, and exact proportions crisp and centered.`,
    band: `Isolate ONLY the full watch strap/band aligned vertically (12 o'clock at top, 6 o'clock at bottom). Completely remove the watch case, dial, hands, and any background. Place the isolated strap centered on a flat, uniform, solid ${chromaColorName} (${chromaHex}) background with zero drop shadows or gradients.`,
    'band-top': `Isolate ONLY the top (12 o'clock) half of the watch strap/band oriented vertically. Remove the watch case, dial, bottom strap, and background. Place it centered on a flat, uniform, solid ${chromaColorName} (${chromaHex}) background with zero shadows.`,
    'band-bottom': `Isolate ONLY the bottom (6 o'clock) half of the watch strap/band oriented vertically. Remove the watch case, dial, top strap, and background. Place it centered on a flat, uniform, solid ${chromaColorName} (${chromaHex}) background with zero shadows.`,
    hands: `Isolate ONLY the pre-assembled watch hands set (hour hand, minute hand, second hand, and center pinion cap) in their exact positions and proportions. Completely remove the dial background, numerals, indices, text, case, and strap. Place ONLY the isolated hands centered on a flat, uniform, solid ${chromaColorName} (${chromaHex}) background with zero shadows, zero glow, and crisp edges.`,
  };

  const basePrompt =
    prompts[partType] ||
    `Isolate ONLY the requested watch component (${partType || 'part'}) cleanly from the photo. Place it centered on a flat, uniform, solid ${chromaColorName} (${chromaHex}) background with zero shadows or gradients.`;

  const extra = typeof customInstruction === 'string' ? customInstruction.trim() : '';
  return extra ? `${basePrompt}\n\nAdditional guidance: ${extra}` : basePrompt;
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw new Error('Image data URL is missing or invalid.');
  }
  const match = dataUrl.match(/^data:([^;,]+);base64,(.+)$/s);
  if (!match) {
    throw new Error('Expected a base64-encoded image data URL.');
  }
  return {
    mimeType: match[1].trim(),
    base64Data: match[2].trim(),
  };
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode source image for upload.'));
    img.src = src;
  });
}

async function prepareImagePayload(dataUrl, maxDim = 1280) {
  const original = parseDataUrl(dataUrl);

  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return original;
  }

  try {
    const img = await loadImage(dataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    if (!width || !height) {
      return original;
    }

    const largestSide = Math.max(width, height);
    const isLargeRaw = original.base64Data.length > 2_000_000;

    if (largestSide <= maxDim && !isLargeRaw) {
      return original;
    }

    const scale = largestSide > maxDim ? maxDim / largestSide : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return original;
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Prefer PNG for crisp edges unless a large JPEG photo produces an oversized PNG payload.
    const pngDataUrl = canvas.toDataURL('image/png');
    const pngPayload = parseDataUrl(pngDataUrl);

    if (original.mimeType === 'image/jpeg' && pngPayload.base64Data.length > 2_000_000) {
      const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      return parseDataUrl(jpegDataUrl);
    }

    return pngPayload;
  } catch {
    return original;
  }
}

export async function extractWatchPartWithGemini({
  imageDataUrl,
  partType,
  chromaHex = '#FF00FF',
  customInstruction = '',
  apiKey,
  model,
} = {}) {
  const stored = getGeminiConfig();
  const key = (typeof apiKey === 'string' && apiKey.trim()) ? apiKey.trim() : stored.apiKey;
  const activeModel = (typeof model === 'string' && model.trim()) ? model.trim() : stored.model;

  if (!key) {
    throw new Error('Gemini API key is missing. Please add your key in AI Settings.');
  }
  if (!imageDataUrl) {
    throw new Error('Please provide a reference image before running AI extraction.');
  }

  const normalizedChroma = typeof chromaHex === 'string' && chromaHex.trim()
    ? chromaHex.trim().toUpperCase()
    : '#FF00FF';
  const matchedOption = CHROMA_OPTIONS.find(
    (opt) => opt.hex.toUpperCase() === normalizedChroma
  );
  const chromaColorName = matchedOption ? matchedOption.name : normalizedChroma;

  const prompt = buildPartExtractionPrompt(
    partType,
    chromaColorName,
    normalizedChroma,
    customInstruction
  );
  const { mimeType, base64Data } = await prepareImagePayload(imageDataUrl, 1280);

  let response;
  try {
    response = await fetch(
      `${GEMINI_API_BASE}/models/${encodeURIComponent(activeModel)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['TEXT', 'IMAGE'],
          },
        }),
      }
    );
  } catch (err) {
    throw new Error(
      `Network error contacting Gemini API: ${err?.message || 'Check your internet connection.'}`
    );
  }

  if (!response.ok) {
    const apiMessage = await parseErrorMessage(response);
    if (response.status === 400) {
      throw new Error(
        apiMessage
          ? `Invalid request or model "${activeModel}" does not support image output (400): ${apiMessage}`
          : `Invalid request or model "${activeModel}" does not support image output (HTTP 400).`
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        apiMessage
          ? `Invalid or unauthorized Gemini API key (${response.status}): ${apiMessage}`
          : `Invalid or unauthorized Gemini API key (HTTP ${response.status}).`
      );
    }
    if (response.status === 429) {
      throw new Error(
        apiMessage
          ? `Quota exceeded (429): ${apiMessage} Gemini image-generation models typically require billing enabled in Google AI Studio.`
          : 'Quota exceeded (HTTP 429). Gemini image-generation models typically require billing enabled in Google AI Studio.'
      );
    }
    throw new Error(
      apiMessage
        ? `Gemini API error (HTTP ${response.status}): ${apiMessage}`
        : `Gemini API error (HTTP ${response.status}).`
    );
  }

  const data = await response.json();
  const candidate = data?.candidates?.[0];
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];

  let imagePart = null;
  const textParts = [];

  for (const part of parts) {
    const inline = part?.inlineData || part?.inline_data;
    if (!imagePart && inline?.data) {
      imagePart = inline;
    }
    if (typeof part?.text === 'string' && part.text.trim()) {
      textParts.push(part.text.trim());
    }
  }

  const textNote = textParts.join('\n').trim();

  if (!imagePart) {
    const finishReason = candidate?.finishReason;
    const blockReason = data?.promptFeedback?.blockReason;
    const details = [
      textNote,
      finishReason ? `Finish reason: ${finishReason}.` : '',
      blockReason ? `Block reason: ${blockReason}.` : '',
    ]
      .filter(Boolean)
      .join(' ');

    throw new Error(
      details
        ? `Gemini did not return an image. ${details}`
        : 'Gemini did not return an image. Try a different model, photo, or clearer instruction.'
    );
  }

  const outMime = imagePart.mimeType || imagePart.mime_type || 'image/png';
  const outB64 = imagePart.data;

  return {
    dataUrl: `data:${outMime};base64,${outB64}`,
    textNote,
    chromaHex: normalizedChroma,
  };
}
