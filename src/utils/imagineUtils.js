export const IMAGINE_SEED_STORAGE_KEY = 'rb_atelier_imagine_seed_v1';

export const DEFAULT_AI_PROMPT_TEMPLATE = `I am designing a custom wristwatch dial at BeSimcha Atelier. Here is the creative seed I gathered before drawing:

### Seed Words
{{words}}

### Visual References
{{images}}

### Personal Note
{{note}}

### Direction Request
Using these words and visual references as a quiet starting point, propose **3 distinct watch dial design directions** (concise, concrete, and tactile—avoid over-explaining). For each direction, suggest:
1. **Mood & Name** (1 evocative line)
2. **Dial Palette & Surface Texture** (specific colors, finishes, and how light interacts)
3. **Layout, Indices & Typography** (minimalist, sector, Arabic, applied vs. printed)
4. **Hands, Case & Strap Pairing** (proportions and materials)

Keep the tone restrained, horologically grounded, and open to experimentation.`;

export const LEGACY_STAGE1_PROMPT =
  'Before a single line is drawn, pause. Let something worth carrying come to mind.';

export const DEFAULT_AUDIO_CONTENT = {
  activePlaylistId: 'pl-atelier-classics',
  activeTrackId: 'trk-bach-cello-1',
  playlists: [
    {
      id: 'pl-atelier-classics',
      name: 'Atelier Classics',
      description: 'Quiet classical & acoustic pieces for unhurried design.',
      tracks: [
        {
          id: 'trk-bach-cello-1',
          title: 'Bach — Cello Suite No. 1 (Prelude)',
          artist: 'J.S. Bach',
          url: 'https://upload.wikimedia.org/wikipedia/commons/4/49/Cello_Suite_no._1_in_G_major%2C_BWV_1007_-_I._Prelude.ogg',
        },
      ],
    },
  ],
};

