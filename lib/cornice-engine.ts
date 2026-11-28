import { findFabricGradeMultiplier } from "@/lib/us-storefront-catalog";

export type CorniceStyleKey =
  | "Linear"
  | "Arch"
  | "Casual"
  | "Deco"
  | "Wide Scallop"
  | "Scallop"
  | "Partial Arch";

export type CorniceMountType = "wall" | "ceiling" | "inside";
export type CorniceTopType = "solid_dust_board" | "open_top";
export type CorniceTrimType = "none" | "welt_piping" | "contrast_banding" | "nailhead";

export type CorniceShapeFieldSpec = {
  key: string;
  zh: string;
  en: string;
  defaultVal: number;
};

export type CorniceStyleMeta = {
  key: CorniceStyleKey;
  id: string;
  zh: string;
  en: string;
  factor: number;
  fields: CorniceShapeFieldSpec[];
};

export const CORNICE_STYLES: CorniceStyleMeta[] = [
  {
    key: "Linear",
    id: "linear",
    zh: "直线长方形",
    en: "Linear Straight",
    factor: 1.0,
    fields: [],
  },
  {
    key: "Arch",
    id: "arch",
    zh: "经典拱形",
    en: "Classic Arch",
    factor: 1.2,
    fields: [
      { key: "rise", zh: "中心拱高 A", en: "Center Arch Rise A", defaultVal: 3 },
      { key: "start", zh: "拱起点距边 X", en: "Arch Start Offset X", defaultVal: 6 },
    ],
  },
  {
    key: "Casual",
    id: "casual",
    zh: "休闲凹口",
    en: "Casual Recessed",
    factor: 1.2,
    fields: [
      { key: "left", zh: "左腿宽 L", en: "Left Leg Width L", defaultVal: 9 },
      { key: "right", zh: "右腿宽 R", en: "Right Leg Width R", defaultVal: 9 },
      { key: "cut", zh: "中间凹起高 A", en: "Center Cutout Rise A", defaultVal: 3.5 },
    ],
  },
  {
    key: "Deco",
    id: "deco",
    zh: "阶梯装饰",
    en: "Stepped Deco",
    factor: 1.2,
    fields: [
      { key: "outer", zh: "外侧腿宽 L", en: "Outer Leg Width L", defaultVal: 7 },
      { key: "inner", zh: "内台阶宽 M", en: "Inner Step Width M", defaultVal: 6 },
      { key: "step1", zh: "一阶升起 A", en: "First Step Rise A", defaultVal: 2 },
      { key: "step2", zh: "二阶升起 B", en: "Second Step Rise B", defaultVal: 4 },
    ],
  },
  {
    key: "Wide Scallop",
    id: "wide-scallop",
    zh: "宽波浪",
    en: "Wide Scallop",
    factor: 1.2,
    fields: [
      { key: "peak1", zh: "左波谷位 X1", en: "Left Valley X1", defaultVal: 20 },
      { key: "peak2", zh: "右波谷位 X2", en: "Right Valley X2", defaultVal: 40 },
      { key: "dip", zh: "波谷抬升 A", en: "Valley Rise A", defaultVal: 3 },
    ],
  },
  {
    key: "Scallop",
    id: "scallop",
    zh: "经典波浪",
    en: "Classic Scallop",
    factor: 1.2,
    fields: [
      { key: "peak1", zh: "左波谷位 X1", en: "Left Valley X1", defaultVal: 18 },
      { key: "peak2", zh: "右波谷位 X2", en: "Right Valley X2", defaultVal: 42 },
      { key: "dip", zh: "波谷抬升 A", en: "Valley Rise A", defaultVal: 3.5 },
    ],
  },
  {
    key: "Partial Arch",
    id: "partial-arch",
    zh: "局部拱形",
    en: "Partial Arch",
    factor: 1.2,
    fields: [
      { key: "start", zh: "拱起左点 X1", en: "Arch Left Start X1", defaultVal: 14 },
      { key: "end", zh: "拱止右点 X2", en: "Arch Right End X2", defaultVal: 46 },
      { key: "rise", zh: "拱高 A", en: "Arch Rise A", defaultVal: 3.5 },
    ],
  },
];

