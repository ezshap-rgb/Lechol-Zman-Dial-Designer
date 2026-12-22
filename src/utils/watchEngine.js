export const CALIBRATED_SLOPE = 30.01;
export const CALIBRATED_INTERCEPT = -28.42;

export const USER_WATCHES_STORAGE_KEY = 'rb_atelier_user_watches_v1';

export const RUBRIC_COMPONENTS = [
  {
    key: 'movement',
    label: 'Movement',
    weight: 0.25,
    weightLabel: '25%',
    desc: 'Accuracy, architecture, finishing, power reserve, serviceability',
  },
  {
    key: 'caseFinishing',
    label: 'Case Finishing',
    weight: 0.20,
    weightLabel: '20%',
    desc: 'Material authenticity, machining, brushing/polishing, bezel/crown, WR',
  },
  {
    key: 'dialHands',
    label: 'Dial & Hands',
    weight: 0.15,
    weightLabel: '15%',
    desc: 'Printing, applied indices, alignment, lume, hand finishing',
  },
  {
    key: 'assemblyQC',
    label: 'Assembly & QC',
    weight: 0.15,
    weightLabel: '15%',
    desc: 'Alignment, regulation, consistency, warranty',
  },
  {
    key: 'crystal',
    label: 'Crystal',
    weight: 0.10,
    weightLabel: '10%',
    desc: 'Material, clarity, AR coating, distortion',
  },
  {
    key: 'braceletClasp',
    label: 'Bracelet / Clasp',
    weight: 0.10,
    weightLabel: '10%',
    desc: 'Solid links/end-links, articulation, clasp/micro-adjust',
  },
  {
    key: 'innovation',
    label: 'Innovation',
    weight: 0.05,
    weightLabel: '5%',
    desc: 'Proprietary engineering (not brand prestige)',
  },
];

export const CLASS_META = {
  1: {
    classId: 1,
    laneId: 'alloy-mall-quartz',
    structuralClass: 'Alloy / Mall Quartz',
    min: 2,
    max: 24,
    defaultRubric: {
      movement: 15,
      caseFinishing: 10,
      dialHands: 20,
      assemblyQC: 18,
      crystal: 15,
      braceletClasp: 12,
      innovation: 5,
    },
  },
  2: {
    classId: 2,
    laneId: 'ss-chinese-quartz',
    structuralClass: 'SS – Chinese Quartz',
    min: 10,
    max: 35,
    defaultRubric: {
      movement: 18,
      caseFinishing: 24,
      dialHands: 22,
      assemblyQC: 20,
      crystal: 30,
      braceletClasp: 16,
      innovation: 8,
    },
  },
  3: {
    classId: 3,
    laneId: 'ss-japanese-quartz',
    structuralClass: 'SS – Japanese Quartz',
    min: 18,
    max: 55,
    defaultRubric: {
      movement: 42,
      caseFinishing: 42,
      dialHands: 40,
      assemblyQC: 44,
      crystal: 45,
      braceletClasp: 34,
      innovation: 35,
    },
  },
  4: {
    classId: 4,
    laneId: 'ss-chinese-mechanical',
    structuralClass: 'SS – Chinese Mechanical',
    min: 16,
    max: 58,
    defaultRubric: {
      movement: 40,
      caseFinishing: 45,
      dialHands: 44,
      assemblyQC: 36,
      crystal: 55,
      braceletClasp: 42,
      innovation: 28,
    },
  },
  5: {
    classId: 5,
    laneId: 'ss-japanese-mechanical',
    structuralClass: 'SS – Japanese Mechanical',
    min: 30,
    max: 78,
    defaultRubric: {
      movement: 50,
      caseFinishing: 52,
      dialHands: 50,
      assemblyQC: 44,
      crystal: 58,
      braceletClasp: 46,
      innovation: 38,
    },
  },
  6: {
    classId: 6,
    laneId: 'ss-swiss-mechanical',
    structuralClass: 'SS – Swiss',
    min: 48,
    max: 92,
    defaultRubric: {
      movement: 72,
      caseFinishing: 74,
      dialHands: 72,
      assemblyQC: 72,
      crystal: 78,
      braceletClasp: 70,
      innovation: 55,
    },
  },
  7: {
    classId: 7,
    laneId: 'haute-horology',
    structuralClass: 'Haute Horology',
    min: 90,
    max: 100,
    defaultRubric: {
      movement: 98,
      caseFinishing: 97,
      dialHands: 98,
      assemblyQC: 98,
      crystal: 92,
      braceletClasp: 90,
      innovation: 96,
    },
  },
};

