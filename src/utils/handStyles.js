/**
 * Realistic horology watch-hand renderer for Canvas 2D.
 *
 * Normalized coordinate system (used by both built-in styles and custom vector defs):
 * - Pivot sits at (0, 0).
 * - Hands point straight UP (-y toward tip around -100, +y counterweight tail up to ~+28).
 * - Scale factors:
 *     hour   = (radius * 0.54) / 100
 *     minute = (radius * 0.82) / 100
 *     second = (radius * 0.88) / 100
 */

export const HAND_FINISHES = [
  { id: 'silver',   name: 'Silver',      fill: '#E5E7EB', facet: '#FFFFFF', shadow: '#6B7280', stroke: '#374151' },
  { id: 'gold',     name: 'Gold',        fill: '#F59E0B', facet: '#FEF3C7', shadow: '#B45309', stroke: '#78350F' },
  { id: 'rosegold', name: 'Rose Gold',   fill: '#E0A96D', facet: '#FDE6D2', shadow: '#9A5B2C', stroke: '#6A3814' },
  { id: 'blued',    name: 'Blued Steel', fill: '#1D4ED8', facet: '#60A5FA', shadow: '#1E3A8A', stroke: '#172554' },
  { id: 'black',    name: 'Black',       fill: '#1F2937', facet: '#4B5563', shadow: '#030712', stroke: '#09090B' },
];

export const BUILTIN_HAND_STYLES = [
  { id: 'dauphine',  name: 'Dauphine (Faceted)', description: 'Two-tone beveled diamond taper' },
  { id: 'sword',     name: 'Sword (Diver)',      description: 'Broad tapered blade with lume slot' },
  { id: 'mercedes',  name: 'Mercedes',           description: 'Three-spoke luminous circle hour hand' },
  { id: 'cathedral', name: 'Cathedral',          description: 'Vintage bulbous segmented lume frame' },
  { id: 'baton',     name: 'Baton (Minimalist)', description: 'Clean parallel bar with thin lume strip' },
  { id: 'leaf',      name: 'Leaf (Feuille)',     description: 'Graceful curved willow-leaf dress hands' },
  { id: 'syringe',   name: 'Syringe (Vintage)',  description: 'Rectangular body tapering to fine needle' },
];

const BUILTIN_STYLE_IDS = new Set(BUILTIN_HAND_STYLES.map((s) => s.id));

const HOUR_SCALE_RATIO = 0.54;
const MINUTE_SCALE_RATIO = 0.82;
const SECOND_SCALE_RATIO = 0.88;

/**
 * Checks whether an array contains at least 3 valid [x, y] finite numeric pairs.
 */
function isValidPointArray(points) {
  if (!Array.isArray(points) || points.length < 3) return false;
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (
      !Array.isArray(pt) ||
      pt.length < 2 ||
      typeof pt[0] !== 'number' ||
      typeof pt[1] !== 'number' ||
      !Number.isFinite(pt[0]) ||
      !Number.isFinite(pt[1])
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Validates a custom vector hand definition safely.
 *
 * Expected schema:
 * {
 *   name: string,
 *   hour:   { points: [[x, y], ...], lumePoints?: [[x, y], ...], widthScale?: number },
 *   minute: { points: [[x, y], ...], lumePoints?: [[x, y], ...], widthScale?: number },
 *   second: { points: [[x, y], ...], lollipop?: { y: number, r: number } }
 * }
 */
export function isValidCustomHandDef(def) {
  if (!def || typeof def !== 'object') return false;
  if (def.name !== undefined && typeof def.name !== 'string') return false;

  const { hour, minute, second } = def;
  if (!hour || typeof hour !== 'object' || !isValidPointArray(hour.points)) return false;
  if (!minute || typeof minute !== 'object' || !isValidPointArray(minute.points)) return false;
  if (!second || typeof second !== 'object' || !isValidPointArray(second.points)) return false;

  if (hour.lumePoints !== undefined && hour.lumePoints !== null && !isValidPointArray(hour.lumePoints)) {
    return false;
  }
  if (minute.lumePoints !== undefined && minute.lumePoints !== null && !isValidPointArray(minute.lumePoints)) {
    return false;
  }
  if (hour.widthScale !== undefined && (typeof hour.widthScale !== 'number' || !Number.isFinite(hour.widthScale) || hour.widthScale <= 0)) {
    return false;
  }
  if (minute.widthScale !== undefined && (typeof minute.widthScale !== 'number' || !Number.isFinite(minute.widthScale) || minute.widthScale <= 0)) {
    return false;
  }
  if (second.lollipop !== undefined && second.lollipop !== null) {
    const { y, r } = second.lollipop;
    if (typeof y !== 'number' || typeof r !== 'number' || !Number.isFinite(y) || !Number.isFinite(r) || r <= 0) {
      return false;
    }
  }

  return true;
}

function getFinish(finishId) {
  return HAND_FINISHES.find((f) => f.id === finishId) || HAND_FINISHES[0];
}

function strokeWidthLocal(radius, scale, ratio = 0.0042, minPx = 0.55) {
  return Math.max(minPx, radius * ratio) / scale;
}

function makeMetallicGradient(ctx, halfWidth, finish) {
  const grad = ctx.createLinearGradient(-halfWidth, 0, halfWidth, 0);
  grad.addColorStop(0, finish.facet);
  grad.addColorStop(0.45, finish.fill);
  grad.addColorStop(0.55, finish.fill);
  grad.addColorStop(1, finish.shadow);
  return grad;
}

function tracePolygon(ctx, points, widthScale = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0][0] * widthScale, points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0] * widthScale, points[i][1]);
  }
  ctx.closePath();
}