export const DEFAULT_IMAGINE_CONTENT = {
  stage1Prompt:
    'Before a single line is drawn, pause. Let something worth carrying come to mind. Choose words which resonate.',
  stage2Prompt:
    "What does it look like when you don't explain it in words? Choose images that feel close.",
  audioTitle: 'Bach — Cello Suite No. 1 (Prelude)',
  audioUrl:
    'https://upload.wikimedia.org/wikipedia/commons/4/49/Cello_Suite_no._1_in_G_major%2C_BWV_1007_-_I._Prelude.ogg',
  aiPromptTemplate: DEFAULT_AI_PROMPT_TEMPLATE,
  sparkCategories: [
    {
      id: 'ideas',
      label: 'IDEAS',
      question: 'What concept endures?',
      heading: 'Enduring Principles',
      words: [
        'Balance',
        'Contradiction',
        'Infinity',
        'Imperfection',
        'Order',
        'Transformation',
        'Resilience',
      ],
    },
    {
      id: 'emotions',
      label: 'EMOTIONS',
      question: 'What feeling should linger?',
      heading: 'Quiet Temperaments',
      words: [
        'Serenity',
        'Chaos',
        'Nostalgia',
        'Freedom',
        'Solitude',
        'Optimism',
        'Hope',
      ],
    },
    {
      id: 'places',
      label: 'PLACES',
      question: 'Where does the mind return?',
      heading: 'Anchored Landscapes',
      words: [
        'A coastline',
        'An old library',
        'A quiet street',
        'The mountains',
        'A workshop',
      ],
    },
    {
      id: 'times-in-life',
      label: 'TIMES IN LIFE',
      question: 'What season does it mark?',
      heading: 'Chapters & Thresholds',
      words: [
        'Starting over',
        'A turning point',
        'Stillness',
        'Coming home',
        'A new chapter',
      ],
    },
    {
      id: 'occasions',
      label: 'OCCASIONS',
      question: 'Why is it worn today?',
      heading: 'Moments of Keeping',
      words: [
        'A milestone',
        'An everyday companion',
        'A quiet celebration',
        'A gift',
      ],
    },
    {
      id: 'people',
      label: 'PEOPLE',
      question: 'Who is carried with it?',
      heading: 'Lineage & Witness',
      words: [
        'A mentor',
        'A parent',
        'A friend',
        "The person you're becoming",
      ],
    },
  ],
  galleryItems: [
    {
      id: 'img-serenity',
      title: 'SERENITY',
      label: 'Calm Ripples',
      aphorism: 'Finding stillness in the motion.',
      imageUrl: 'asset:imagine-serenity',
      type: 'representative',
      tags: ['water', 'calm', 'stone', 'dusk'],
    },
    {
      id: 'img-order',
      title: 'ORDER',
      label: 'Brass Geometry',
      aphorism: 'Finding clarity in precision.',
      imageUrl: 'asset:imagine-order',
      type: 'representative',
      tags: ['brass', 'geometry', 'gears', 'precision'],
    },
    {
      id: 'img-resilience',
      title: 'RESILIENCE',
      label: 'Kintsugi Brass',
      aphorism: 'Weathering time without breaking.',
      imageUrl: 'asset:imagine-resilience',
      type: 'representative',
      tags: ['kintsugi', 'gold', 'patina', 'ceramic'],
    },
    {
      id: 'img-balance',
      title: 'BALANCE',
      label: 'Stone & Fulcrum',
      aphorism: 'Poise between heavy and light.',
      imageUrl: 'asset:imagine-balance',
      type: 'associative',
      tags: ['stone', 'brass', 'poise', 'minimal'],
    },
    {
      id: 'img-chaos',
      title: 'CHAOS',
      label: 'Indigo & Gold',
      aphorism: 'Finding beauty in wild movement.',
      imageUrl: 'asset:imagine-chaos',
      type: 'associative',
      tags: ['indigo', 'ink', 'gold', 'fluid'],
    },
    {
      id: 'img-solitude',
      title: 'SOLITUDE',
      label: 'Quiet Compass',
      aphorism: 'Creating space to hear yourself.',
      imageUrl: 'asset:imagine-solitude',
      type: 'representative',
      tags: ['compass', 'brass', 'window', 'quiet'],
    },
    {
      id: 'img-honesty',
      title: 'HONESTY',
      label: 'Raw Timber',
      aphorism: 'Unvarnished truth, raw and untamed.',
      imageUrl: 'asset:imagine-honesty',
      type: 'associative',
      tags: ['wood', 'grain', 'walnut', 'raw'],
    },
    {
      id: 'img-hope',
      title: 'HOPE',
      label: 'Morning Sprout',
      aphorism: 'The quiet return of light.',
      imageUrl: 'asset:imagine-hope',
      type: 'associative',
      tags: ['botanical', 'green', 'dawn', 'renewal'],
    },
    {
      id: 'img-depth',
      title: 'DEPTH',
      label: 'Midnight Resin',
      aphorism: 'Quiet layers beneath curved glass.',
      imageUrl: 'asset:story-midnight-macro',
      type: 'associative',
      tags: ['resin', 'violet', 'macro', 'lacquer'],
    },
    {
      id: 'img-lineage',
      title: 'LINEAGE',
      label: 'Heirloom Brass',
      aphorism: 'Carrying warm voices forward.',
      imageUrl: 'asset:story-machloket',
      type: 'representative',
      tags: ['sepia', 'heritage', 'aged', 'warm'],
    },
    {
      id: 'img-craft',
      title: 'CRAFT',
      label: 'The Bench',
      aphorism: 'Where patience meets millimeter scale.',
      imageUrl: 'asset:workbench-scene-1',
      type: 'representative',
      tags: ['bench', 'mahogany', 'tools', 'studio'],
    },
    {
      id: 'img-keeping',
      title: 'KEEPING',
      label: 'Quiet Tray',
      aphorism: 'Small chapters held together.',
      imageUrl: 'asset:collector-box-closeup',
      type: 'associative',
      tags: ['collection', 'box', 'memory', 'time'],
    },
  ],
};

export const DEFAULT_IMAGINE_SEED = {
  words: ['Resilience', 'A turning point'],
  imageIds: ['img-resilience'],
  note: '',
};

export function loadImagineSeed() {
  if (typeof window === 'undefined') return { ...DEFAULT_IMAGINE_SEED };
  try {
    const raw = window.localStorage.getItem(IMAGINE_SEED_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_IMAGINE_SEED };
    const parsed = JSON.parse(raw);
    return {
      words: Array.isArray(parsed?.words)
        ? parsed.words.filter((w) => typeof w === 'string' && w.trim())
        : [...DEFAULT_IMAGINE_SEED.words],
      imageIds: Array.isArray(parsed?.imageIds)
        ? parsed.imageIds.filter((id) => typeof id === 'string' && id.trim())
        : [...DEFAULT_IMAGINE_SEED.imageIds],
      note: typeof parsed?.note === 'string' ? parsed.note : '',
    };
  } catch {
    return { ...DEFAULT_IMAGINE_SEED };
  }
}