export const CORNICE_DEPTH_PRESETS = [
  { value: 3.5, zh: '3.5" · 单层卷帘/罗马帘', en: '3.5" · Single Shade' },
  { value: 5.5, zh: '5.5" · 单层布艺轨道', en: '5.5" · Single Drapery' },
  { value: 6.5, zh: '6.5" · 布帘+罗马帘', en: '6.5" · Shade + Drape' },
  { value: 8.0, zh: '8.0" · 双层/电动轨道', en: '8.0" · Dual / Motorized' },
  { value: 9.5, zh: '9.5" · 加深双电动轨', en: '9.5" · Deep Dual Motor' },
];

export const CORNICE_TRIM_OPTIONS: Array<{
  id: CorniceTrimType;
  zh: string;
  en: string;
  addPrice: number;
}> = [
  { id: "none", zh: "简约包布无滚边 (标配)", en: "Clean Tailored Edge (Included)", addPrice: 0 },
  { id: "welt_piping", zh: "同色/撞色包绳滚边 (+$35)", en: "Self / Contrast Welt Piping (+$35)", addPrice: 35 },
  { id: "contrast_banding", zh: "高级撞色织带饰边 (+$45)", en: "Contrast Trim Banding (+$45)", addPrice: 45 },
  { id: "nailhead", zh: "复古黄铜/镍色铆钉 (+$65)", en: "Brass / Nickel Nailhead Trim (+$65)", addPrice: 65 },
];

export const CORNICE_MOUNT_OPTIONS: Array<{
  id: CorniceMountType;
  zh: string;
  en: string;
}> = [
  { id: "wall", zh: "墙面外装 (加厚 L 型角码)", en: "Wall Mount (Heavy-Duty L-Brackets)" },
  { id: "ceiling", zh: "天花顶装 (顶装隐藏角码)", en: "Ceiling Mount (Top Brackets)" },
  { id: "inside", zh: "窗框内嵌安装 (无两侧回弯)", en: "Inside Recess Mount (No Side Returns)" },
];

export type CorniceSpecInput = {
  style: CorniceStyleKey;
  width: number;
  height: number;
  depth: number;
  qty: number;
  fabricCode: string;
  fabricGrade: string;
  mountType: CorniceMountType;
  topType: CorniceTopType;
  trimType: CorniceTrimType;
  ledChannel: boolean;
  shapeValues: Record<string, number>;
  discountPercent?: number;
};

export type CorniceQuoteResult = {
  errors: string[];
  warnings: string[];
  basePrice: number;
  heightFactor: number;
  shapeFactor: number;
  depthFactor: number;
  gradeFactor: number;
  trimAddOn: number;
  ledAddOn: number;
  unitRetail: number;
  lineRetail: number;
  unitWholesale: number;
  lineWholesale: number;
  insideClearDepth: number;
  clearanceFitZh: string;
  clearanceFitEn: string;
  splicePieces: number;
  bracketCount: number;
  railroadedYards: number;
  upRollYards: number;
};

export function findCorniceStyle(key?: string): CorniceStyleMeta {
  return (
    CORNICE_STYLES.find((s) => s.key.toLowerCase() === String(key || "").toLowerCase() || s.id === String(key || "").toLowerCase()) ||
    CORNICE_STYLES[0]
  );
}

export function defaultShapeValuesForStyle(style: CorniceStyleKey, width = 60, height = 12): Record<string, number> {
  const meta = findCorniceStyle(style);
  const w = Math.max(24, width);
  const h = Math.max(6, height);
  if (style === "Arch") return { rise: Math.min(3.5, Math.round(h * 0.28 * 4) / 4), start: Math.min(8, Math.round(w * 0.1 * 4) / 4) };
  if (style === "Casual") return { left: Math.round(w * 0.16 * 4) / 4, right: Math.round(w * 0.16 * 4) / 4, cut: Math.min(3.5, Math.round(h * 0.28 * 4) / 4) };
  if (style === "Deco") return { outer: Math.round(w * 0.12 * 4) / 4, inner: Math.round(w * 0.1 * 4) / 4, step1: Math.min(2, Math.round(h * 0.18 * 4) / 4), step2: Math.min(4, Math.round(h * 0.34 * 4) / 4) };
  if (style === "Wide Scallop" || style === "Scallop") {
    return {
      peak1: Math.round(w * 0.32 * 4) / 4,
      peak2: Math.round(w * 0.68 * 4) / 4,
      dip: Math.min(3.5, Math.round(h * 0.28 * 4) / 4),
    };
  }
  if (style === "Partial Arch") {
    return {
      start: Math.round(w * 0.22 * 4) / 4,
      end: Math.round(w * 0.78 * 4) / 4,
      rise: Math.min(3.5, Math.round(h * 0.28 * 4) / 4),
    };
  }
  const out: Record<string, number> = {};
  for (const f of meta.fields) out[f.key] = f.defaultVal;
  return out;
}