function renderWithShadow(ctx, radius, shadow, fillSilhouette, drawBody) {
  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
    ctx.shadowBlur = Math.max(2, radius * 0.032);
    ctx.shadowOffsetX = Math.max(0.8, radius * 0.013);
    ctx.shadowOffsetY = Math.max(1.2, radius * 0.019);
    fillSilhouette();
    ctx.restore();
  }
  drawBody();
}

function drawStandardSecondNeedle(ctx, radius, scale, color, opts = {}, shadowOnly = false) {
  const {
    tail = 24,
    baseHalf = 1.65,
    tipHalf = 0.55,
    counterweight = 'round',
    lollipop = null,
    lumeColor = '#F0FDF4',
  } = opts;

  const outlineW = strokeWidthLocal(radius, scale, 0.0028, 0.35);

  const traceNeedle = () => {
    ctx.beginPath();
    ctx.moveTo(-baseHalf, tail);
    ctx.lineTo(-baseHalf * 0.9, 0);
    ctx.lineTo(-tipHalf, -100);
    ctx.lineTo(tipHalf, -100);
    ctx.lineTo(baseHalf * 0.9, 0);
    ctx.lineTo(baseHalf, tail);
    ctx.closePath();

    if (counterweight === 'round') {
      ctx.moveTo(3.2, tail - 7);
      ctx.arc(0, tail - 7, 3.2, 0, Math.PI * 2);
    } else if (counterweight === 'oval') {
      ctx.moveTo(2.9, tail - 6);
      ctx.ellipse(0, tail - 6, 2.9, 5.2, 0, 0, Math.PI * 2);
    } else if (counterweight === 'leaf') {
      ctx.moveTo(0, tail + 2);
      ctx.quadraticCurveTo(4.0, tail - 5, 0, tail - 13);
      ctx.quadraticCurveTo(-4.0, tail - 5, 0, tail + 2);
    }

    if (lollipop) {
      ctx.moveTo(lollipop.r, lollipop.y);
      ctx.arc(0, lollipop.y, lollipop.r, 0, Math.PI * 2);
    }
  };

  ctx.save();
  ctx.fillStyle = color;
  traceNeedle();
  ctx.fill();

  if (!shadowOnly && lollipop) {
    ctx.beginPath();
    ctx.arc(0, lollipop.y, Math.max(0.5, lollipop.r - 1.35), 0, Math.PI * 2);
    ctx.fillStyle = lumeColor;
    ctx.fill();
    ctx.lineWidth = outlineW;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.stroke();
  }
  ctx.restore();
}

function drawDiamondLollipopSecond(ctx, radius, scale, color, lumeColor, shadowOnly = false) {
  const cy = -71;
  const rx = 4.2;
  const ry = 6.2;
  const outlineW = strokeWidthLocal(radius, scale, 0.0028, 0.35);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-1.6, 23);
  ctx.lineTo(-1.4, 0);
  ctx.lineTo(-0.55, -100);
  ctx.lineTo(0.55, -100);
  ctx.lineTo(1.4, 0);
  ctx.lineTo(1.6, 23);
  ctx.closePath();
  ctx.fill();

  // Teardrop counterweight
  ctx.beginPath();
  ctx.ellipse(0, 17, 2.8, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vintage diamond lume pointer
  ctx.beginPath();
  ctx.moveTo(0, cy - ry);
  ctx.lineTo(rx, cy);
  ctx.lineTo(0, cy + ry);
  ctx.lineTo(-rx, cy);
  ctx.closePath();
  ctx.fill();

  if (shadowOnly) return;

  ctx.beginPath();
  ctx.moveTo(0, cy - ry + 1.9);
  ctx.lineTo(rx - 1.4, cy);
  ctx.lineTo(0, cy + ry - 1.9);
  ctx.lineTo(-(rx - 1.4), cy);
  ctx.closePath();
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.stroke();
}