export function saveImagineSeed(seed) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      IMAGINE_SEED_STORAGE_KEY,
      JSON.stringify({
        words: Array.isArray(seed?.words) ? seed.words : [],
        imageIds: Array.isArray(seed?.imageIds) ? seed.imageIds : [],
        note: typeof seed?.note === 'string' ? seed.note : '',
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function assembleAiPrompt({ template, words = [], selectedImages = [], note = '' }) {
  const tpl =
    typeof template === 'string' && template.trim()
      ? template
      : DEFAULT_AI_PROMPT_TEMPLATE;

  const wordsText = words.length > 0 ? words.join(', ') : '(none selected yet)';
  const imagesText =
    selectedImages.length > 0
      ? selectedImages
          .map((img) => {
            const labelPart = img.label ? ` (${img.label})` : '';
            const cues = Array.isArray(img.tags) && img.tags.length
              ? ` [cues: ${img.tags.join(', ')}]`
              : '';
            const extUrl =
              typeof img.imageUrl === 'string' && /^https?:\/\//i.test(img.imageUrl)
                ? `\n  Image URL: ${img.imageUrl}`
                : '';
            return `- ${img.title || 'Untitled'}${labelPart} — ${img.aphorism || ''}${cues}${extUrl}`;
          })
          .join('\n')
      : '(none selected yet)';
  const noteText = note && note.trim() ? note.trim() : '(none)';

  return tpl
    .replace(/\{\{\s*words\s*\}\}/gi, wordsText)
    .replace(/\{\{\s*images\s*\}\}/gi, imagesText)
    .replace(/\{\{\s*note\s*\}\}/gi, noteText);
}

function slugify(str) {
  return String(str || 'image')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'image';
}

export async function downloadGalleryImage(item, resolvedUrl) {
  if (!resolvedUrl) return { ok: false, reason: 'missing' };
  const extMatch = resolvedUrl.match(/^data:image\/(png|jpe?g|webp)/i);
  const ext = extMatch
    ? extMatch[1].toLowerCase().replace('jpeg', 'jpg')
    : (resolvedUrl.match(/\.(png|jpe?g|webp)(?:\?|$)/i)?.[1] || 'jpg').toLowerCase();
  const filename = `imagine-${slugify(item?.label || item?.title)}.${ext}`;

  try {
    if (resolvedUrl.startsWith('data:')) {
      const a = document.createElement('a');
      a.href = resolvedUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return { ok: true };
    }

    const res = await fetch(resolvedUrl, { mode: 'cors' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
    return { ok: true };
  } catch {
    // Graceful fallback if external host blocks CORS download
    if (/^https?:\/\//i.test(resolvedUrl)) {
      window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
      return { ok: true, openedTab: true };
    }
    return { ok: false, reason: 'blocked' };
  }
}

export async function downloadSelectedImages(items, resolveFn) {
  let downloaded = 0;
  let openedTabs = 0;
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const url = resolveFn(item.imageUrl);
    const result = await downloadGalleryImage(item, url);
    if (result.ok) {
      if (result.openedTab) openedTabs += 1;
      else downloaded += 1;
    }
    if (i < items.length - 1) {
      await new Promise((r) => setTimeout(r, 180));
    }
  }
  return { downloaded, openedTabs };
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export async function exportMoodboardPng({ words = [], selectedImages = [], note = '', resolveFn }) {
  const W = 1200;
  const H = 800;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Background espresso & outer hairline frame
  ctx.fillStyle = '#161210';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#372F22';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header
  ctx.fillStyle = '#C89B3C';
  ctx.font = '400 13px "Red Hat Mono", monospace';
  ctx.fillText('BESIMCHA ATELIER  ·  IMAGINE SEED MOODBOARD', 56, 68);

  ctx.fillStyle = '#F0EAE1';
  ctx.font = '500 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Creative Direction Brief', 56, 114);

  // Words pills
  let px = 56;
  const py = 142;
  ctx.font = '500 14px "Lato", sans-serif';
  const displayWords = words.length ? words : ['(No words selected)'];
  for (const w of displayWords) {
    const tw = ctx.measureText(w).width + 26;
    if (px + tw > W - 56) break;
    roundRectPath(ctx, px, py, tw, 32, 4);
    ctx.fillStyle = '#211C1A';
    ctx.fill();
    ctx.strokeStyle = words.length ? '#C89B3C' : '#372F22';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = words.length ? '#F0EAE1' : '#B5ABA0';
    ctx.fillText(w, px + 13, py + 21);
    px += tw + 10;
  }

  // Divider
  ctx.strokeStyle = '#372F22';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(56, 198);
  ctx.lineTo(W - 56, 198);
  ctx.stroke();

  // Image Grid (up to 6 images)
  const imgs = selectedImages.slice(0, 6);
  const cols = imgs.length <= 1 ? 1 : imgs.length <= 4 ? 2 : 3;
  const rows = imgs.length <= 2 ? 1 : 2;
  const gap = 22;
  const gridTop = 224;
  const gridBottom = note && note.trim() ? 672 : 728;
  const gridW = W - 112;
  const gridH = gridBottom - gridTop;
  const cardW = (gridW - gap * (cols - 1)) / cols;
  const cardH = (gridH - gap * (rows - 1)) / rows;

  if (imgs.length === 0) {
    roundRectPath(ctx, 56, gridTop, gridW, gridH, 6);
    ctx.fillStyle = '#211C1A';
    ctx.fill();
    ctx.strokeStyle = '#372F22';
    ctx.stroke();
    ctx.fillStyle = '#B5ABA0';
    ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Select images in Stage II to include visual references.', W / 2, gridTop + gridH / 2);
    ctx.textAlign = 'left';
  } else {
    for (let i = 0; i < imgs.length; i += 1) {
      const item = imgs[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 56 + col * (cardW + gap);
      const y = gridTop + row * (cardH + gap);

      roundRectPath(ctx, x, y, cardW, cardH, 6);
      ctx.fillStyle = '#211C1A';
      ctx.fill();
      ctx.strokeStyle = '#675D4D';
      ctx.lineWidth = 1;
      ctx.stroke();

      const imgH = cardH - 64;
      const resolved = resolveFn(item.imageUrl);
      try {
        const el = await loadImageElement(resolved);
        ctx.save();
        roundRectPath(ctx, x, y, cardW, imgH, 6);
        ctx.clip();
        const scale = Math.max(cardW / el.naturalWidth, imgH / el.naturalHeight);
        const dw = el.naturalWidth * scale;
        const dh = el.naturalHeight * scale;
        ctx.drawImage(el, x + (cardW - dw) / 2, y + (imgH - dh) / 2, dw, dh);
        ctx.restore();
      } catch {
        ctx.fillStyle = '#161210';
        ctx.fillRect(x + 1, y + 1, cardW - 2, imgH - 1);
        ctx.fillStyle = '#675D4D';
        ctx.font = '400 12px "Red Hat Mono", monospace';
        ctx.fillText('External preview blocked', x + 16, y + imgH / 2);
      }

      ctx.strokeStyle = '#372F22';
      ctx.beginPath();
      ctx.moveTo(x, y + imgH);
      ctx.lineTo(x + cardW, y + imgH);
      ctx.stroke();

      ctx.fillStyle = '#C89B3C';
      ctx.font = '500 14px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(String(item.title || '').toUpperCase(), x + 14, y + imgH + 24);

      ctx.fillStyle = '#F0EAE1';
      ctx.font = '400 13px "Lato", sans-serif';
      const maxChars = Math.floor((cardW - 28) / 6.5);
      const aph = String(item.aphorism || '');
      const clipped = aph.length > maxChars ? aph.slice(0, maxChars - 1) + '…' : aph;
      ctx.fillText(clipped, x + 14, y + imgH + 45);
    }
  }

  // Optional note bar
  if (note && note.trim()) {
    roundRectPath(ctx, 56, 692, W - 112, 52, 4);
    ctx.fillStyle = '#211C1A';
    ctx.fill();
    ctx.strokeStyle = '#372F22';
    ctx.stroke();
    ctx.fillStyle = '#C89B3C';
    ctx.font = '400 11px "Red Hat Mono", monospace';
    ctx.fillText('NOTE', 74, 713);
    ctx.fillStyle = '#F0EAE1';
    ctx.font = 'italic 16px "Cormorant Garamond", Georgia, serif';
    const noteStr = note.trim();
    ctx.fillText(noteStr.length > 110 ? noteStr.slice(0, 109) + '…' : noteStr, 74, 734);
  }

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'besimcha-imagine-moodboard.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
