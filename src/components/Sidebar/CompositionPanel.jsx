import React, { useRef, useMemo, useState } from 'react';
import { Layers, ChevronDown, Type, Upload, GripVertical, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';

export const CompositionPanel = ({
  compExpanded,
  setCompExpanded,
  layers,
  setLayers,
  selectedLayerIndex,
  setSelectedLayerIndex,
  availableFonts,
  customFonts,
  setCustomFonts,
  embedded = false
}) => {
  const fontInputRef = useRef(null);
  const [draggingIndex, setDraggingIndex] = useState(null);

  const addTextLayer = () => {
    const newLayer = {
      type: 'text', text: 'LABEL', font: 'Inter', size: 30, color: '#000000',
      x: 250, y: 250, opacity: 1, curved: false, radius: 150, startAngle: -90,
      isBold: true, spacing: 2, name: 'Text Layer', rotation: 0, scale: 1, shadow: false
    };
    setLayers(prev => {
      const next = [...prev, newLayer];
      setSelectedLayerIndex(next.length - 1);
      return next;
    });
    setCompExpanded(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const newLayer = { type: 'image', img, name: file.name, x: 250, y: 250, scale: 0.5, opacity: 1, rotation: 0 };
        setLayers(prev => {
          const next = [...prev, newLayer];
          setSelectedLayerIndex(next.length - 1);
          return next;
        });
        setCompExpanded(true);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleFontUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fontName = file.name.split('.')[0].replace(/[^a-zA-Z]/g, '');
    const reader = new FileReader();
    reader.onload = async (event) => {
      const fontFace = new FontFace(fontName, event.target.result);
      await fontFace.load();
      document.fonts.add(fontFace);
      setCustomFonts(prev => [...prev, { id: fontName, name: fontName }]);
      if (selectedLayerIndex !== null && layers[selectedLayerIndex]?.type === 'text') {
        updateLayer('font', fontName);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const updateLayer = (key, val) => {
    if (selectedLayerIndex === null) return;
    const n = [...layers];
    n[selectedLayerIndex][key] = val;
    setLayers(n);
  };

  const moveLayer = (index, direction) => {
    const newIndex = direction === 'up' ? index + 1 : index - 1;
    if (newIndex < 0 || newIndex >= layers.length) return;
    const nextLayers = [...layers];
    const temp = nextLayers[index];
    nextLayers[index] = nextLayers[newIndex];
    nextLayers[newIndex] = temp;
    setLayers(nextLayers);
    setSelectedLayerIndex(newIndex);
  };

  const handleDragStart = (e, index) => {
    setDraggingIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggingIndex === null || draggingIndex === targetIndex) return;
    const nextLayers = [...layers];
    const [draggedItem] = nextLayers.splice(draggingIndex, 1);
    nextLayers.splice(targetIndex, 0, draggedItem);
    setLayers(nextLayers);
    setSelectedLayerIndex(targetIndex);
    setDraggingIndex(null);
  };

  const reversedLayers = useMemo(() => [...layers].reverse(), [layers]);
  const selectedLayer = selectedLayerIndex !== null ? layers[selectedLayerIndex] : null;
  const isOpen = embedded || compExpanded;

  const content = (
    <div className={`${embedded ? '' : 'mt-2'} space-y-4`}>
      {/* Add Actions */}
      <div className="flex items-center justify-between">
        <span className="font-mono text-mono-sm text-sand">COMPOSITION</span>
        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={addTextLayer}
            className="px-gutter-sm py-1 rounded-xs bg-espresso border border-outline-variant hover:border-burnished-brass font-mono text-mono-sm text-parchment inline-flex items-center gap-1 transition-colors"
            title="Add Text"
          >
            <Type size={11} />
            <span>TEXT</span>
          </button>
          <label className="cursor-pointer px-gutter-sm py-1 rounded-xs bg-espresso border border-outline-variant hover:border-burnished-brass font-mono text-mono-sm text-parchment inline-flex items-center gap-1 transition-colors">
            <Upload size={11} />
            <span>IMAGE</span>
            <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
          </label>
        </div>
      </div>

      {/* Layer Stack */}
      <div className="space-y-1 max-h-40 overflow-y-auto atelier-scroll pr-1">
        {reversedLayers.length === 0 ? (
          <div className="p-gutter-md rounded-sm bg-espresso/40 border border-outline-variant/50 text-center">
            <p className="font-body text-body-sm text-sand">
              Add text or artwork layers to compose your dial face.
            </p>
          </div>
        ) : (
          reversedLayers.map((layer, rIdx) => {
            const actualIdx = layers.length - 1 - rIdx;
            const isSelected = selectedLayerIndex === actualIdx;
            return (
              <div
                key={actualIdx}
                draggable="true"
                onDragStart={(e) => handleDragStart(e, actualIdx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, actualIdx)}
                onClick={() => setSelectedLayerIndex(actualIdx)}
                className={`flex items-center justify-between px-2 py-1.5 rounded-sm border cursor-pointer transition-colors ${
                  draggingIndex === actualIdx ? 'opacity-40' : ''
                } ${
                  isSelected
                    ? 'border-burnished-brass bg-espresso text-parchment'
                    : 'border-outline-variant/60 bg-espresso/50 text-sand hover:border-outline hover:text-parchment'
                }`}
              >
                <div className="flex items-center gap-1.5 truncate max-w-[170px]">
                  <GripVertical size={11} className="text-outline cursor-grab shrink-0" />
                  {layer.type === 'image' ? (
                    <Upload size={11} className="text-burnished-brass shrink-0" />
                  ) : (
                    <Type size={11} className="text-burnished-brass shrink-0" />
                  )}
                  <span className="font-body text-body-sm truncate">
                    {layer.type === 'image' ? layer.name : layer.text}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => moveLayer(actualIdx, 'up')}
                    disabled={actualIdx === layers.length - 1}
                    className="text-sand hover:text-burnished-brass disabled:opacity-30 p-0.5"
                    title="Bring Forward"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayer(actualIdx, 'down')}
                    disabled={actualIdx === 0}
                    className="text-sand hover:text-burnished-brass disabled:opacity-30 p-0.5"
                    title="Send Backward"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLayers(layers.filter((_, i) => i !== actualIdx));
                      setSelectedLayerIndex(null);
                    }}
                    className="text-sand/70 hover:text-red-300 p-0.5"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Selected Layer Inspector */}
      {selectedLayer && (
        <div className="p-gutter-md bg-espresso/60 rounded-sm border border-outline-variant/60 space-y-3">
          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">SCALE / ZOOM</span>
              <span className="text-parchment">{Math.round((selectedLayer.scale || 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min="0.01"
              max="2"
              step="0.01"
              value={selectedLayer.scale || 1}
              onChange={(e) => updateLayer('scale', parseFloat(e.target.value))}
              className="atelier-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">ROTATION</span>
              <span className="text-parchment">{selectedLayer.rotation || 0}°</span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              value={selectedLayer.rotation || 0}
              onChange={(e) => updateLayer('rotation', parseInt(e.target.value, 10))}
              className="atelier-slider"
            />
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-mono-sm">
              <span className="text-sand">OPACITY</span>
              <span className="text-parchment">
                {Math.round((selectedLayer.opacity !== undefined ? selectedLayer.opacity : 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={selectedLayer.opacity !== undefined ? selectedLayer.opacity : 1}
              onChange={(e) => updateLayer('opacity', parseFloat(e.target.value))}
              className="atelier-slider"
            />
          </div>

          {selectedLayer.type === 'text' && (
            <>
              <div className="space-y-1 pt-2 border-t border-outline-variant/60">
                <span className="font-mono text-mono-sm text-sand block">TEXT CONTENT</span>
                <input
                  type="text"
                  value={selectedLayer.text}
                  onChange={(e) => updateLayer('text', e.target.value)}
                  className="w-full px-gutter-sm py-1.5 border border-outline-variant rounded-sm font-mono text-mono-sm bg-espresso text-parchment outline-none focus:border-burnished-brass"
                  placeholder="Label..."
                />
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <span className="font-mono text-mono-sm text-sand block">FONT FAMILY</span>
                  <select
                    value={selectedLayer.font}
                    onChange={(e) => {
                      if (e.target.value === 'upload-custom-font') {
                        fontInputRef.current.click();
                      } else {
                        updateLayer('font', e.target.value);
                      }
                    }}
                    className="w-full px-gutter-sm py-1.5 border border-outline-variant rounded-sm bg-espresso text-parchment font-mono text-mono-sm outline-none focus:border-burnished-brass"
                  >
                    {availableFonts.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                    <option value="upload-custom-font">+ Upload Custom Font...</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <span className="font-mono text-mono-sm text-sand block">COLOR</span>
                  <input
                    type="color"
                    value={selectedLayer.color}
                    onChange={(e) => updateLayer('color', e.target.value)}
                    className="w-9 h-8 rounded-sm border border-outline-variant p-0.5 bg-espresso cursor-pointer"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-mono text-mono-sm">
                  <span className="text-sand">FONT SIZE</span>
                  <span className="text-parchment">{selectedLayer.size}px</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="150"
                  value={selectedLayer.size}
                  onChange={(e) => updateLayer('size', parseInt(e.target.value, 10))}
                  className="atelier-slider"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-outline-variant/60">
                <label className="flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-parchment">
                  <input
                    type="checkbox"
                    checked={selectedLayer.curved || false}
                    onChange={(e) => updateLayer('curved', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C89B3C]"
                  />
                  <span>Curved</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-parchment">
                  <input
                    type="checkbox"
                    checked={selectedLayer.isBold !== false}
                    onChange={(e) => updateLayer('isBold', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C89B3C]"
                  />
                  <span>Bold</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer font-mono text-[11px] text-parchment">
                  <input
                    type="checkbox"
                    checked={selectedLayer.shadow || false}
                    onChange={(e) => updateLayer('shadow', e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#C89B3C]"
                  />
                  <span>Shadow</span>
                </label>
              </div>

              {selectedLayer.curved && (
                <div className="space-y-2.5 pt-2 border-t border-outline-variant/60">
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-mono-sm">
                      <span className="text-sand">CURVE RADIUS</span>
                      <span className="text-parchment">{selectedLayer.radius || 150}px</span>
                    </div>
                    <input
                      type="range"
                      min="20"
                      max="250"
                      value={selectedLayer.radius || 150}
                      onChange={(e) => updateLayer('radius', parseInt(e.target.value, 10))}
                      className="atelier-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-mono-sm">
                      <span className="text-sand">START ANGLE</span>
                      <span className="text-parchment">{selectedLayer.startAngle || -90}°</span>
                    </div>
                    <input
                      type="range"
                      min="-360"
                      max="360"
                      value={selectedLayer.startAngle || -90}
                      onChange={(e) => updateLayer('startAngle', parseInt(e.target.value, 10))}
                      className="atelier-slider"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between font-mono text-mono-sm">
                      <span className="text-sand">LETTER SPACING</span>
                      <span className="text-parchment">{selectedLayer.spacing || 2}px</span>
                    </div>
                    <input
                      type="range"
                      min="-10"
                      max="30"
                      value={selectedLayer.spacing || 2}
                      onChange={(e) => updateLayer('spacing', parseInt(e.target.value, 10))}
                      className="atelier-slider"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <input
        type="file"
        ref={fontInputRef}
        className="hidden"
        accept=".ttf,.otf,.woff"
        onChange={handleFontUpload}
      />
    </div>
  );

  if (embedded) return content;

  return (
    <section className="sidebar-section">
      <div
        className="flex items-center justify-between cursor-pointer py-1 select-none"
        onClick={() => setCompExpanded(!compExpanded)}
      >
        <h2 className="font-mono text-mono-sm text-sand flex items-center gap-1.5">
          <Layers size={12} className="text-burnished-brass" /> Composition
        </h2>
        <ChevronDown size={12} className={`transition-transform duration-200 text-sand ${compExpanded ? 'rotate-180' : ''}`} />
      </div>
      {isOpen && content}
    </section>
  );
};