/* -------------------------------------------------------------------------- */
/* Built-in Hand Style Renderers                                              */
/* -------------------------------------------------------------------------- */

function drawDauphineHand(ctx, { radius, scale, finish, isHour, shadowOnly = false }) {
  const w = isHour ? 13.5 : 7.8;
  const tail = isHour ? 21 : 17;
  const shoulder = -11;
  const sw = strokeWidthLocal(radius, scale, 0.0038, 0.45);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(0, tail);
    ctx.lineTo(-w, shoulder);
    ctx.lineTo(0, -100);
    ctx.lineTo(w, shoulder);
    ctx.closePath();
  };

  if (shadowOnly) {
    traceOuter();
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  // Left bright beveled facet
  const leftGrad = ctx.createLinearGradient(-w, -40, 0, -40);
  leftGrad.addColorStop(0, finish.facet);
  leftGrad.addColorStop(0.55, finish.fill);
  leftGrad.addColorStop(1, finish.facet);

  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(-w, shoulder);
  ctx.lineTo(0, -100);
  ctx.closePath();
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right shaded beveled facet
  const rightGrad = ctx.createLinearGradient(0, -40, w, -40);
  rightGrad.addColorStop(0, finish.fill);
  rightGrad.addColorStop(0.5, finish.shadow);
  rightGrad.addColorStop(1, finish.fill);

  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(w, shoulder);
  ctx.lineTo(0, -100);
  ctx.closePath();
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Center ridge highlight
  ctx.beginPath();
  ctx.moveTo(0, tail - 2);
  ctx.lineTo(0, -98);
  ctx.strokeStyle = finish.facet;
  ctx.lineWidth = sw * 0.85;
  ctx.stroke();

  // Outer crisp stroke
  traceOuter();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawSwordHand(ctx, { radius, scale, finish, lumeColor, isHour, shadowOnly = false }) {
  const baseW = isHour ? 6.8 : 4.2;
  const shoulderW = isHour ? 13.8 : 8.2;
  const midW = isHour ? 11.2 : 6.6;
  const tail = isHour ? 18 : 15;
  const sw = strokeWidthLocal(radius, scale, 0.004, 0.45);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-baseW * 0.72, tail);
    ctx.lineTo(-baseW, 0);
    ctx.lineTo(-shoulderW, -20);
    ctx.lineTo(-midW, -64);
    ctx.lineTo(0, -100);
    ctx.lineTo(midW, -64);
    ctx.lineTo(shoulderW, -20);
    ctx.lineTo(baseW, 0);
    ctx.lineTo(baseW * 0.72, tail);
    ctx.closePath();
  };

  traceOuter();
  if (shadowOnly) {
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  ctx.fillStyle = makeMetallicGradient(ctx, shoulderW, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner lume slot
  const lwS = isHour ? 7.6 : 4.1;
  const lwM = isHour ? 5.6 : 3.0;
  ctx.beginPath();
  ctx.moveTo(0, -84);
  ctx.lineTo(lwM, -62);
  ctx.lineTo(lwS, -24);
  ctx.lineTo(0, -17);
  ctx.lineTo(-lwS, -24);
  ctx.lineTo(-lwM, -62);
  ctx.closePath();
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.75;
  ctx.stroke();
}

function drawMercedesHourHand(ctx, { radius, scale, finish, lumeColor, shadowOnly = false }) {
  const stemW = 4.6;
  const circleY = -55;
  const outerR = 17.5;
  const innerR = 12.6;
  const tail = 18;
  const sw = strokeWidthLocal(radius, scale, 0.0042, 0.5);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-stemW * 0.8, tail);
    ctx.lineTo(-stemW, circleY + outerR * 0.65);
    ctx.lineTo(stemW, circleY + outerR * 0.65);
    ctx.lineTo(stemW * 0.8, tail);
    ctx.closePath();

    // Mercedes housing circle
    ctx.moveTo(outerR, circleY);
    ctx.arc(0, circleY, outerR, 0, Math.PI * 2);

    // Triangular sword tip
    ctx.moveTo(-outerR * 0.58, circleY - outerR * 0.76);
    ctx.lineTo(0, -100);
    ctx.lineTo(outerR * 0.58, circleY - outerR * 0.76);
    ctx.closePath();
  };

  if (shadowOnly) {
    traceOuter();
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  ctx.fillStyle = makeMetallicGradient(ctx, outerR, finish);
  traceOuter();
  ctx.fill();

  // Outer crisp stroke on stem & tip & circle separately for clean contours
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-stemW * 0.8, tail);
  ctx.lineTo(-stemW, circleY + outerR * 0.65);
  ctx.moveTo(stemW * 0.8, tail);
  ctx.lineTo(stemW, circleY + outerR * 0.65);
  ctx.moveTo(-stemW * 0.8, tail);
  ctx.lineTo(stemW * 0.8, tail);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-outerR * 0.58, circleY - outerR * 0.76);
  ctx.lineTo(0, -100);
  ctx.lineTo(outerR * 0.58, circleY - outerR * 0.76);
  ctx.stroke();

  // Luminous tip inset
  ctx.beginPath();
  ctx.moveTo(-4.0, circleY - outerR + 0.5);
  ctx.lineTo(0, -89);
  ctx.lineTo(4.0, circleY - outerR + 0.5);
  ctx.closePath();
  ctx.fillStyle = lumeColor;
  ctx.fill();

  // Outer bezel circle
  ctx.beginPath();
  ctx.arc(0, circleY, outerR, 0, Math.PI * 2);
  ctx.fillStyle = makeMetallicGradient(ctx, outerR, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.stroke();

  // Luminous interior circle
  ctx.beginPath();
  ctx.arc(0, circleY, innerR, 0, Math.PI * 2);
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.75;
  ctx.stroke();

  // Iconic three-spoke divider
  const spokeAngles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  ctx.save();
  ctx.translate(0, circleY);
  for (let i = 0; i < spokeAngles.length; i += 1) {
    const a = spokeAngles[i];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (innerR + 1), Math.sin(a) * (innerR + 1));
    ctx.strokeStyle = finish.stroke;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'butt';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * (innerR + 1), Math.sin(a) * (innerR + 1));
    ctx.strokeStyle = finish.fill;
    ctx.lineWidth = 1.9;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = finish.fill;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.5;
  ctx.stroke();
  ctx.restore();
}

