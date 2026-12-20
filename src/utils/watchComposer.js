import { getGeminiConfig, DEFAULT_GEMINI_MODEL } from './aiPartExtractor.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const GEMINI_VISION_MODEL = 'gemini-2.5-flash';

export const VIEWPOINT_OPTIONS = [
  { id: 'front', name: 'Straight-On Studio Front', hint: 'Best for Live Hands' },
  { id: 'angle', name: '3/4 Luxury Angle', hint: 'Shows bezel & lug depth' },
  { id: 'wrist', name: 'On-Wrist Preview', hint: 'Real-world scale check' },
];

export const BACKDROP_OPTIONS = [
  { id: 'white', name: 'Clean White Studio' },
  { id: 'dark', name: 'Dark Luxury Slate' },
  { id: 'wood', name: 'Warm Wood Bench' },
];

const VALID_FINISHES = new Set(['silver', 'gold', 'rosegold', 'blued', 'black']);

const FALLBACK_HOUR_POINTS = [
  [0, 14],
  [-4.5, 10],
  [-5.5, -18],
  [-3.2, -52],
  [0, -68],
  [3.2, -52],
  [5.5, -18],
  [4.5, 10],
];

const FALLBACK_MINUTE_POINTS = [
  [0, 18],
  [-3.5, 12],
  [-4.2, -24],
  [-2.4, -76],
  [0, -96],
  [2.4, -76],
  [4.2, -24],
  [3.5, 12],
];

const FALLBACK_SECOND_POINTS = [
  [0, 22],
  [-1.5, 14],
  [-1.2, -98],
  [0, -102],
  [1.2, -98],
  [1.5, 14],
];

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
    img.onerror = () => reject(new Error('Failed to decode image.'));
    img.src = src;
  });
}

async function downscaleDataUrl(dataUrl, maxDim = 896, mime = 'image/jpeg', quality = 0.9) {
  if (typeof dataUrl !== 'string' || !dataUrl) {
    return dataUrl;
  }
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    return dataUrl;
  }

  const outputMime = mime === 'image/png' ? 'image/png' : 'image/jpeg';

  try {
    const img = await loadImage(dataUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      return dataUrl;
    }

    const largestSide = Math.max(width, height);
    const needsResize = largestSide > maxDim;
    const alreadyOutputMime = dataUrl.toLowerCase().startsWith(`data:${outputMime};`);

    if (!needsResize && alreadyOutputMime) {
      return dataUrl;
    }

    const scale = needsResize ? maxDim / largestSide : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return dataUrl;
    }

    if (outputMime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    ctx.drawImage(img, 0, 0, targetW, targetH);

    return outputMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', quality);
  } catch {
    return dataUrl;
  }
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

function getBackdropDescription(backdrop) {
  if (backdrop === 'dark') {
    return 'a moody dark charcoal slate luxury watch studio backdrop with soft rim lighting';
  }
  if (backdrop === 'wood') {
    return 'a warm natural mahogany watchmaker workbench surface with soft overhead studio lighting';
  }
  return 'a pure clean white seamless studio backdrop with soft natural shadow';
}

function getViewpointDescription(viewpoint, diameterMm) {
  if (viewpoint === 'angle') {
    return 'a realistic 3/4 angled luxury product photograph showing bezel height, domed sapphire crystal reflections, lug curvature, and strap thickness';
  }
  if (viewpoint === 'wrist') {
    return `a realistic natural lifestyle wrist-shot photograph worn on a human wrist with accurate physical proportions for a ${diameterMm}mm watch case`;
  }
  return "a strictly flat, orthographic straight-on 12-o'clock-up front product photograph centered in frame with zero perspective tilt or rotation, ideal for accurate dial inspection";
}

