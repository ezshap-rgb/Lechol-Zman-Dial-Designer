import defaultContent from '../data/atelierContent.json';
import {
  WATCH_CHART_SEED_VERSION,
  getDefaultChartState,
  sanitizeChartState,
} from './watchClassChartStore.js';
import {
  DEFAULT_IMAGINE_CONTENT,
  DEFAULT_AUDIO_CONTENT,
  LEGACY_STAGE1_PROMPT,
} from './imagineUtils.js';

const DB_NAME = 'rb_atelier_cms_db';
const DB_VERSION = 1;
const STORE_NAME = 'site_content';
const CONTENT_KEY = 'active';
const SESSION_UNLOCK_KEY = 'rb_atelier_manager_unlocked';

const DEFAULT_MANAGER_SHA256 =
  '470e2c8872ea3562d62542b4752ad1e99311bbe3e38ad2d06f52c746078846fe';
const DEFAULT_MANAGER_FALLBACK = 'fb-b5f743c48f14bc3e';

function fallbackHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasscode(passcode) {
  const input = String(passcode || '');
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`rb-atelier::${input}`));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fall back to deterministic offline hash
  }
  return fallbackHash(`rb-atelier::${input}`);
}

export async function verifyManagerPasscode(input, storedHash = '') {
  const candidateHash = await hashPasscode(String(input || '').trim());
  if (storedHash) {
    return candidateHash === storedHash;
  }
  const expectedDefault = candidateHash.startsWith('fb-')
    ? DEFAULT_MANAGER_FALLBACK
    : DEFAULT_MANAGER_SHA256;
  return candidateHash === expectedDefault;
}