export const LANE_TO_CLASS_ID = Object.values(CLASS_META).reduce((acc, m) => {
  acc[m.laneId] = m.classId;
  return acc;
}, {});

export function clampNum(v, min, max) {
  const num = Number(v);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

export function laneIdToClassId(laneId) {
  return LANE_TO_CLASS_ID[laneId] || 5;
}

export function classIdToLaneId(classId) {
  const cid = Math.round(clampNum(classId, 1, 7));
  return CLASS_META[cid]?.laneId || 'ss-japanese-mechanical';
}

export function getStructuralClassName(classId) {
  const cid = Math.round(clampNum(classId, 1, 7));
  return CLASS_META[cid]?.structuralClass || 'SS – Japanese Mechanical';
}

export function normalizeRubric(rubricScores) {
  if (!rubricScores || typeof rubricScores !== 'object') return null;
  const out = {};
  let hasAny = false;
  for (const c of RUBRIC_COMPONENTS) {
    if (rubricScores[c.key] !== undefined && rubricScores[c.key] !== null && rubricScores[c.key] !== '') {
      hasAny = true;
    }
    out[c.key] = Math.round(clampNum(rubricScores[c.key] ?? 50, 0, 100));
  }
  return hasAny ? out : null;
}

export function computeRubricExecutionScore(rubricScores) {
  const r = normalizeRubric(rubricScores);
  if (!r) return 50;
  return Math.round(
    0.25 * r.movement +
      0.20 * r.caseFinishing +
      0.15 * r.dialHands +
      0.15 * r.assemblyQC +
      0.10 * r.crystal +
      0.10 * r.braceletClasp +
      0.05 * r.innovation
  );
}

export function computeTypicalPrice(priceLow, priceHigh) {
  const low = Math.max(1, Number(priceLow) || 1);
  const high = Math.max(low, Number(priceHigh) || low);
  return Math.max(1, Math.round(Math.sqrt(low * high)));
}

export function formatPriceCompact(price) {
  const p = Math.max(1, Math.round(Number(price) || 1));
  if (p >= 1000000) return `$${(p / 1000000).toFixed(p % 1000000 === 0 ? 0 : 1)}M`;
  if (p >= 100000) return `$${Math.round(p / 1000)}k`;
  return `$${p.toLocaleString('en-US')}`;
}

export function formatPriceApprox(price) {
  return `~${formatPriceCompact(price)}`;
}

export function computeOlsRegression(watches) {
  const pts = (watches || []).filter((w) => {
    const cid = Number(w.classId || laneIdToClassId(w.laneId));
    const isOut = Boolean(w.outlier ?? w.isOutlier);
    const tp = Number(w.typicalPrice || computeTypicalPrice(w.priceLow, w.priceHigh));
    const exec = Number(w.executionScore ?? w.score);
    return cid <= 6 && !isOut && tp > 0 && Number.isFinite(exec);
  });

  if (pts.length < 3) {
    return {
      slope: CALIBRATED_SLOPE,
      intercept: CALIBRATED_INTERCEPT,
      sampleSize: pts.length,
      mode: 'calibrated',
    };
  }

  let sumX = 0;
  let sumY = 0;
  for (const w of pts) {
    const tp = Number(w.typicalPrice || computeTypicalPrice(w.priceLow, w.priceHigh));
    const exec = Number(w.executionScore ?? w.score);
    sumX += Math.log10(Math.max(tp, 1));
    sumY += exec;
  }
  const n = pts.length;
  const meanX = sumX / n;
  const meanY = sumY / n;

  let num = 0;
  let den = 0;
  for (const w of pts) {
    const tp = Number(w.typicalPrice || computeTypicalPrice(w.priceLow, w.priceHigh));
    const exec = Number(w.executionScore ?? w.score);
    const dx = Math.log10(Math.max(tp, 1)) - meanX;
    num += dx * (exec - meanY);
    den += dx * dx;
  }

  if (den <= 1e-9) {
    return {
      slope: CALIBRATED_SLOPE,
      intercept: CALIBRATED_INTERCEPT,
      sampleSize: n,
      mode: 'calibrated',
    };
  }

  const slope = +(num / den).toFixed(2);
  const intercept = +(meanY - slope * meanX).toFixed(2);
  return { slope, intercept, sampleSize: n, mode: 'ols' };
}

export function getCurveParams(watches, mode = 'calibrated') {
  if (mode === 'ols') {
    return computeOlsRegression(watches);
  }
  return {
    slope: CALIBRATED_SLOPE,
    intercept: CALIBRATED_INTERCEPT,
    sampleSize: (watches || []).filter(
      (w) => Number(w.classId || laneIdToClassId(w.laneId)) <= 6 && !Boolean(w.outlier ?? w.isOutlier)
    ).length,
    mode: 'calibrated',
  };
}

export function getValueTier(valueRating) {
  const r = Number(valueRating);
  if (r >= 6.8) return 'High Value';
  if (r >= 4.2) return 'Fair / Market Curve';
  return 'Prestige / Markup';
}

export function evaluateWatchValue(watch, curveParams) {
  const slope = curveParams?.slope ?? CALIBRATED_SLOPE;
  const intercept = curveParams?.intercept ?? CALIBRATED_INTERCEPT;
  const priceLow = Math.max(1, Number(watch.priceLow ?? watch.typicalPrice) || 1);
  const priceHigh = Math.max(priceLow, Number(watch.priceHigh ?? watch.typicalPrice ?? priceLow));
  const typicalPrice =
    Number(watch.typicalPrice) > 0 && watch.priceLow == null
      ? Math.round(Number(watch.typicalPrice))
      : computeTypicalPrice(priceLow, priceHigh);
  const executionScore = clampNum(
    watch.executionScore ?? watch.score ?? (watch.classScore ? watch.classScore * 10 : 50),
    0,
    100
  );
  const expectedExecution = +clampNum(
    slope * Math.log10(Math.max(typicalPrice, 1)) + intercept,
    0,
    100
  ).toFixed(1);
  const valueDelta = +(executionScore - expectedExecution).toFixed(1);
  const valueRating = +clampNum(5.0 + valueDelta / 3.0, 1.0, 10.0).toFixed(1);
  const valueTier = getValueTier(valueRating);
  return {
    typicalPrice,
    executionScore: Math.round(executionScore),
    expectedExecution,
    valueDelta,
    valueRating,
    valueTier,
  };
}

export function enrichWatchesWithEngine(watches, curveMode = 'calibrated') {
  const list = Array.isArray(watches) ? watches : [];
  const curveParams = getCurveParams(list, curveMode);

  const evaluated = list.map((w) => {
    const classId = Math.round(clampNum(w.classId || laneIdToClassId(w.laneId), 1, 7));
    const laneId = w.laneId || classIdToLaneId(classId);
    const structuralClass = w.structuralClass || getStructuralClassName(classId);
    const outlier = Boolean(w.outlier ?? w.isOutlier);
    const metrics = evaluateWatchValue({ ...w, classId, outlier }, curveParams);
    const brandLine = w.brandLine || w.name || 'Unnamed Watch';
    const brandOrigin = w.brandOrigin || w.origin || '';
    const comments = w.comments || w.note || '';
    return {
      ...w,
      entryType: w.entryType === 'specific_watch' ? 'specific_watch' : 'brand_line',
      classId,
      laneId,
      structuralClass,
      outlier,
      isOutlier: outlier,
      brandLine,
      name: brandLine,
      brandOrigin,
      origin: brandOrigin,
      comments,
      note: comments,
      executionScore: metrics.executionScore,
      score: metrics.executionScore,
      classScore: Math.max(1.0, Math.min(10.0, Math.round((metrics.executionScore / 10) * 10) / 10)),
      typicalPrice: metrics.typicalPrice,
      expectedExecution: metrics.expectedExecution,
      valueDelta: metrics.valueDelta,
      valueRating: metrics.valueRating,
      valueTier: metrics.valueTier,
    };
  });

  // Compute classRank (by executionScore desc within each classId)
  const byClass = new Map();
  for (const w of evaluated) {
    if (!byClass.has(w.classId)) byClass.set(w.classId, []);
    byClass.get(w.classId).push(w);
  }
  const classRankMap = new Map();
  for (const [, arr] of byClass) {
    arr.sort((a, b) => b.executionScore - a.executionScore || b.valueDelta - a.valueDelta);
    arr.forEach((w, idx) => classRankMap.set(w.id, idx + 1));
  }

  // Compute valueRank (overall by valueDelta desc)
  const byValue = [...evaluated].sort(
    (a, b) => b.valueDelta - a.valueDelta || b.executionScore - a.executionScore
  );
  const valueRankMap = new Map();
  byValue.forEach((w, idx) => valueRankMap.set(w.id, idx + 1));

  const watchesWithRanks = evaluated.map((w) => ({
    ...w,
    classRank: classRankMap.get(w.id) || 1,
    valueRank: valueRankMap.get(w.id) || 1,
  }));

  return { curveParams, watches: watchesWithRanks };
}

export function suggestClassId({
  caseBuild = '',
  movementType = '',
  movementOrigin = '',
  executionScore = 50,
} = {}) {
  const c = String(caseBuild || '').toLowerCase();
  const mType = String(movementType || '').toLowerCase();
  const mOrig = String(movementOrigin || '').toLowerCase();
  const isPrecious =
    c.includes('gold') || c.includes('platinum') || c.includes('tantalum') || c.includes('18k') || c.includes('950');
  const isAlloy =
    c.includes('alloy') || c.includes('brass') || c.includes('zinc') || c.includes('base metal');
  const isQuartz = mType.includes('quartz') || mType.includes('solar') || mType.includes('eco-drive') || mType.includes('digital');

  if (executionScore >= 94 && !isQuartz) {
    return { classId: 7, suggestedOutlier: false };
  }
  if (isAlloy && isQuartz) {
    return { classId: 1, suggestedOutlier: false };
  }
  if (mOrig.includes('swiss') || mOrig.includes('german')) {
    return { classId: 6, suggestedOutlier: isPrecious };
  }
  if (mOrig.includes('japan')) {
    if (isQuartz) {
      return { classId: 3, suggestedOutlier: executionScore > 55 || isPrecious };
    }
    return { classId: 5, suggestedOutlier: executionScore > 78 || isPrecious };
  }
  if (mOrig.includes('china')) {
    if (isQuartz) {
      return { classId: 2, suggestedOutlier: executionScore > 35 };
    }
    return { classId: 4, suggestedOutlier: executionScore > 58 || isPrecious };
  }
  if (isQuartz) return { classId: executionScore <= 24 ? 1 : 3, suggestedOutlier: false };
  return { classId: executionScore >= 60 ? 6 : 5, suggestedOutlier: isPrecious };
}

export function getClassAverageRubric(classId, watches = []) {
  const cid = Math.round(clampNum(classId, 1, 7));
  const meta = CLASS_META[cid];
  const baseRubric = { ...(meta?.defaultRubric || CLASS_META[5].defaultRubric) };
  const peers = (watches || []).filter(
    (w) => Number(w.classId || laneIdToClassId(w.laneId)) === cid && !Boolean(w.outlier ?? w.isOutlier)
  );
  if (!peers.length) return baseRubric;

  const avgExec = peers.reduce((s, w) => s + Number(w.executionScore ?? w.score ?? 50), 0) / peers.length;
  const baseScore = computeRubricExecutionScore(baseRubric) || 50;
  const scale = avgExec / baseScore;

  const out = {};
  for (const c of RUBRIC_COMPONENTS) {
    out[c.key] = Math.round(clampNum(baseRubric[c.key] * scale, 0, 100));
  }
  return out;
}

export function findNearestClassPeers(targetWatch, enrichedWatches, limit = 3) {
  const cid = Number(targetWatch.classId || laneIdToClassId(targetWatch.laneId));
  const targetExec = Number(targetWatch.executionScore ?? targetWatch.score ?? 50);
  const targetLogP = Math.log10(Math.max(Number(targetWatch.typicalPrice) || 10, 10));

  const candidates = (enrichedWatches || []).filter(
    (w) => w.classId === cid && w.id !== targetWatch.id
  );
  const pool = candidates.length ? candidates : (enrichedWatches || []).filter((w) => w.id !== targetWatch.id);

  return pool
    .map((w) => {
      const dExec = (w.executionScore - targetExec) / 10;
      const dPrice = Math.log10(Math.max(w.typicalPrice, 10)) - targetLogP;
      return { watch: w, dist: Math.hypot(dExec, dPrice * 1.5) };
    })
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit)
    .map((item) => item.watch);
}