export function evaluateCorniceSpec(input: CorniceSpecInput, isEn = false): CorniceQuoteResult {
  const meta = findCorniceStyle(input.style);
  const w = Number(input.width) || 0;
  const h = Number(input.height) || 0;
  const d = Number(input.depth) || 0;
  const q = Math.max(1, Math.floor(Number(input.qty) || 1));
  const p = input.shapeValues || {};

  const errors: string[] = [];
  const warnings: string[] = [];

  if (w < 16 || w > 260) {
    errors.push(isEn ? 'Width W must be between 16" and 260".' : '宽度 W 需在 16" – 260" 之间。');
  }
  if (h < 4 || h > 20) {
    errors.push(isEn ? 'Max Height H must be between 4" and 20".' : '最高高度 H 需在 4" – 20" 之间。');
  }
  if (d < 2 || d > 14) {
    errors.push(isEn ? 'Return Depth D must be between 2" and 14".' : '深度 D 需在 2" – 14" 之间。');
  }

  for (const f of meta.fields) {
    const val = Number(p[f.key]);
    if (!Number.isFinite(val) || val <= 0) {
      errors.push(isEn ? `${f.en} must be > 0.` : `${f.zh} 必须大于 0。`);
    }
  }

  if (["Arch", "Partial Arch"].includes(input.style) && (p.rise || 0) >= h) {
    errors.push(isEn ? "Arch rise A must be less than total height H." : "中心拱高 A 必须小于总高度 H。");
  }
  if (input.style === "Arch" && (p.start || 0) * 2 >= w) {
    errors.push(isEn ? "Arch start offset X is too large for width W." : "拱起点距边 X 超过宽度一半。");
  }
  if (input.style === "Casual" && ((p.left || 0) + (p.right || 0) >= w || (p.cut || 0) >= h)) {
    errors.push(isEn ? "Casual leg widths or cutout height exceed overall box dimensions." : "休闲凹口左右腿宽或凹高超过窗帘盒总尺寸。");
  }
  if (
    input.style === "Deco" &&
    (2 * ((p.outer || 0) + (p.inner || 0)) >= w || (p.step2 || 0) >= h || (p.step1 || 0) >= (p.step2 || 0))
  ) {
    errors.push(isEn ? "Deco step dimensions are invalid (ensure Step 1 < Step 2 < H and 2*(L+M) < W)." : "阶梯尺寸不合理（需满足 一阶 < 二阶 < H 且 2×(L+M) < W）。");
  }
  if (
    ["Wide Scallop", "Scallop"].includes(input.style) &&
    !((p.peak1 || 0) > 0 && (p.peak2 || 0) > (p.peak1 || 0) && (p.peak2 || 0) < w && (p.dip || 0) < h)
  ) {
    errors.push(isEn ? "Wave valleys must satisfy 0 < X1 < X2 < W and A < H." : "波浪谷位需满足 0 < X1 < X2 < W 且波谷抬升 A < H。");
  }
  if (
    input.style === "Partial Arch" &&
    !((p.start || 0) > 0 && (p.end || 0) > (p.start || 0) && (p.end || 0) < w)
  ) {
    errors.push(isEn ? "Partial arch must satisfy 0 < X1 < X2 < W." : "局部拱形需满足 0 < X1 < X2 < W。");
  }

  // Production & Freight Intelligence
  const splicePieces = w > 168 ? 3 : w > 96 ? 2 : 1;
  if (splicePieces === 2) {
    warnings.push(
      isEn
        ? `Oversize width (${w}" > 96"): Auto-flagged as 2-Piece Center Splice with concealed steel joining plates & lower freight cost.`
        : `超长宽度预警（${w}" > 96"）：已自动标注【中间 2 段拼接 + 隐藏铁片连接】，避免 DHL/海运超长附加费且方便进电梯搬运。`,
    );
  } else if (splicePieces === 3) {
    warnings.push(
      isEn
        ? `Extra-wide span (${w}" > 168"): Auto-flagged as 3-Piece Spliced Cornice with double steel joiners.`
        : `超宽跨度预警（${w}" > 168"）：已自动标注【3 段拼接 + 双重加固铁片】，投产前需核对承重墙龙骨点位。`,
    );
  }

  const insideClearDepth = Math.max(0, Math.round((d - 1.25) * 100) / 100);
  let clearanceFitZh = "仅适合薄款单层卷帘/蜂巢帘";
  let clearanceFitEn = "Fits slim single roller / cellular shade only";
  if (insideClearDepth >= 6.5) {
    clearanceFitZh = "可容纳双层布艺+纱帘 / 双电动轨道";
    clearanceFitEn = "Fits dual drapery + sheer or dual motorized tracks";
  } else if (insideClearDepth >= 4.25) {
    clearanceFitZh = "可容纳单层布艺轨道 或 卷帘+轻纱";
    clearanceFitEn = "Fits single drapery track or roller + sheer";
  } else if (insideClearDepth >= 2.5) {
    clearanceFitZh = "适合单层卷帘 / 罗马帘 / 斑马帘";
    clearanceFitEn = "Fits single roller, Roman, or zebra shade";
  }

  if (input.ledChannel && insideClearDepth < 3.0) {
    warnings.push(
      isEn
        ? 'LED Cove tip: Return depth D >= 4.5" is recommended when adding a hidden LED cove channel.'
        : '隐藏灯带槽提示：加装 LED 氛围灯槽建议深度 D 至少 4.5" 以上，以防光带与帘头干涉。',
    );
  }

  // Official Braun Cornice Formula + Craft Add-ons
  const basePrice = 90 + Math.max(0, w - 30) * 3;
  const heightFactor = h <= 9 ? 1.0 : h <= 15 ? 1.1 : 1.2;
  const shapeFactor = meta.factor;
  const depthFactor = d <= 6 ? 1.0 : d <= 8 ? 1.1 : 1.2;
  const gradeFactor = findFabricGradeMultiplier(input.fabricGrade);
  const trimOpt = CORNICE_TRIM_OPTIONS.find((t) => t.id === input.trimType) || CORNICE_TRIM_OPTIONS[0];
  const trimAddOn = trimOpt.addPrice;
  const ledAddOn = input.ledChannel ? 65 : 0;

  const rawUnit = basePrice * heightFactor * shapeFactor * depthFactor * gradeFactor + trimAddOn + ledAddOn;
  const unitRetail = Math.round(rawUnit * 100) / 100;
  const lineRetail = Math.round(unitRetail * q * 100) / 100;
  const disc = Math.min(60, Math.max(0, Number(input.discountPercent) || 0));
  const unitWholesale = Math.round(unitRetail * (1 - disc / 100) * 100) / 100;
  const lineWholesale = Math.round(unitWholesale * q * 100) / 100;

  // Hardware & Upholstery Fabric Yardage Estimation (54" fabric roll)
  const bracketCount = Math.max(2, Math.ceil(w / 30) + 1);
  const wrapWidthTotal = w + (input.mountType === "inside" ? 4 : d * 2 + 6);
  const railroadedYards = Math.max(1, Math.ceil((wrapWidthTotal / 36) * 1.15 * 4) / 4);
  const cutsUpRoll = Math.max(1, Math.ceil(wrapWidthTotal / 50));
  const upRollYards = Math.max(1, Math.ceil(((cutsUpRoll * (h + 8)) / 36) * 1.15 * 4) / 4);

  return {
    errors,
    warnings,
    basePrice,
    heightFactor,
    shapeFactor,
    depthFactor,
    gradeFactor,
    trimAddOn,
    ledAddOn,
    unitRetail,
    lineRetail,
    unitWholesale,
    lineWholesale,
    insideClearDepth,
    clearanceFitZh,
    clearanceFitEn,
    splicePieces,
    bracketCount,
    railroadedYards,
    upRollYards,
  };
}