export function isManagerSessionUnlocked() {
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function setManagerSessionUnlocked(unlocked) {
  try {
    if (unlocked) sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
    else sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch {
    // ignore storage restriction
  }
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function sanitizeAudioContent(savedAudio, defaultAudio, legacyImagine) {
  if (savedAudio && Array.isArray(savedAudio.playlists)) {
    const playlists = savedAudio.playlists.map((pl, pIdx) => {
      const tracks = Array.isArray(pl?.tracks)
        ? pl.tracks
            .filter((t) => t && typeof t === 'object')
            .map((t, tIdx) => ({
              id: typeof t.id === 'string' && t.id.trim() ? t.id : `trk-${pIdx}-${tIdx}`,
              title: typeof t.title === 'string' && t.title.trim() ? t.title : 'Untitled Track',
              artist: typeof t.artist === 'string' ? t.artist : '',
              url: typeof t.url === 'string' ? t.url : '',
            }))
        : [];
      return {
        id: typeof pl?.id === 'string' && pl.id.trim() ? pl.id : `pl-${pIdx}`,
        name: typeof pl?.name === 'string' && pl.name.trim() ? pl.name : 'Untitled Playlist',
        description: typeof pl?.description === 'string' ? pl.description : '',
        tracks,
      };
    });

    const matchedPlaylist =
      playlists.find((p) => p.id === savedAudio.activePlaylistId) || playlists[0] || null;
    const activePlaylistId = matchedPlaylist ? matchedPlaylist.id : '';
    const matchedTrack =
      matchedPlaylist?.tracks.find((t) => t.id === savedAudio.activeTrackId) ||
      matchedPlaylist?.tracks[0] ||
      null;
    const activeTrackId = matchedTrack ? matchedTrack.id : '';

    return {
      activePlaylistId,
      activeTrackId,
      playlists,
    };
  }

  const base = deepClone(defaultAudio || DEFAULT_AUDIO_CONTENT);
  if (!Array.isArray(base.playlists)) {
    base.playlists = deepClone(DEFAULT_AUDIO_CONTENT.playlists);
  }
  const legacyUrl = typeof legacyImagine?.audioUrl === 'string' ? legacyImagine.audioUrl.trim() : '';
  const defaultBachUrl = DEFAULT_AUDIO_CONTENT.playlists[0].tracks[0].url;
  if (legacyUrl && legacyUrl !== defaultBachUrl && base.playlists[0]?.tracks?.[0]) {
    base.playlists[0].tracks[0].url = legacyUrl;
    base.playlists[0].tracks[0].title =
      typeof legacyImagine?.audioTitle === 'string' && legacyImagine.audioTitle.trim()
        ? legacyImagine.audioTitle.trim()
        : 'Ambient Track';
  }
  return base;
}

function mergeWithDefaults(defaults, saved) {
  if (!saved || typeof saved !== 'object') return deepClone(defaults);
  return {
    managerLock: {
      passcodeHash:
        typeof saved.managerLock?.passcodeHash === 'string'
          ? saved.managerLock.passcodeHash
          : defaults.managerLock?.passcodeHash || '',
    },
    workbench: (() => {
      const merged = {
        ...deepClone(defaults.workbench),
        ...(saved.workbench || {}),
        scenes:
          Array.isArray(saved.workbench?.scenes) && saved.workbench.scenes.length > 0
            ? saved.workbench.scenes
            : deepClone(defaults.workbench.scenes),
        featuredWatches: Array.isArray(saved.workbench?.featuredWatches)
          ? saved.workbench.featuredWatches
          : deepClone(defaults.workbench.featuredWatches),
      };
      // Migrate legacy default title/subtitle to the new Atelier hero copy
      if (merged.title === 'The Workbench' && merged.subtitle === 'Craft, form, and story.') {
        merged.title = defaults.workbench.title;
        merged.subtitle = defaults.workbench.subtitle;
      }
      if (!merged.pronunciation) {
        merged.pronunciation = defaults.workbench.pronunciation || 'a·te·lier · /ˌatəlˈyā/';
      }
      return merged;
    })(),
    collectionBox: {
      ...deepClone(defaults.collectionBox),
      ...(saved.collectionBox || {}),
      watches: Array.isArray(saved.collectionBox?.watches)
        ? saved.collectionBox.watches
        : deepClone(defaults.collectionBox.watches),
    },
    watchStories: Array.isArray(saved.watchStories)
      ? saved.watchStories
      : deepClone(defaults.watchStories),
    collecting: {
      ...deepClone(defaults.collecting),
      ...(saved.collecting || {}),
      lenses:
        Array.isArray(saved.collecting?.lenses) && saved.collecting.lenses.length > 0
          ? saved.collecting.lenses
          : deepClone(defaults.collecting.lenses),
      watchClassChart: (() => {
        const savedChart = saved.collecting?.watchClassChart;
        const useSavedChart =
          savedChart &&
          Number(savedChart.seedVersion || 0) >= WATCH_CHART_SEED_VERSION &&
          Array.isArray(savedChart.watches);
        return sanitizeChartState(
          useSavedChart
            ? savedChart
            : defaults.collecting?.watchClassChart || getDefaultChartState()
        );
      })(),
    },
    anatomy: {
      ...deepClone(defaults.anatomy),
      ...(saved.anatomy || {}),
      elements:
        Array.isArray(saved.anatomy?.elements) && saved.anatomy.elements.length > 0
          ? saved.anatomy.elements
          : deepClone(defaults.anatomy.elements),
    },
    tools: {
      ...deepClone(defaults.tools),
      ...(saved.tools || {}),
      items:
        Array.isArray(saved.tools?.items) && saved.tools.items.length > 0
          ? saved.tools.items
          : deepClone(defaults.tools.items),
    },
    atelierStory: {
      ...deepClone(defaults.atelierStory),
      ...(saved.atelierStory || {}),
      paragraphs: (
        Array.isArray(saved.atelierStory?.paragraphs) && saved.atelierStory.paragraphs.length > 0
          ? saved.atelierStory.paragraphs
          : deepClone(defaults.atelierStory.paragraphs)
      ).map((p) => (typeof p === 'string' ? p.replace(/\bRB Atelier\b/g, 'BeSimcha Atelier') : p)),
      notes: (
        Array.isArray(saved.atelierStory?.notes) && saved.atelierStory.notes.length > 0
          ? saved.atelierStory.notes
          : deepClone(defaults.atelierStory.notes)
      ).map((n) => ({
        ...n,
        value: typeof n?.value === 'string' ? n.value.replace(/\bRB Atelier\b/g, 'BeSimcha Atelier') : n?.value,
      })),
    },
    onWatches: {
      ...deepClone(defaults.onWatches),
      ...(saved.onWatches || {}),
      paragraphs:
        Array.isArray(saved.onWatches?.paragraphs) && saved.onWatches.paragraphs.length > 0
          ? saved.onWatches.paragraphs
          : deepClone(defaults.onWatches.paragraphs),
      pillars:
        Array.isArray(saved.onWatches?.pillars) && saved.onWatches.pillars.length > 0
          ? saved.onWatches.pillars
          : deepClone(defaults.onWatches.pillars),
    },
    imagine: (() => {
      const merged = {
        ...deepClone(defaults.imagine || DEFAULT_IMAGINE_CONTENT),
        ...(saved.imagine || {}),
        sparkCategories:
          Array.isArray(saved.imagine?.sparkCategories) && saved.imagine.sparkCategories.length > 0
            ? saved.imagine.sparkCategories
            : deepClone((defaults.imagine || DEFAULT_IMAGINE_CONTENT).sparkCategories),
        galleryItems:
          Array.isArray(saved.imagine?.galleryItems) && saved.imagine.galleryItems.length > 0
            ? saved.imagine.galleryItems
            : deepClone((defaults.imagine || DEFAULT_IMAGINE_CONTENT).galleryItems),
      };
      if (merged.stage1Prompt === LEGACY_STAGE1_PROMPT) {
        merged.stage1Prompt = (defaults.imagine || DEFAULT_IMAGINE_CONTENT).stage1Prompt;
      }
      return merged;
    })(),
    audio: sanitizeAudioContent(saved.audio, defaults.audio || DEFAULT_AUDIO_CONTENT, saved.imagine),
  };
}

function openCmsDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open CMS DB'));
  });
}

export function getDefaultSiteContent() {
  const cloned = deepClone(defaultContent);
  if (cloned.collecting) {
    cloned.collecting.watchClassChart = sanitizeChartState(
      cloned.collecting.watchClassChart || getDefaultChartState()
    );
  }
  cloned.audio = sanitizeAudioContent(cloned.audio, DEFAULT_AUDIO_CONTENT);
  return cloned;
}

export async function loadSiteContent() {
  try {
    const db = await openCmsDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CONTENT_KEY);
      req.onsuccess = () => {
        resolve(mergeWithDefaults(defaultContent, req.result));
      };
      req.onerror = () => resolve(getDefaultSiteContent());
    });
  } catch {
    return getDefaultSiteContent();
  }
}

export async function saveSiteContent(content) {
  const db = await openCmsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(content, CONTENT_KEY);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error || new Error('Failed to save site content'));
  });
}

export async function resetSiteContent() {
  try {
    const db = await openCmsDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(CONTENT_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore if unavailable
  }
  return getDefaultSiteContent();
}

export function exportSiteContentJson(content) {
  const json = JSON.stringify(content, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'atelierContent.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseImportedSiteContent(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure.');
  }
  return mergeWithDefaults(defaultContent, parsed);
}

export function compressImageToDataUrl(file, maxDim = 1600, quality = 0.86) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        if (scale >= 1 && file.size < 900 * 1024) {
          resolve(dataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const isPng = file.type === 'image/png';
        resolve(isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}