/**
 * Generates the exact prompt copied to clipboard by the AI Research Helper.
 * @param {string} targetName - e.g., "Certina" or "Seiko Alpinist SPB121"
 * @param {"brand_line" | "specific_watch"} mode
 * @param {boolean} splitLines - Whether to split multi-tier/precious-metal lines
 */
export function buildExternalAIPrompt(targetName, mode = 'brand_line', splitLines = true) {
  const splitInstruction =
    mode === 'specific_watch'
      ? `Return a JSON array containing EXACTLY ONE object for this specific watch reference.`
      : splitLines
      ? `If this brand spans multiple movement origins (e.g., Japanese quartz vs. Japanese mechanical vs. Swiss mechanical) OR has both Stainless Steel and Precious Metal (gold/platinum) lines, SPLIT them into separate objects in the JSON array.`
      : `Return a JSON array with a single object representing the primary line.`;

  return `You are a horological data analyst. Research "${targetName}" using official brand specifications, current street/retail pricing (USD), and enthusiast consensus (Reddit r/Watches, r/ChineseWatches, Watchuseek).

${splitInstruction}

### STRUCTURAL CLASSES (Movement-Origin Driven, Bottom-Up)
1 = "Alloy / Mall Quartz" (Expected Execution: 2–24) — Base metal/alloy case + quartz.
2 = "SS – Chinese Quartz" (Expected Execution: 10–35) — Stainless steel case + Chinese quartz.
3 = "SS – Japanese Quartz" (Expected Execution: 18–55; Outliers higher) — Steel/Ti + Japanese quartz/solar/HAQ.
4 = "SS – Chinese Mechanical" (Expected Execution: 16–58; Outliers higher) — Steel/Ti + Chinese mechanical (ST19, ST2130, PT5000, Peacock, Hangzhou).
5 = "SS – Japanese Mechanical" (Expected Execution: 30–78; Outliers higher) — Steel/Ti + Japanese mechanical (Seiko NH/4R/6R/8L/9S, Miyota 8xxx/9xxx, Orient).
6 = "SS – Swiss" (Expected Execution: 48–92) — Steel/Ti + Swiss Mechanical OR Swiss Quartz (specify "Quartz (Swiss)" in movementType). Also holds German mechanicals (Nomos/Sinn) as nearest class. Any solid gold/platinum line MUST have "outlier": true.
7 = "Haute Horology" (Expected Execution: 90–100) — Hand-finished manufacture/independent horology.

### EXECUTION RUBRIC (Score each 0–100)
- movement (25%): accuracy, architecture, finishing, power reserve, serviceability
- caseFinishing (20%): material authenticity, machining, brushing/polishing, bezel/crown, WR
- dialHands (15%): printing, applied indices, alignment, lume, hand finishing
- assemblyQC (15%): alignment, regulation, consistency, warranty
- crystal (10%): material, clarity, AR coating, distortion
- braceletClasp (10%): solid links/end-links, articulation, clasp/micro-adjust
- innovation (5%): proprietary engineering (not brand prestige)

### STRICT OUTPUT RULES
1. Output ONLY a valid raw JSON array. No introductory text, no explanations, no trailing commas.
2. Every number must be a pure JSON number (no "$" signs, no commas, no "+" signs).
3. For a specific watch, set priceLow and priceHigh to the same typical street price (or tight street range).
4. Set "outlier": true ONLY if the watch is a precious-metal material outlier OR breaks its class execution ceiling (e.g., Grand Seiko 9F, Atelier Wen).
5. Use ONLY these exact values for "group": "Major" | "Major Independent" | "Chinese" | "Microbrand".
6. Use ONLY these exact values for "movementOrigin": "China" | "Japan" | "Swiss" | "German" | "Varies".

### REQUIRED JSON SCHEMA
[
  {
    "entryType": "${mode}",
    "classId": 5,
    "outlier": false,
    "brandLine": "Brand Name (Line or Specific Model)",
    "brandOrigin": "Country",
    "group": "Major",
    "caseBuild": "316L Stainless Steel",
    "movementType": "Automatic",
    "movementOrigin": "Japan",
    "movementsUsed": "Exact calibre(s), e.g., Seiko 6R35",
    "crystal": "Sapphire",
    "priceLow": 650,
    "priceHigh": 750,
    "comments": "Concise 1-2 sentence summary of build quality, strengths, and common Reddit/forum critiques.",
    "rubricScores": {
      "movement": 62,
      "caseFinishing": 65,
      "dialHands": 68,
      "assemblyQC": 55,
      "crystal": 65,
      "braceletClasp": 50,
      "innovation": 50
    }
  }
]`;
}