function drawCathedralHourHand(ctx, { radius, scale, finish, lumeColor, shadowOnly = false }) {
  const sw = strokeWidthLocal(radius, scale, 0.0042, 0.5);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-4.0, 19);
    ctx.quadraticCurveTo(0, 23, 4.0, 19);
    ctx.lineTo(4.6, -12);
    // Bulbous stained-glass cathedral body
    ctx.bezierCurveTo(18.5, -24, 19.5, -58, 12.2, -73);
    ctx.quadraticCurveTo(5.8, -82, 0, -100);
    ctx.quadraticCurveTo(-5.8, -82, -12.2, -73);
    ctx.bezierCurveTo(-19.5, -58, -18.5, -24, -4.6, -12);
    ctx.closePath();
  };

  traceOuter();
  if (shadowOnly) {
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  ctx.fillStyle = makeMetallicGradient(ctx, 18, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Inner cathedral lume window
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.bezierCurveTo(13.2, -28, 14.0, -56, 7.6, -69);
  ctx.quadraticCurveTo(2.8, -77, 0, -83);
  ctx.quadraticCurveTo(-2.8, -77, -7.6, -69);
  ctx.bezierCurveTo(-14.0, -56, -13.2, -28, 0, -19);
  ctx.closePath();
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.7;
  ctx.stroke();

  // Gothic segmented tracery ribs inside the lume cavity
  ctx.save();
  ctx.lineCap = 'round';
  const drawRib = (fn) => {
    fn();
    ctx.strokeStyle = finish.stroke;
    ctx.lineWidth = 3.0;
    ctx.stroke();
    fn();
    ctx.strokeStyle = finish.fill;
    ctx.lineWidth = 1.65;
    ctx.stroke();
  };

  // Vertical lower rib + angled Y arms separating lower and upper stained-glass panes
  drawRib(() => {
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(0, -54);
    ctx.moveTo(0, -54);
    ctx.quadraticCurveTo(5.2, -57, 10.6, -54);
    ctx.moveTo(0, -54);
    ctx.quadraticCurveTo(-5.2, -57, -10.6, -54);
  });
  ctx.restore();
}

function drawCathedralMinuteHand(ctx, { radius, scale, finish, lumeColor, shadowOnly = false }) {
  const sw = strokeWidthLocal(radius, scale, 0.0038, 0.45);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-2.8, 16);
    ctx.quadraticCurveTo(0, 19, 2.8, 16);
    ctx.lineTo(3.4, -10);
    ctx.bezierCurveTo(8.8, -24, 8.6, -56, 5.2, -74);
    ctx.lineTo(0, -100);
    ctx.lineTo(-5.2, -74);
    ctx.bezierCurveTo(-8.6, -56, -8.8, -24, -3.4, -10);
    ctx.closePath();
  };

  traceOuter();
  if (shadowOnly) {
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  ctx.fillStyle = makeMetallicGradient(ctx, 8.5, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Elongated segmented lume channel
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(4.7, -26, 4.9, -56, 2.6, -72);
  ctx.lineTo(0, -86);
  ctx.lineTo(-2.6, -72);
  ctx.bezierCurveTo(-4.9, -56, -4.7, -26, 0, -18);
  ctx.closePath();
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.65;
  ctx.stroke();

  // Vintage metallic cross-bridge
  ctx.beginPath();
  ctx.moveTo(-4.6, -48);
  ctx.lineTo(4.6, -48);
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = finish.fill;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawBatonHand(ctx, { radius, scale, finish, lumeColor, isHour, shadowOnly = false }) {
  const hw = isHour ? 7.6 : 4.2;
  const tail = isHour ? 16 : 14;
  const sw = strokeWidthLocal(radius, scale, 0.0038, 0.45);
  const chamfer = isHour ? 3.8 : 2.6;

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-hw, tail - 1.5);
    ctx.lineTo(-hw, -100 + chamfer);
    ctx.lineTo(-hw * 0.55, -100);
    ctx.lineTo(hw * 0.55, -100);
    ctx.lineTo(hw, -100 + chamfer);
    ctx.lineTo(hw, tail - 1.5);
    ctx.lineTo(0, tail);
    ctx.closePath();
  };

  if (shadowOnly) {
    traceOuter();
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  // Left half bright facet
  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(-hw, tail - 1.5);
  ctx.lineTo(-hw, -100 + chamfer);
  ctx.lineTo(-hw * 0.55, -100);
  ctx.lineTo(0, -100);
  ctx.closePath();
  ctx.fillStyle = finish.facet;
  ctx.fill();

  // Right half shaded facet
  ctx.beginPath();
  ctx.moveTo(0, tail);
  ctx.lineTo(hw, tail - 1.5);
  ctx.lineTo(hw, -100 + chamfer);
  ctx.lineTo(hw * 0.55, -100);
  ctx.lineTo(0, -100);
  ctx.closePath();
  ctx.fillStyle = finish.fill;
  ctx.fill();

  // Subtle right bevel shadow edge
  ctx.fillStyle = finish.shadow;
  ctx.fillRect(hw * 0.58, -100 + chamfer, hw * 0.42, 100 - chamfer + tail - 1.5);

  traceOuter();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp narrow lume strip
  const lhw = isHour ? 2.5 : 1.35;
  ctx.beginPath();
  ctx.rect(-lhw, -91, lhw * 2, 74);
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.65;
  ctx.stroke();
}

function drawLeafHand(ctx, { radius, scale, finish, isHour, shadowOnly = false }) {
  const hw = isHour ? 12.2 : 6.6;
  const tail = isHour ? 19 : 16;
  const tailW = isHour ? 3.2 : 1.9;
  const sw = strokeWidthLocal(radius, scale, 0.0036, 0.42);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(0, tail);
    ctx.bezierCurveTo(tailW, tail - 2, tailW * 1.15, 4, tailW * 1.1, 0);
    ctx.bezierCurveTo(hw * 1.18, -18, hw * 1.08, -58, 0, -100);
    ctx.bezierCurveTo(-hw * 1.08, -58, -hw * 1.18, -18, -tailW * 1.1, 0);
    ctx.bezierCurveTo(-tailW * 1.15, 4, -tailW, tail - 2, 0, tail);
    ctx.closePath();
  };

  traceOuter();
  if (shadowOnly) {
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  const grad = ctx.createLinearGradient(-hw, -40, hw, -40);
  grad.addColorStop(0, finish.facet);
  grad.addColorStop(0.35, finish.fill);
  grad.addColorStop(0.65, finish.shadow);
  grad.addColorStop(1, finish.fill);
  ctx.fillStyle = grad;
  ctx.fill();

  // Graceful specular highlight spine
  ctx.beginPath();
  ctx.moveTo(-hw * 0.14, -8);
  ctx.quadraticCurveTo(-hw * 0.12, -52, 0, -94);
  ctx.strokeStyle = finish.facet;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = sw * 1.1;
  ctx.stroke();
  ctx.globalAlpha = 1;

  traceOuter();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawSyringeHand(ctx, { radius, scale, finish, lumeColor, isHour, shadowOnly = false }) {
  const bw = isHour ? 10.2 : 5.8;
  const shoulderY = isHour ? -62 : -68;
  const needleBaseW = isHour ? 2.1 : 1.45;
  const needleTipW = isHour ? 0.65 : 0.45;
  const tail = isHour ? 17 : 15;
  const sw = strokeWidthLocal(radius, scale, 0.0038, 0.45);

  const traceOuter = () => {
    ctx.beginPath();
    ctx.moveTo(-bw * 0.62, tail - 3);
    ctx.quadraticCurveTo(0, tail + 2, bw * 0.62, tail - 3);
    ctx.lineTo(bw * 0.72, 0);
    ctx.lineTo(bw, -11);
    ctx.lineTo(bw, shoulderY);
    ctx.lineTo(needleBaseW, shoulderY - 3);
    ctx.lineTo(needleTipW, -100);
    ctx.lineTo(-needleTipW, -100);
    ctx.lineTo(-needleBaseW, shoulderY - 3);
    ctx.lineTo(-bw, shoulderY);
    ctx.lineTo(-bw, -11);
    ctx.lineTo(-bw * 0.72, 0);
    ctx.closePath();
  };

  traceOuter();
  if (shadowOnly) {
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  ctx.fillStyle = makeMetallicGradient(ctx, bw, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Rectangular lume window inside barrel
  const lw = isHour ? 5.6 : 3.0;
  const topY = shoulderY + 5;
  const botY = -17;
  ctx.beginPath();
  ctx.rect(-lw, topY, lw * 2, botY - topY);
  ctx.fillStyle = lumeColor;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw * 0.7;
  ctx.stroke();
}

function drawCustomVectorHand(ctx, { radius, scale, finish, lumeColor, secondHandColor, handDef, isSecond, shadowOnly = false }) {
  const sw = strokeWidthLocal(radius, scale, 0.0038, 0.45);
  const wScale = !isSecond && typeof handDef.widthScale === 'number' ? handDef.widthScale : 1;

  if (isSecond) {
    tracePolygon(ctx, handDef.points, 1);
    ctx.fillStyle = secondHandColor;
    ctx.fill();

    if (handDef.lollipop) {
      const { y, r } = handDef.lollipop;
      ctx.beginPath();
      ctx.arc(0, y, r, 0, Math.PI * 2);
      ctx.fillStyle = secondHandColor;
      ctx.fill();

      if (!shadowOnly) {
        ctx.beginPath();
        ctx.arc(0, y, Math.max(0.4, r - 1.3), 0, Math.PI * 2);
        ctx.fillStyle = lumeColor;
        ctx.fill();
        ctx.lineWidth = sw * 0.65;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.stroke();
      }
    }
    return;
  }

  if (shadowOnly) {
    tracePolygon(ctx, handDef.points, wScale);
    ctx.fillStyle = finish.fill;
    ctx.fill();
    return;
  }

  let maxAbsX = 4;
  for (let i = 0; i < handDef.points.length; i += 1) {
    const ax = Math.abs(handDef.points[i][0] * wScale);
    if (ax > maxAbsX) maxAbsX = ax;
  }

  tracePolygon(ctx, handDef.points, wScale);
  ctx.fillStyle = makeMetallicGradient(ctx, maxAbsX, finish);
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = sw;
  ctx.lineJoin = 'round';
  ctx.stroke();

  if (handDef.lumePoints) {
    tracePolygon(ctx, handDef.lumePoints, wScale);
    ctx.fillStyle = lumeColor;
    ctx.fill();
    ctx.strokeStyle = finish.stroke;
    ctx.lineWidth = sw * 0.68;
    ctx.stroke();
  }
}

function drawCenterPinion(ctx, { cx, cy, radius, finish, secondHandColor, shadow }) {
  const outerR = Math.max(3.2, radius * 0.048);
  const innerR = outerR * 0.58;
  const rivetR = outerR * 0.32;
  const showSecond = secondHandColor !== 'none';

  ctx.save();
  ctx.translate(cx, cy);

  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = Math.max(1.5, radius * 0.022);
    ctx.shadowOffsetX = Math.max(0.5, radius * 0.008);
    ctx.shadowOffsetY = Math.max(0.8, radius * 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fillStyle = finish.fill;
    ctx.fill();
    ctx.restore();
  }

  // Outer metallic cap
  const outerGrad = ctx.createRadialGradient(-outerR * 0.32, -outerR * 0.32, outerR * 0.1, 0, 0, outerR);
  outerGrad.addColorStop(0, finish.facet);
  outerGrad.addColorStop(0.55, finish.fill);
  outerGrad.addColorStop(1, finish.shadow);
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();
  ctx.strokeStyle = finish.stroke;
  ctx.lineWidth = Math.max(0.6, radius * 0.004);
  ctx.stroke();

  // Inner metallic bushing ring
  const innerGrad = ctx.createRadialGradient(innerR * 0.25, innerR * 0.25, innerR * 0.1, 0, 0, innerR);
  innerGrad.addColorStop(0, finish.shadow);
  innerGrad.addColorStop(0.7, finish.fill);
  innerGrad.addColorStop(1, finish.facet);
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.fillStyle = innerGrad;
  ctx.fill();

  // Center rivet dot
  ctx.beginPath();
  ctx.arc(0, 0, rivetR, 0, Math.PI * 2);
  ctx.fillStyle = showSecond ? secondHandColor : finish.stroke;
  ctx.fill();

  // Tiny specular highlight dot
  ctx.beginPath();
  ctx.arc(-rivetR * 0.32, -rivetR * 0.32, rivetR * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fill();

  ctx.restore();
}

function getHandAngles(timeMinutes, liveClock) {
  if (liveClock) {
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    return {
      hourAngle: (h / 12) * Math.PI * 2 - Math.PI / 2,
      minuteAngle: (m / 60) * Math.PI * 2 - Math.PI / 2,
      secondAngle: (s / 60) * Math.PI * 2 - Math.PI / 2,
    };
  }

  const mins = Number.isFinite(timeMinutes) ? timeMinutes : 610;
  const wrapped = ((mins % 720) + 720) % 720;
  const h = wrapped / 60;
  const m = wrapped % 60;
  return {
    hourAngle: (h / 12) * Math.PI * 2 - Math.PI / 2,
    minuteAngle: (m / 60) * Math.PI * 2 - Math.PI / 2,
    secondAngle: (37 / 60) * Math.PI * 2 - Math.PI / 2,
  };
}

/**
 * Draws a complete horology hand set (hour, minute, optional second, layered pinion cap)
 * onto a Canvas 2D context.
 */
export function drawHorologyHands(
  ctx,
  {
    cx,
    cy,
    radius,
    styleId = 'dauphine',
    customHandDef = null,
    finishId = 'silver',
    lumeColor = '#F0FDF4',
    secondHandColor = '#D32F2F',
    timeMinutes = 610,
    liveClock = false,
    shadow = true,
  }
) {
  if (!ctx || !Number.isFinite(radius) || radius <= 0) return;

  const finish = getFinish(finishId);
  const { hourAngle, minuteAngle, secondAngle } = getHandAngles(timeMinutes, liveClock);

  const hasValidCustom = isValidCustomHandDef(customHandDef);
  const useCustom = hasValidCustom && (styleId === 'custom' || !BUILTIN_STYLE_IDS.has(styleId));
  const resolvedStyle = !useCustom && BUILTIN_STYLE_IDS.has(styleId) ? styleId : 'dauphine';

  const hourScale = (radius * HOUR_SCALE_RATIO) / 100;
  const minuteScale = (radius * MINUTE_SCALE_RATIO) / 100;
  const secondScale = (radius * SECOND_SCALE_RATIO) / 100;

  const drawInHandSpace = (angle, scale, drawFn) => {
    ctx.save();
    ctx.translate(cx, cy);
    // Hand geometry points along -y (12 o'clock), so shift standard trig angle by +PI/2.
    ctx.rotate(angle + Math.PI / 2);
    ctx.scale(scale, scale);
    renderWithShadow(
      ctx,
      radius,
      shadow,
      () => drawFn(true),
      () => drawFn(false)
    );
    ctx.restore();
  };

  // --- Hour Hand ---
  drawInHandSpace(hourAngle, hourScale, (shadowOnly) => {
    if (useCustom) {
      drawCustomVectorHand(ctx, {
        radius,
        scale: hourScale,
        finish,
        lumeColor,
        secondHandColor,
        handDef: customHandDef.hour,
        isSecond: false,
        shadowOnly,
      });
      return;
    }
    switch (resolvedStyle) {
      case 'sword':
        drawSwordHand(ctx, { radius, scale: hourScale, finish, lumeColor, isHour: true, shadowOnly });
        break;
      case 'mercedes':
        drawMercedesHourHand(ctx, { radius, scale: hourScale, finish, lumeColor, shadowOnly });
        break;
      case 'cathedral':
        drawCathedralHourHand(ctx, { radius, scale: hourScale, finish, lumeColor, shadowOnly });
        break;
      case 'baton':
        drawBatonHand(ctx, { radius, scale: hourScale, finish, lumeColor, isHour: true, shadowOnly });
        break;
      case 'leaf':
        drawLeafHand(ctx, { radius, scale: hourScale, finish, isHour: true, shadowOnly });
        break;
      case 'syringe':
        drawSyringeHand(ctx, { radius, scale: hourScale, finish, lumeColor, isHour: true, shadowOnly });
        break;
      case 'dauphine':
      default:
        drawDauphineHand(ctx, { radius, scale: hourScale, finish, isHour: true, shadowOnly });
        break;
    }
  });

  // --- Minute Hand ---
  drawInHandSpace(minuteAngle, minuteScale, (shadowOnly) => {
    if (useCustom) {
      drawCustomVectorHand(ctx, {
        radius,
        scale: minuteScale,
        finish,
        lumeColor,
        secondHandColor,
        handDef: customHandDef.minute,
        isSecond: false,
        shadowOnly,
      });
      return;
    }
    switch (resolvedStyle) {
      case 'sword':
      case 'mercedes':
        drawSwordHand(ctx, { radius, scale: minuteScale, finish, lumeColor, isHour: false, shadowOnly });
        break;
      case 'cathedral':
        drawCathedralMinuteHand(ctx, { radius, scale: minuteScale, finish, lumeColor, shadowOnly });
        break;
      case 'baton':
        drawBatonHand(ctx, { radius, scale: minuteScale, finish, lumeColor, isHour: false, shadowOnly });
        break;
      case 'leaf':
        drawLeafHand(ctx, { radius, scale: minuteScale, finish, isHour: false, shadowOnly });
        break;
      case 'syringe':
        drawSyringeHand(ctx, { radius, scale: minuteScale, finish, lumeColor, isHour: false, shadowOnly });
        break;
      case 'dauphine':
      default:
        drawDauphineHand(ctx, { radius, scale: minuteScale, finish, isHour: false, shadowOnly });
        break;
    }
  });

  // --- Second Hand ---
  if (secondHandColor !== 'none') {
    const secColor = secondHandColor || '#D32F2F';
    drawInHandSpace(secondAngle, secondScale, (shadowOnly) => {
      if (useCustom) {
        drawCustomVectorHand(ctx, {
          radius,
          scale: secondScale,
          finish,
          lumeColor,
          secondHandColor: secColor,
          handDef: customHandDef.second,
          isSecond: true,
          shadowOnly,
        });
        return;
      }
      switch (resolvedStyle) {
        case 'mercedes':
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 24,
            baseHalf: 1.55,
            tipHalf: 0.55,
            counterweight: 'round',
            lollipop: { y: -64, r: 4.9 },
            lumeColor,
          }, shadowOnly);
          break;
        case 'sword':
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 23,
            baseHalf: 1.65,
            tipHalf: 0.55,
            counterweight: 'oval',
            lollipop: { y: -70, r: 4.1 },
            lumeColor,
          }, shadowOnly);
          break;
        case 'cathedral':
          drawDiamondLollipopSecond(ctx, radius, secondScale, secColor, lumeColor, shadowOnly);
          break;
        case 'leaf':
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 23,
            baseHalf: 1.35,
            tipHalf: 0.45,
            counterweight: 'leaf',
          }, shadowOnly);
          break;
        case 'baton':
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 24,
            baseHalf: 1.15,
            tipHalf: 0.55,
            counterweight: 'none',
          }, shadowOnly);
          break;
        case 'syringe':
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 22,
            baseHalf: 1.4,
            tipHalf: 0.45,
            counterweight: 'oval',
          }, shadowOnly);
          break;
        case 'dauphine':
        default:
          drawStandardSecondNeedle(ctx, radius, secondScale, secColor, {
            tail: 24,
            baseHalf: 1.55,
            tipHalf: 0.48,
            counterweight: 'round',
          }, shadowOnly);
          break;
      }
    });
  }

  // --- Layered Center Pinion Cap ---
  drawCenterPinion(ctx, { cx, cy, radius, finish, secondHandColor, shadow });
}

/**
 * Draws a subtle diagonal sapphire crystal sheen clipped to the dial circle.
 */
export function drawCrystalSheen(ctx, cx, cy, radius) {
  if (!ctx || !Number.isFinite(radius) || radius <= 0) return;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Primary diagonal anti-reflective sapphire sheen
  const sheen = ctx.createLinearGradient(
    cx - radius * 0.85,
    cy - radius * 0.85,
    cx + radius * 0.85,
    cy + radius * 0.85
  );
  sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.09)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(0.84, 'rgba(255, 255, 255, 0.0)');
  sheen.addColorStop(1.0, 'rgba(255, 255, 255, 0.05)');

  ctx.fillStyle = sheen;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Subtle curved inner dome glint along upper-left edge
  const edgeGlint = ctx.createRadialGradient(
    cx - radius * 0.35,
    cy - radius * 0.42,
    radius * 0.1,
    cx - radius * 0.15,
    cy - radius * 0.25,
    radius * 1.1
  );
  edgeGlint.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  edgeGlint.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
  edgeGlint.addColorStop(1, 'rgba(0, 0, 0, 0.04)');

  ctx.fillStyle = edgeGlint;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  ctx.restore();
}