const fmt = (n: number) => Number(n || 0).toFixed(2).replace(/\.00$/, "");
const escSvg = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));

function svgText(x: number, y: number, s: string, size = 14, anchor = "middle", fill = "#143e34", weight = "700") {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="-apple-system,BlinkMacSystemFont,Arial,sans-serif" font-size="${size}" font-weight="${weight}" fill="${fill}">${escSvg(s)}</text>`;
}
function dimH(x1: number, x2: number, y: number, label: string) {
  return `<path d="M${x1} ${y}H${x2} M${x1} ${y - 6}V${y + 6} M${x2} ${y - 6}V${y + 6}" fill="none" stroke="#1e5949" stroke-width="1.5"/>${svgText((x1 + x2) / 2, y - 8, label, 13)}`;
}
function dimV(x: number, y1: number, y2: number, label: string) {
  return `<path d="M${x} ${y1}V${y2} M${x - 6} ${y1}H${x + 6} M${x - 6} ${y2}H${x + 6}" fill="none" stroke="#1e5949" stroke-width="1.5"/>${svgText(x + 10, (y1 + y2) / 2 + 4, label, 12, "start")}`;
}

export function buildCorniceFrontSvg(input: CorniceSpecInput, result: CorniceQuoteResult, isEn = false): string {
  const meta = findCorniceStyle(input.style);
  const w = Math.max(1, Number(input.width) || 60);
  const h = Math.max(1, Number(input.height) || 12);
  const p = input.shapeValues || {};

  const x = 86;
  const y = 70;
  const sw = 540;
  const sh = 195;
  const xx = (v: number) => x + (sw * Math.max(0, Math.min(w, v))) / w;
  const yy = (v: number) => y + (sh * Math.max(0, Math.min(h, v))) / h;
  const bottom = yy(h);

  let path = `M${x} ${y} H${x + sw} V${bottom}`;
  let annotations = "";

  if (input.style === "Linear") {
    path += ` H${x} Z`;
  } else if (input.style === "Arch") {
    const rise = p.rise || 3;
    const start = p.start || 6;
    const a = yy(h - rise);
    path += ` H${xx(w - start)} Q${xx(w / 2)} ${a - 32} ${xx(start)} ${bottom} H${x} Z`;
    annotations += dimV(650, a, bottom, `A=${fmt(rise)}"`) + dimH(x, xx(start), 304, `X=${fmt(start)}"`);
  } else if (input.style === "Casual") {
    const left = p.left || 9;
    const right = p.right || 9;
    const cut = p.cut || 3.5;
    const up = yy(h - cut);
    path += ` H${xx(w - right)} Q${xx(w - right - 1)} ${bottom} ${xx(w - right)} ${up + 9} Q${xx(w - right)} ${up} ${xx(w - right - 1)} ${up} H${xx(left + 1)} Q${xx(left)} ${up} ${xx(left)} ${up + 9} V${bottom} H${x} Z`;
    annotations +=
      dimH(x, xx(left), 304, `L=${fmt(left)}"`) +
      dimH(xx(w - right), x + sw, 328, `R=${fmt(right)}"`) +
      dimV(650, up, bottom, `A=${fmt(cut)}"`);
  } else if (input.style === "Deco") {
    const outer = p.outer || 7;
    const inner = p.inner || 6;
    const step1 = p.step1 || 2;
    const step2 = p.step2 || 4;
    const a = yy(h - step1);
    const b = yy(h - step2);
    path += ` H${xx(w - outer)} V${a} H${xx(w - outer - inner)} V${b} H${xx(outer + inner)} V${a} H${xx(outer)} V${bottom} H${x} Z`;
    annotations +=
      dimH(x, xx(outer), 304, `L=${fmt(outer)}"`) +
      dimH(xx(outer), xx(outer + inner), 328, `M=${fmt(inner)}"`) +
      dimV(650, b, bottom, `B=${fmt(step2)}"`);
  } else if (input.style === "Wide Scallop" || input.style === "Scallop") {
    const peak1 = p.peak1 || w * 0.32;
    const peak2 = p.peak2 || w * 0.68;
    const dip = p.dip || 3;
    const a = yy(h - dip);
    const bulge = input.style === "Scallop" ? 40 : 30;
    path += ` Q${xx((w + peak2) / 2)} ${bottom + 10} ${xx(peak2)} ${a} Q${xx((peak1 + peak2) / 2)} ${bottom + bulge} ${xx(peak1)} ${a} Q${xx(peak1 / 2)} ${bottom + 10} ${x} ${bottom} Z`;
    annotations +=
      dimH(x, xx(peak1), 304, `X1=${fmt(peak1)}"`) +
      dimH(x, xx(peak2), 328, `X2=${fmt(peak2)}"`) +
      dimV(650, a, bottom, `A=${fmt(dip)}"`);
  } else if (input.style === "Partial Arch") {
    const start = p.start || w * 0.22;
    const end = p.end || w * 0.78;
    const rise = p.rise || 3.5;
    const a = yy(h - rise);
    path += ` H${xx(end)} Q${xx((start + end) / 2)} ${a - 20} ${xx(start)} ${bottom} H${x} Z`;
    annotations +=
      dimH(x, xx(start), 304, `X1=${fmt(start)}"`) +
      dimH(x, xx(end), 328, `X2=${fmt(end)}"`) +
      dimV(650, a, bottom, `A=${fmt(rise)}"`);
  }

  // Splice dashed lines if > 96"
  let spliceMarkup = "";
  if (result.splicePieces === 2) {
    const midX = x + sw / 2;
    spliceMarkup = `<line x1="${midX}" y1="${y - 4}" x2="${midX}" y2="${bottom + 4}" stroke="#b45439" stroke-width="2" stroke-dasharray="6 4"/>${svgText(midX, y + 18, isEn ? "CENTER SPLICE (2 PCS)" : "中间拼接缝 (2段)", 11, "middle", "#b45439")}`;
  } else if (result.splicePieces === 3) {
    const x1 = x + sw / 3;
    const x2 = x + (sw * 2) / 3;
    spliceMarkup =
      `<line x1="${x1}" y1="${y - 4}" x2="${x1}" y2="${bottom + 4}" stroke="#b45439" stroke-width="2" stroke-dasharray="6 4"/>` +
      `<line x1="${x2}" y1="${y - 4}" x2="${x2}" y2="${bottom + 4}" stroke="#b45439" stroke-width="2" stroke-dasharray="6 4"/>` +
      svgText(x + sw / 2, y + 18, isEn ? "3-PIECE SPLICE" : "三段拼接", 11, "middle", "#b45439");
  }

  // Trim visual cue
  let trimMarkup = "";
  if (input.trimType === "welt_piping") {
    trimMarkup = `<line x1="${x + 2}" y1="${y + 4}" x2="${x + sw - 2}" y2="${y + 4}" stroke="#9b7630" stroke-width="3"/>`;
  } else if (input.trimType === "contrast_banding") {
    trimMarkup = `<rect x="${x + 2}" y="${y + 10}" width="${sw - 4}" height="10" fill="#9b7630" opacity="0.45"/>`;
  } else if (input.trimType === "nailhead") {
    const dots = Array.from({ length: 24 }, (_, i) => {
      const cx = x + 14 + (i * (sw - 28)) / 23;
      return `<circle cx="${cx}" cy="${y + 12}" r="2.6" fill="#9b7630"/>`;
    }).join("");
    trimMarkup = dots;
  }

  // L-bracket indicator squares along top edge
  const brackets = Array.from({ length: result.bracketCount }, (_, i) => {
    const bx = x + 28 + (i * (sw - 56)) / Math.max(1, result.bracketCount - 1);
    return `<rect x="${bx - 5}" y="${y - 8}" width="10" height="8" rx="1.5" fill="#143e34" opacity="0.75"/>`;
  }).join("");

  const title = isEn ? `${meta.key} · FRONT ELEVATION` : `${meta.key} (${meta.zh}) · 正视图`;
  const footerNote = isEn
    ? `W=${fmt(w)}" (${(w * 2.54).toFixed(1)}cm) · H=${fmt(h)}" (${(h * 2.54).toFixed(1)}cm) · ${result.bracketCount} L-Brackets · SCHEMATIC`
    : `W=${fmt(w)}" (${(w * 2.54).toFixed(1)}cm) · H=${fmt(h)}" (${(h * 2.54).toFixed(1)}cm) · 标配 ${result.bracketCount} 个加厚角码 · 示意草图`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 740 370">
    <rect width="740" height="370" fill="#ffffff"/>
    ${svgText(370, 26, title, 17, "middle", "#143e34", "700")}
    ${brackets}
    <path d="${path}" fill="#ebe1d0" stroke="#7c6342" stroke-width="3"/>
    ${trimMarkup}
    ${spliceMarkup}
    ${dimH(x, x + sw, 46, `W = ${fmt(w)}"`)}
    ${dimV(34, y, bottom, `H=${fmt(h)}"`)}
    ${annotations}
    ${svgText(370, 358, footerNote, 11, "middle", "#64736c", "600")}
  </svg>`;
}

export function buildCorniceSideSvg(input: CorniceSpecInput, result: CorniceQuoteResult, isEn = false): string {
  const h = Math.max(1, Number(input.height) || 12);
  const d = Math.max(1, Number(input.depth) || 3.5);
  const title = isEn ? "SIDE CROSS-SECTION" : "侧视剖面图";
  const ledMarkup = input.ledChannel
    ? `<rect x="206" y="96" width="22" height="10" rx="2" fill="#e7b63a" stroke="#9b7630" stroke-width="1.5"/>${svgText(217, 121, "LED", 10, "middle", "#9b7630")}`
    : "";
  const dustBoard =
    input.topType === "solid_dust_board"
      ? `<rect x="96" y="72" width="146" height="18" fill="#c9a56b" stroke="#7c6342" stroke-width="1.5"/>`
      : `<text x="169" y="85" text-anchor="middle" font-size="11" fill="#8a6116" font-weight="700">${isEn ? "OPEN TOP" : "无顶板开放"}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 370">
    <rect width="340" height="370" fill="#ffffff"/>
    ${svgText(170, 26, title, 17, "middle", "#143e34", "700")}
    <line x1="94" y1="60" x2="94" y2="290" stroke="#94a3b8" stroke-width="4"/>
    ${svgText(84, 175, isEn ? "WALL" : "墙面", 10, "end", "#64736c", "700")}
    <rect x="96" y="70" width="146" height="198" fill="#f7f2e8" stroke="#7c6342" stroke-width="2.5"/>
    ${dustBoard}
    <rect x="228" y="70" width="14" height="198" fill="#dfd2bc" stroke="#7c6342" stroke-width="2"/>
    <path d="M96 92 H128 M96 92 V136" fill="none" stroke="#143e34" stroke-width="4.5" stroke-linecap="round"/>
    ${ledMarkup}
    ${dimH(96, 242, 46, `D = ${fmt(d)}"`)}
    ${dimV(256, 70, 268, `H=${fmt(h)}"`)}
    ${dimH(102, 226, 294, `${isEn ? "Clear" : "内净深"} ${fmt(result.insideClearDepth)}"`)}
    ${svgText(170, 330, isEn ? result.clearanceFitEn : result.clearanceFitZh, 11, "middle", "#143e34", "700")}
    ${svgText(170, 350, input.mountType === "ceiling" ? (isEn ? "Ceiling Mount Brackets" : "顶装隐藏角码") : input.mountType === "inside" ? (isEn ? "Inside Recess Mount" : "窗框内嵌安装") : (isEn ? "Wall Mount Heavy L-Brackets" : "墙装加厚 L 型角码"), 11, "middle", "#64736c", "600")}
  </svg>`;
}

export function buildCorniceMiniSilhouettePath(style: CorniceStyleKey): string {
  if (style === "Linear") return "M8 10 H112 V46 H8 Z";
  if (style === "Arch") return "M8 10 H112 V46 H98 Q60 20 22 46 H8 Z";
  if (style === "Casual") return "M8 10 H112 V46 H92 V32 H28 V46 H8 Z";
  if (style === "Deco") return "M8 10 H112 V46 H98 V38 H84 V30 H36 V38 H22 V46 H8 Z";
  if (style === "Wide Scallop") return "M8 10 H112 V46 Q94 49 80 34 Q60 52 40 34 Q26 49 8 46 Z";
  if (style === "Scallop") return "M8 10 H112 V46 Q95 48 82 32 Q60 54 38 32 Q25 48 8 46 Z";
  return "M8 10 H112 V46 H86 Q60 22 34 46 H8 Z";
}

export function formatShapeSummary(style: CorniceStyleKey, shapeValues: Record<string, number>, isEn = false): string {
  const meta = findCorniceStyle(style);
  if (!meta.fields.length) return isEn ? "Standard Straight" : "标准直线款";
  return meta.fields.map((f) => `${isEn ? f.en : f.zh}=${fmt(shapeValues[f.key] ?? f.defaultVal)}"`).join("; ");
}