export function buildDerivedTags(group, movementType, outlier, entryType) {
  const tags = new Set();
  const g = String(group || '').toLowerCase();
  if (g.includes('independent')) tags.add('independent');
  else if (g.includes('microbrand')) tags.add('microbrand');
  else if (g.includes('chinese')) tags.add('chinese');
  else if (g.includes('major')) tags.add('major');

  const m = String(movementType || '').toLowerCase();
  if (m.includes('haq') || m.includes('high-accuracy')) tags.add('haq');
  if (m.includes('solar') || m.includes('eco-drive')) tags.add('solar');
  if (m.includes('quartz')) tags.add('quartz');
  if (m.includes('automatic') || m.includes('micro-rotor')) tags.add('automatic');
  if (m.includes('manual') || m.includes('handmade')) tags.add('manual');
  if (m.includes('tourbillon')) tags.add('tourbillon');
  if (m.includes('spring drive')) tags.add('spring-drive');
  if (outlier) tags.add('outlier');
  if (entryType === 'specific_watch') tags.add('specific');
  return Array.from(tags);
}

/**
 * Bulletproof JSON parser for External AI output.
 * Strips markdown code fences and stray text before '[' or after ']'.
 */
export function parseExternalAIJson(rawText) {
  const cleaned = String(rawText || '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON array [...] found in pasted text.');
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  } catch (err) {
    throw new Error(`Invalid JSON syntax: ${err.message}`);
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Parsed JSON is empty or not an array.');
  }

  return parsed.map((item, idx) => {
    const r = item?.rubricScores || {};
    const rubric = {
      movement: Math.round(clampNum(r.movement, 0, 100)),
      caseFinishing: Math.round(clampNum(r.caseFinishing, 0, 100)),
      dialHands: Math.round(clampNum(r.dialHands, 0, 100)),
      assemblyQC: Math.round(clampNum(r.assemblyQC, 0, 100)),
      crystal: Math.round(clampNum(r.crystal, 0, 100)),
      braceletClasp: Math.round(clampNum(r.braceletClasp, 0, 100)),
      innovation: Math.round(clampNum(r.innovation, 0, 100)),
    };

    const hasRubric = Boolean(item?.rubricScores && typeof item.rubricScores === 'object');
    const executionScore = hasRubric
      ? computeRubricExecutionScore(rubric)
      : Math.round(clampNum(item?.executionScore ?? 50, 0, 100));

    const classId = Math.round(clampNum(item?.classId, 1, 7));
    const laneId = classIdToLaneId(classId);
    const structuralClass = getStructuralClassName(classId);
    const outlier = Boolean(item?.outlier);
    const entryType = item?.entryType === 'specific_watch' ? 'specific_watch' : 'brand_line';
    const priceLow = Math.max(1, Math.round(Number(item?.priceLow) || 1));
    const priceHigh = Math.max(priceLow, Math.round(Number(item?.priceHigh) || priceLow));
    const typicalPrice = computeTypicalPrice(priceLow, priceHigh);
    const priceDisplay =
      priceLow === priceHigh
        ? `~$${priceLow.toLocaleString('en-US')}`
        : `$${priceLow.toLocaleString('en-US')}–$${priceHigh.toLocaleString('en-US')}`;
    const brandLine = String(item?.brandLine || 'Unnamed Watch').trim();
    const brandOrigin = String(item?.brandOrigin || 'Unknown').trim();
    const group = String(item?.group || 'Major').trim();
    const caseBuild = String(item?.caseBuild || '316L Stainless Steel').trim();
    const movementType = String(item?.movementType || 'Automatic').trim();
    const movementOrigin = String(item?.movementOrigin || 'Varies').trim();
    const movementsUsed = String(item?.movementsUsed || 'Unspecified').trim();
    const crystal = String(item?.crystal || 'Mineral').trim();
    const comments = String(item?.comments || '').trim();

    return {
      id: `ai-${Date.now()}-${idx}`,
      entryType,
      classId,
      laneId,
      structuralClass,
      outlier,
      isOutlier: outlier,
      brandLine,
      name: brandLine,
      brandOrigin,
      origin: brandOrigin,
      group,
      caseBuild,
      movementType,
      movementOrigin,
      movementsUsed,
      crystal,
      priceLow,
      priceHigh,
      typicalPrice,
      priceDisplay,
      comments,
      note: comments,
      tags: buildDerivedTags(group, movementType, outlier, entryType),
      rubricScores: rubric,
      executionScore,
      score: executionScore,
      classScore: Math.max(1.0, Math.min(10.0, Math.round((executionScore / 10) * 10) / 10)),
    };
  });
}