export function buildWatchCompositePrompt({
  mode = 'full',
  diameterMm = 42,
  viewpoint = 'front',
  backdrop = 'white',
  renderWithoutHands = true,
  hasDial = true,
  hasCase = false,
  hasBand = false,
  hasHands = false,
  customNotes = '',
  isContactSheet = false,
} = {}) {
  const safeDiameter = Number.isFinite(Number(diameterMm)) && Number(diameterMm) > 0
    ? Number(diameterMm)
    : 42;
  const backdropText = getBackdropDescription(backdrop);
  const viewpointText = getViewpointDescription(viewpoint, safeDiameter);
  const sections = [];

  if (isContactSheet) {
    sections.push(
      'The single attached image is a labeled reference contact sheet arranged into panels (PANEL A, PANEL B, etc.). Read each panel strictly as a separate visual ingredient. Output ONLY ONE single finished photorealistic wristwatch photograph — NEVER output a grid, collage, split layout, borders, dark header bars, or any panel text labels.'
    );
  }

  if (mode === 'band-swap') {
    sections.push(
      `Create ${viewpointText} on ${backdropText}.`,
      'Keep the exact watch head (case, bezel, lugs, crown, dial, text, indices, and hands) from the MY WATCH reference completely unchanged in every detail, color, and proportion.',
      'Replace ONLY the watch strap/bracelet with the band from the NEW BAND reference. Properly tuck the spring bars and end-links between the lugs with realistic contact shadows, accurate strap width matching the lug opening, and matching metal finish and lighting temperature.',
      `Preserve accurate physical scale for a ${safeDiameter}mm watch case. Output crisp macro horology studio photography with realistic sapphire crystal sheen and natural shadows.`
    );
  } else {
    const refs = [];
    if (hasDial) refs.push('EXACT DIAL');
    if (hasCase) refs.push('CASE REFERENCE');
    if (hasBand) refs.push('BAND / STRAP REFERENCE');
    if (hasHands && !renderWithoutHands) refs.push('HANDS REFERENCE');

    const refSummary = refs.length > 0 ? refs.join(', ') : 'the provided watch references';

    sections.push(
      `Synthesize ONE single cohesive photorealistic wristwatch photograph combining ${refSummary}.`,
      `Frame it as ${viewpointText} on ${backdropText}.`,
      `Accurately represent a ${safeDiameter}mm watch case with matched realistic metallic reflections, balanced studio lighting, believable sapphire crystal depth, and soft lug shadows where the strap meets the case.`
    );

    if (hasDial) {
      sections.push(
        'Preserve the EXACT DIAL colors, gradients, textures, typography, Hebrew or curved text if present, numerals, indices, logos, minute tracks, and exact layout from the EXACT DIAL reference without altering, hallucinating, or misspelling any characters.'
      );
    }

    if (hasCase) {
      sections.push(
        'Match the case silhouette, bezel style, lug shape, brushed/polished metal finish, and crown design from the CASE REFERENCE.'
      );
    } else {
      sections.push(
        'Pair the dial with a refined, balanced luxury stainless-steel wristwatch case suited to the dial design.'
      );
    }

    if (hasBand) {
      sections.push(
        'Attach the watch strap/bracelet from the BAND / STRAP REFERENCE cleanly into the lugs with proper end-links or spring bars and realistic shadows.'
      );
    } else {
      sections.push(
        'Pair the watch head with a cohesive, tailored watch strap or bracelet that complements the case and dial.'
      );
    }

    if (renderWithoutHands) {
      sections.push(
        'CRITICAL: DO NOT draw any watch hands (no hour hand, no minute hand, no second hand). Leave the dial face completely clear and unobstructed with only a tiny subtle center pinion hole so interactive live hands can be overlaid later.'
      );
    } else if (hasHands) {
      sections.push(
        'Render the watch hands styled closely after the HANDS REFERENCE, mounted cleanly at the dial center in a classic balanced time position (around 10:10) with realistic metallic reflections and subtle drop shadows over the dial.'
      );
    } else {
      sections.push(
        'Add refined watch hands whose finish and silhouette complement the dial indices, mounted cleanly at the center in a balanced 10:10 position with subtle realistic shadows.'
      );
    }
  }

  if (isContactSheet) {
    sections.push(
      'Reminder: Output ONLY the single finished photorealistic watch photograph — NO grid, NO collage, NO borders, NO panel labels.'
    );
  }

  const trimmedNotes = typeof customNotes === 'string' ? customNotes.trim() : '';
  if (trimmedNotes) {
    sections.push(`Additional styling notes: ${trimmedNotes}`);
  }

  return sections.join('\n\n');
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawPlaceholderText(ctx, rect, text) {
  ctx.save();
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 26px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapTextLines(ctx, text, rect.w - 72);
  const lineHeight = 36;
  const startY = rect.y + rect.h / 2 - ((lines.length - 1) * lineHeight) / 2;

  lines.forEach((line, idx) => {
    ctx.fillText(line, rect.x + rect.w / 2, startY + idx * lineHeight);
  });
  ctx.restore();
}

export async function generateContactSheetPng({ mode = 'full', slots = {} } = {}) {
  if (typeof document === 'undefined') {
    throw new Error('Contact sheet generation requires a browser canvas environment.');
  }

  const isBandSwap = mode === 'band-swap';
  const width = 1400;
  const height = isBandSwap ? 760 : 1400;
  const padding = 32;
  const gap = 28;
  const headerH = 56;

  const cols = 2;
  const rows = isBandSwap ? 1 : 2;
  const cellW = Math.floor((width - padding * 2 - gap * (cols - 1)) / cols);
  const cellH = Math.floor((height - padding * 2 - gap * (rows - 1)) / rows);

  const panels = isBandSwap
    ? [
        {
          label: 'PANEL A — MY WATCH (KEEP HEAD EXACT)',
          src: slots?.myWatch || null,
          placeholder: 'NO WATCH IMAGE PROVIDED',
        },
        {
          label: 'PANEL B — NEW BAND / STRAP',
          src: slots?.newBand || null,
          placeholder: 'NO NEW BAND IMAGE PROVIDED',
        },
      ]
    : [
        {
          label: 'PANEL A — EXACT DIAL',
          src: slots?.dial || null,
          placeholder: 'NO DIAL IMAGE PROVIDED',
        },
        {
          label: 'PANEL B — CASE REFERENCE',
          src: slots?.caseImg || null,
          placeholder: 'NO CASE REFERENCE — USE COMPLEMENTARY CASE',
        },
        {
          label: 'PANEL C — BAND / STRAP',
          src: slots?.band || null,
          placeholder: 'NO BAND REFERENCE — USE COMPLEMENTARY STRAP',
        },
        {
          label: 'PANEL D — HANDS REFERENCE',
          src: slots?.hands || null,
          placeholder: 'NO HANDS — LEAVE DIAL CLEAR FOR LIVE HANDS',
        },
      ];

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to initialize Canvas 2D context for contact sheet.');
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < panels.length; i += 1) {
    const panel = panels[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padding + col * (cellW + gap);
    const y = padding + row * (cellH + gap);

    // Cell background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y, cellW, cellH);

    // Dark slate header bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, cellW, headerH);

    // Bold crisp white label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 21px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(panel.label, x + 20, y + headerH / 2);

    const contentRect = {
      x: x + 20,
      y: y + headerH + 20,
      w: cellW - 40,
      h: cellH - headerH - 40,
    };

    if (panel.src) {
      try {
        const img = await loadImage(panel.src);
        const imgW = img.naturalWidth || img.width;
        const imgH = img.naturalHeight || img.height;
        if (imgW && imgH) {
          // object-fit: contain math so nothing is ever cropped
          const scale = Math.min(contentRect.w / imgW, contentRect.h / imgH);
          const drawW = imgW * scale;
          const drawH = imgH * scale;
          const drawX = contentRect.x + (contentRect.w - drawW) / 2;
          const drawY = contentRect.y + (contentRect.h - drawH) / 2;
          ctx.drawImage(img, drawX, drawY, drawW, drawH);
        } else {
          drawPlaceholderText(ctx, contentRect, panel.placeholder);
        }
      } catch {
        drawPlaceholderText(ctx, contentRect, panel.placeholder);
      }
    } else {
      drawPlaceholderText(ctx, contentRect, panel.placeholder);
    }

    // Subtle cell border
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  };
}

function buildApiError(status, apiMessage, activeModel) {
  if (status === 401 || status === 403) {
    return new Error(
      apiMessage
        ? `Invalid or unauthorized Gemini API key (${status}): ${apiMessage}`
        : `Invalid or unauthorized Gemini API key (HTTP ${status}). Please verify your key in Google AI Studio.`
    );
  }
  if (status === 429) {
    return new Error(
      apiMessage
        ? `Quota exceeded (429): ${apiMessage} Billing may need to be enabled in Google AI Studio.`
        : 'Quota exceeded (HTTP 429). Billing may need to be enabled in Google AI Studio for image generation.'
    );
  }
  if (status === 400) {
    return new Error(
      apiMessage
        ? `Bad request or unsupported model "${activeModel}" (400): ${apiMessage}`
        : `Bad request or unsupported model "${activeModel}" (HTTP 400).`
    );
  }
  return new Error(
    apiMessage
      ? `Gemini API error (HTTP ${status}): ${apiMessage}`
      : `Gemini API error (HTTP ${status}).`
  );
}

function extractInlineImageAndText(data) {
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

  return {
    imagePart,
    textNote: textParts.join('\n').trim(),
    finishReason: candidate?.finishReason,
    blockReason: data?.promptFeedback?.blockReason,
  };
}

async function appendReferencePart(parts, label, dataUrl, mime = 'image/jpeg', quality = 0.9) {
  const scaled = await downscaleDataUrl(dataUrl, 896, mime, quality);
  const { mimeType, base64Data } = parseDataUrl(scaled);
  parts.push({ text: label });
  parts.push({ inline_data: { mime_type: mimeType, data: base64Data } });
}

export async function composeWatchWithGeminiApi({
  mode = 'full',
  slots = {},
  diameterMm = 42,
  viewpoint = 'front',
  backdrop = 'white',
  renderWithoutHands = true,
  imageSize = '1K',
  customNotes = '',
  apiKey,
  model,
} = {}) {
  const stored = getGeminiConfig();
  const key = (typeof apiKey === 'string' && apiKey.trim()) ? apiKey.trim() : stored.apiKey;
  const activeModel = (typeof model === 'string' && model.trim())
    ? model.trim()
    : (stored.model || DEFAULT_GEMINI_MODEL);

  if (!key) {
    throw new Error('Gemini API key is missing. Please add your key in AI Settings.');
  }

  const normalizedSize = String(imageSize || '1K').toUpperCase() === '2K' ? '2K' : '1K';
  const parts = [];

  if (mode === 'band-swap') {
    if (!slots?.myWatch) {
      throw new Error('Please provide your current watch photo (MY WATCH) for band swap.');
    }
    if (!slots?.newBand) {
      throw new Error('Please provide a replacement band photo (NEW BAND) for band swap.');
    }
    await appendReferencePart(parts, 'MY WATCH:', slots.myWatch, 'image/jpeg', 0.9);
    await appendReferencePart(parts, 'NEW BAND:', slots.newBand, 'image/jpeg', 0.9);
  } else {
    if (!slots?.dial) {
      throw new Error('Please provide a dial image (EXACT DIAL) before composing the watch.');
    }
    await appendReferencePart(parts, 'EXACT DIAL:', slots.dial, 'image/png', 1);
    if (slots?.caseImg) {
      await appendReferencePart(parts, 'CASE REFERENCE:', slots.caseImg, 'image/jpeg', 0.9);
    }
    if (slots?.band) {
      await appendReferencePart(parts, 'BAND / STRAP REFERENCE:', slots.band, 'image/jpeg', 0.9);
    }
    if (!renderWithoutHands && slots?.hands) {
      await appendReferencePart(parts, 'HANDS REFERENCE:', slots.hands, 'image/jpeg', 0.9);
    }
  }

  const prompt = buildWatchCompositePrompt({
    mode,
    diameterMm,
    viewpoint,
    backdrop,
    renderWithoutHands,
    hasDial: Boolean(slots?.dial),
    hasCase: Boolean(slots?.caseImg),
    hasBand: Boolean(slots?.band),
    hasHands: Boolean(slots?.hands),
    customNotes,
    isContactSheet: false,
  });

  parts.push({ text: prompt });

  const endpoint = `${GEMINI_API_BASE}/models/${encodeURIComponent(activeModel)}:generateContent`;
  const headers = {
    'Content-Type': 'application/json',
    'x-goog-api-key': key,
  };

  const makeRequest = async (includeImageConfig) => {
    const generationConfig = {
      responseModalities: ['TEXT', 'IMAGE'],
    };
    if (includeImageConfig) {
      generationConfig.imageConfig = {
        aspectRatio: '1:1',
        imageSize: normalizedSize,
      };
    }

    try {
      return await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig,
        }),
      });
    } catch (err) {
      throw new Error(
        `Network error contacting Gemini API: ${err?.message || 'Check your internet connection.'}`
      );
    }
  };

  let response = await makeRequest(true);
  let apiMessage = '';

  if (!response.ok) {
    apiMessage = await parseErrorMessage(response);
    const mentionsImageConfig = /imageConfig|image_config|imageSize|aspectRatio/i.test(apiMessage);
    if (response.status === 400 && mentionsImageConfig) {
      response = await makeRequest(false);
      if (!response.ok) {
        apiMessage = await parseErrorMessage(response);
      }
    }
  }

  if (!response.ok) {
    throw buildApiError(response.status, apiMessage, activeModel);
  }

  const data = await response.json();
  const { imagePart, textNote, finishReason, blockReason } = extractInlineImageAndText(data);

  if (!imagePart) {
    const details = [
      textNote,
      finishReason ? `Finish reason: ${finishReason}.` : '',
      blockReason ? `Block reason: ${blockReason}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
    throw new Error(
      details
        ? `Gemini did not return a composed watch image. ${details}`
        : 'Gemini did not return a composed watch image. Try adjusting your references or switching models.'
    );
  }

  const outMime = imagePart.mimeType || imagePart.mime_type || 'image/png';
  return {
    dataUrl: `data:${outMime};base64,${imagePart.data}`,
    textNote,
    imageSize: normalizedSize,
    model: activeModel,
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sanitizePoints(rawPoints, fallbackPoints = null) {
  if (!Array.isArray(rawPoints)) {
    return fallbackPoints ? fallbackPoints.map(([x, y]) => [x, y]) : [];
  }

  const cleaned = [];
  for (const pt of rawPoints) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    cleaned.push([
      Math.round(clamp(x, -28, 28) * 100) / 100,
      Math.round(clamp(y, -115, 40) * 100) / 100,
    ]);
  }

  if (cleaned.length >= 3) {
    return cleaned;
  }
  return fallbackPoints ? fallbackPoints.map(([x, y]) => [x, y]) : [];
}

function sanitizeHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed) || /^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

function stripJsonFences(rawText) {
  const text = String(rawText || '').trim();
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) {
    return fenced[1].trim();
  }
  return text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
}

export async function cloneHandsWithGeminiVision({
  imageDataUrl,
  handName = '',
  apiKey,
} = {}) {
  const stored = getGeminiConfig();
  const key = (typeof apiKey === 'string' && apiKey.trim()) ? apiKey.trim() : stored.apiKey;

  if (!key) {
    throw new Error('Gemini API key is missing. Please add your key in AI Settings.');
  }
  if (!imageDataUrl) {
    throw new Error('Please provide a reference watch image to trace hands from.');
  }

  const scaled = await downscaleDataUrl(imageDataUrl, 896, 'image/jpeg', 0.88);
  const { mimeType, base64Data } = parseDataUrl(scaled);

  const hintName = typeof handName === 'string' ? handName.trim() : '';
  const prompt = [
    'You are an expert horological vector designer. Carefully examine the watch hands in the attached image and trace their silhouettes as clean symmetric polygon coordinates.',
    hintName ? `Suggested style name: "${hintName}".` : '',
    'Coordinate system:',
    '- Origin (0, 0) is the center pinion pivot.',
    '- Straight UP (12 o\'clock) is negative Y. The minute hand tip should reach near y = -96 to -100, the hour hand tip near y = -62 to -72, and the second hand tip near y = -100.',
    '- Counterweight tails extend downward into positive Y (between y = 0 and y = +28).',
    '- Horizontal width X is roughly within -16 to +16 (symmetric around x = 0 for clean straight hands).',
    '- Trace both outer polygon silhouettes (`points`) and any recessed luminous infill polygon (`lumePoints`, or empty array `[]` if no lume).',
    '- For the second hand, include `lollipop: { "y": number, "r": number }` if it has a circular lume/lollipop dot (e.g. y around -70, r around 5), otherwise `null`.',
    'Return ONLY valid JSON matching this exact schema:',
    JSON.stringify({
      name: 'string',
      defaultFinish: 'silver|gold|rosegold|blued|black',
      secondColor: '#hex',
      lumeColor: '#hex',
      hour: { points: [[0, 14], [-4, -30], [0, -68], [4, -30]], lumePoints: [] },
      minute: { points: [[0, 18], [-3, -45], [0, -98], [3, -45]], lumePoints: [] },
      second: { points: [[0, 22], [-1, -100], [1, -100]], lollipop: null },
    }),
  ]
    .filter(Boolean)
    .join('\n');

  let response;
  try {
    response = await fetch(
      `${GEMINI_API_BASE}/models/${encodeURIComponent(GEMINI_VISION_MODEL)}:generateContent`,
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
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    );
  } catch (err) {
    throw new Error(
      `Network error contacting Gemini Vision API: ${err?.message || 'Check your internet connection.'}`
    );
  }

  if (!response.ok) {
    const apiMessage = await parseErrorMessage(response);
    throw buildApiError(response.status, apiMessage, GEMINI_VISION_MODEL);
  }

  const data = await response.json();
  const parts = Array.isArray(data?.candidates?.[0]?.content?.parts)
    ? data.candidates[0].content.parts
    : [];
  const rawText = parts
    .map((p) => (typeof p?.text === 'string' ? p.text : ''))
    .join('\n')
    .trim();

  if (!rawText) {
    throw new Error('Gemini Vision returned an empty response while tracing watch hands.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripJsonFences(rawText));
  } catch {
    throw new Error('Gemini Vision returned invalid JSON while tracing watch hands.');
  }

  const rawFinish = typeof parsed?.defaultFinish === 'string'
    ? parsed.defaultFinish.trim().toLowerCase()
    : '';
  const defaultFinish = VALID_FINISHES.has(rawFinish) ? rawFinish : 'silver';

  const rawLollipop = parsed?.second?.lollipop;
  let lollipop = null;
  if (rawLollipop && typeof rawLollipop === 'object') {
    const ly = Number(rawLollipop.y);
    const lr = Number(rawLollipop.r);
    if (Number.isFinite(ly) && Number.isFinite(lr) && lr > 0) {
      lollipop = {
        y: Math.round(clamp(ly, -115, 40) * 100) / 100,
        r: Math.round(clamp(lr, 1, 16) * 100) / 100,
      };
    }
  }

  const finalName = (typeof parsed?.name === 'string' && parsed.name.trim())
    ? parsed.name.trim()
    : (hintName || 'Custom Traced Hands');

  return {
    name: finalName,
    defaultFinish,
    secondColor: sanitizeHexColor(parsed?.secondColor, '#ef4444'),
    lumeColor: sanitizeHexColor(parsed?.lumeColor, '#e2e8f0'),
    hour: {
      points: sanitizePoints(parsed?.hour?.points, FALLBACK_HOUR_POINTS),
      lumePoints: sanitizePoints(parsed?.hour?.lumePoints, null),
    },
    minute: {
      points: sanitizePoints(parsed?.minute?.points, FALLBACK_MINUTE_POINTS),
      lumePoints: sanitizePoints(parsed?.minute?.lumePoints, null),
    },
    second: {
      points: sanitizePoints(parsed?.second?.points, FALLBACK_SECOND_POINTS),
      lollipop,
    },
  };
}