export function buildCorniceFactoryPoText(params: {
  customerName: string;
  orderNumber?: string;
  sidemark?: string;
  items: Array<{
    room: string;
    spec: CorniceSpecInput;
    result: CorniceQuoteResult;
    notes: string;
  }>;
}): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  const header = [
    `【博朗窗饰 · 定制软包窗帘盒生产加工单 / BRAUN CORNICE FACTORY WORK ORDER】`,
    `日期 Date: ${dateStr}`,
    `客户 Client: ${params.customerName || "—"} | 订单号 Order #: ${params.orderNumber || "TBD"} | Sidemark: ${params.sidemark || "—"}`,
    `====================================================================`,
  ];

  const body = params.items.map(({ room, spec, result, notes }, i) => {
    const meta = findCorniceStyle(spec.style);
    const trim = CORNICE_TRIM_OPTIONS.find((t) => t.id === spec.trimType) || CORNICE_TRIM_OPTIONS[0];
    const mount = CORNICE_MOUNT_OPTIONS.find((m) => m.id === spec.mountType) || CORNICE_MOUNT_OPTIONS[0];
    const wCm = (spec.width * 2.54).toFixed(1);
    const hCm = (spec.height * 2.54).toFixed(1);
    const dCm = (spec.depth * 2.54).toFixed(1);
    return [
      `${i + 1}. 房间 Room: ${room || `Window ${i + 1}`} | 数量 Qty: ${spec.qty}`,
      `   款式 Style: ${meta.key} (${meta.zh}) | 造型参数 Shape: ${formatShapeSummary(spec.style, spec.shapeValues, false)}`,
      `   成品外径 W×H×D: ${spec.width}" × ${spec.height}" × ${spec.depth}" (${wCm}cm × ${hCm}cm × ${dCm}cm) | 内净深 Clear: ${result.insideClearDepth}"`,
      `   包布面料 Fabric: ${spec.fabricCode || "TBD"}${spec.fabricGrade ? ` [Grade ${spec.fabricGrade}]` : ""} | 预计用布: 横裁 ${result.railroadedYards} yd / 竖裁 ${result.upRollYards} yd`,
      `   工艺 Craft: ${trim.zh} | 顶板: ${spec.topType === "solid_dust_board" ? "实木防尘顶板" : "开放无顶板"} | LED灯槽: ${spec.ledChannel ? "是（预留铝槽）" : "无"}`,
      `   安装与拼接 Mount & Splice: ${mount.zh} | 标配 ${result.bracketCount} 个加厚角码 | ${result.splicePieces > 1 ? `⚠ ${result.splicePieces}段拼接 + 隐藏加固铁片` : "整支一体成型"}`,
      notes ? `   特别说明 Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [...header, ...body, `====================================================================`, `防漏件清单 QC: ☑ 加厚L型安装角码与螺丝 ☑ 拼接连接铁片(超96") ☑ 护角加厚纸箱防压包装`].join("\n");
}