// RFC-4180 CSV parser & serializer compatible with grand_watch_brand_database-v3.csv
export function parseRfc4180Csv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // ignore
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.length > 0)) rows.push(row);
  }
  return rows;
}

export async function parseCsvFileToWatches(file) {
  const text = await file.text();
  const rows = parseRfc4180Csv(text);
  if (rows.length < 2) throw new Error('CSV appears empty or missing data rows.');
  const header = rows[0].map((h) => h.trim());
  const col = (...names) => {
    for (const n of names) {
      const i = header.findIndex((h) => h.toLowerCase() === n.toLowerCase());
      if (i !== -1) return i;
    }
    return -1;
  };

  const iClass = col('Class ID', 'classId');
  const iName = col('Brand / Line', 'brandLine', 'Name');
  const iScore = col('Execution Score', 'executionScore', 'Score');
  if (iClass === -1 || iName === -1 || iScore === -1) {
    throw new Error('CSV must include Class ID, Brand / Line, and Execution Score columns.');
  }

  const iEntryType = col('Entry Type', 'entryType');
  const iOutlier = col('Outlier', 'outlier');
  const iOrigin = col('Brand Origin', 'brandOrigin', 'Origin');
  const iGroup = col('Group', 'group');
  const iTier = col('Qualitative Tier', 'qualitativeTier');
  const iPriceLow = col('Price Low (USD)', 'priceLow', 'Price Low');
  const iPriceHigh = col('Price High (USD)', 'priceHigh', 'Price High');
  const iPriceDisp = col('Price Display', 'priceDisplay');
  const iCase = col('Case Build', 'caseBuild');
  const iMvmtType = col('Movement Type', 'movementType');
  const iMvmtOrig = col('Movement Origin', 'movementOrigin');
  const iMvmtUsed = col('Movements Used', 'movementsUsed');
  const iCrystal = col('Crystal', 'crystal');
  const iComments = col('Comments & Consensus', 'comments', 'Notes');

  const watches = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const brandLine = String(row[iName] || '').trim();
    if (!brandLine) continue;
    const classId = Math.round(clampNum(row[iClass], 1, 7));
    const laneId = classIdToLaneId(classId);
    const structuralClass = getStructuralClassName(classId);
    const executionScore = Math.round(clampNum(row[iScore], 0, 100));
    const outlierRaw = iOutlier !== -1 ? String(row[iOutlier] || '').trim().toLowerCase() : '';
    const outlier = outlierRaw === 'yes' || outlierRaw === 'true' || outlierRaw === '1';
    const entryType =
      iEntryType !== -1 && String(row[iEntryType] || '').trim() === 'specific_watch'
        ? 'specific_watch'
        : 'brand_line';
    const priceLow = Math.max(1, Math.round(Number(iPriceLow !== -1 ? row[iPriceLow] : 100) || 100));
    const priceHigh = Math.max(
      priceLow,
      Math.round(Number(iPriceHigh !== -1 ? row[iPriceHigh] : priceLow) || priceLow)
    );
    const typicalPrice = computeTypicalPrice(priceLow, priceHigh);
    const priceDisplay =
      iPriceDisp !== -1 && String(row[iPriceDisp] || '').trim()
        ? String(row[iPriceDisp]).trim()
        : priceLow === priceHigh
        ? `~$${priceLow.toLocaleString('en-US')}`
        : `$${priceLow.toLocaleString('en-US')}–$${priceHigh.toLocaleString('en-US')}`;
    const brandOrigin = iOrigin !== -1 ? String(row[iOrigin] || '').trim() : '';
    const group = iGroup !== -1 ? String(row[iGroup] || 'Major').trim() : 'Major';
    const qualitativeTier = iTier !== -1 ? String(row[iTier] || '').trim() : '';
    const caseBuild = iCase !== -1 ? String(row[iCase] || '').trim() : '';
    const movementType = iMvmtType !== -1 ? String(row[iMvmtType] || '').trim() : '';
    const movementOrigin = iMvmtOrig !== -1 ? String(row[iMvmtOrig] || '').trim() : '';
    const movementsUsed = iMvmtUsed !== -1 ? String(row[iMvmtUsed] || '').trim() : '';
    const crystal = iCrystal !== -1 ? String(row[iCrystal] || '').trim() : '';
    const comments = iComments !== -1 ? String(row[iComments] || '').trim() : '';

    watches.push({
      id: `csv-${classId}-${r}-${brandLine.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}`,
      entryType,
      classId,
      laneId,
      structuralClass,
      outlier,
      isOutlier: outlier,
      brandLine,
      name: brandLine,
      brandOrigin,
      origin: brandOrigin,
      group,
      executionScore,
      score: executionScore,
      classScore: Math.max(1.0, Math.min(10.0, Math.round((executionScore / 10) * 10) / 10)),
      qualitativeTier,
      priceLow,
      priceHigh,
      typicalPrice,
      priceDisplay,
      caseBuild,
      movementType,
      movementOrigin,
      movementsUsed,
      crystal,
      comments,
      note: comments,
      tags: buildDerivedTags(group, movementType, outlier, entryType),
      rubricScores: null,
    });
  }
  return watches;
}

