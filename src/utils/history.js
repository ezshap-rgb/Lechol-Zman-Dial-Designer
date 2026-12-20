/**
 * Decodes and hydrates image layers into fully loaded HTMLImageElement objects
 * before returning, ensuring canvas draws images immediately upon load/restore.
 */
export const hydrateLayersImages = (layers = []) => {
  return Promise.all(
    layers.map((layer) => {
      if (layer.type === 'image' && (layer.imgSrc || (layer.img && layer.img.src))) {
        const src = layer.imgSrc || layer.img.src;
        return new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ ...layer, img, imgSrc: src });
          img.onerror = () => resolve({ ...layer, img: null, imgSrc: src });
          img.src = src;
          // In case of instant cached decode
          if (img.complete && img.naturalWidth > 0) {
            resolve({ ...layer, img, imgSrc: src });
          }
        });
      }
      return Promise.resolve(layer);
    })
  );
};

const ASSEMBLY_IMAGE_SLOTS = [
  'casePart',
  'bandPart',
  'topBandPart',
  'bottomBandPart',
  'handsPart'
];

/**
 * Strips live HTMLImageElement references from watchAssembly while keeping imgSrc
 * so the full watch configuration can be serialized cleanly to JSON.
 */
export const serializeWatchAssembly = (watchAssembly) => {
  if (!watchAssembly) return null;
  const serialized = { ...watchAssembly };
  ASSEMBLY_IMAGE_SLOTS.forEach((slot) => {
    const part = serialized[slot];
    if (part && typeof part === 'object') {
      serialized[slot] = {
        ...part,
        imgSrc: part.img ? part.img.src : part.imgSrc || null,
        img: undefined
      };
    }
  });
  return serialized;
};

/**
 * Decodes all non-null imgSrc URLs inside watchAssembly in parallel so parts
 * render immediately after project load.
 */
export const hydrateWatchAssemblyImages = async (watchAssembly) => {
  if (!watchAssembly) return null;
  const hydrated = { ...watchAssembly };

  await Promise.all(
    ASSEMBLY_IMAGE_SLOTS.map(async (slot) => {
      const part = hydrated[slot];
      if (!part || typeof part !== 'object') return;
      const src = part.imgSrc || (part.img && part.img.src) || null;
      if (!src) {
        hydrated[slot] = { ...part, img: null, imgSrc: null };
        return;
      }
      const img = await new Promise((resolve) => {
        const el = new Image();
        let settled = false;
        const finish = (result) => {
          if (!settled) {
            settled = true;
            resolve(result);
          }
        };
        el.onload = () => finish(el);
        el.onerror = () => finish(null);
        el.src = src;
        if (el.complete && el.naturalWidth > 0) {
          finish(el);
        }
      });
      hydrated[slot] = { ...part, img, imgSrc: src };
    })
  );

  return hydrated;
};

export const saveProjectFile = (layers, dialSettings, previewConfig, watchAssembly = null) => {
  const serializableLayers = layers.map((layer) => {
    if (layer.type === 'image' && (layer.img || layer.imgSrc)) {
      return {
        ...layer,
        imgSrc: layer.img ? layer.img.src : layer.imgSrc,
        img: undefined
      };
    }
    return layer;
  });

  const projectData = {
    version: '2.0',
    timestamp: new Date().toISOString(),
    dialSettings,
    previewConfig,
    watchAssembly: serializeWatchAssembly(watchAssembly),
    layers: serializableLayers
  };

  const jsonString = JSON.stringify(projectData, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `watch_dial_${dialSettings.diameterMm || 42}mm_${Date.now()}.json`;
  link.click();
  URL.revokeObjectURL(url);
};

export const loadProjectFile = (file, onSuccess) => {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const projectData = JSON.parse(e.target.result);
      if (!projectData.layers || !projectData.dialSettings) {
        alert('Invalid project file format.');
        return;
      }

      const [loadedLayers, hydratedAssembly] = await Promise.all([
        hydrateLayersImages(projectData.layers),
        projectData.watchAssembly
          ? hydrateWatchAssemblyImages(projectData.watchAssembly)
          : Promise.resolve(null)
      ]);

      onSuccess({
        dialSettings: projectData.dialSettings,
        previewConfig: projectData.previewConfig || { x: 250, y: 345, r: 125, scale: 1.0 },
        watchAssembly: hydratedAssembly,
        layers: loadedLayers
      });
    } catch (err) {
      alert('Error parsing project file: ' + err.message);
    }
  };
  reader.readAsText(file);
};