function csvEscape(val) {
  const s = val == null ? '' : String(val);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportWatchesToCsv(enrichedWatches, filename = 'grand_watch_brand_database-v3.csv') {
  const headers = [
    'Class ID',
    'Structural Class',
    'Class Rank',
    'Outlier',
    'Entry Type',
    'Brand / Line',
    'Brand Origin',
    'Group',
    'Execution Score',
    'Qualitative Tier',
    'Price Low (USD)',
    'Price High (USD)',
    'Typical Price (USD)',
    'Price Display',
    'Expected Execution',
    'Value Delta',
    'Value Rating (1-10)',
    'Value Rank',
    'Case Build',
    'Movement Type',
    'Movement Origin',
    'Movements Used',
    'Crystal',
    'Comments & Consensus',
  ];

  const sorted = [...(enrichedWatches || [])].sort(
    (a, b) => a.classId - b.classId || (a.classRank || 999) - (b.classRank || 999)
  );

  const lines = [headers.map(csvEscape).join(',')];
  for (const w of sorted) {
    lines.push(
      [
        w.classId,
        w.structuralClass || getStructuralClassName(w.classId),
        w.classRank ?? '',
        w.outlier ? 'Yes' : 'No',
        w.entryType || 'brand_line',
        w.brandLine || w.name || '',
        w.brandOrigin || w.origin || '',
        w.group || '',
        w.executionScore ?? w.score ?? '',
        w.qualitativeTier || '',
        w.priceLow ?? '',
        w.priceHigh ?? '',
        w.typicalPrice ?? '',
        w.priceDisplay || '',
        w.expectedExecution ?? '',
        w.valueDelta ?? '',
        w.valueRating ?? '',
        w.valueRank ?? '',
        w.caseBuild || '',
        w.movementType || '',
        w.movementOrigin || '',
        w.movementsUsed || '',
        w.crystal || '',
        w.comments || w.note || '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Public visitor local specific_watch storage (never mutates master CMS data)
export function loadUserSpecificWatches() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(USER_WATCHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserSpecificWatches(list) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(USER_WATCHES_STORAGE_KEY, JSON.stringify(list || []));
  } catch {
    // ignore storage restriction
  }
}
