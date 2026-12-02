import { findCategory, type ProductCategoryKey } from "@/lib/us-storefront-catalog";

export type ParsedWindowDraft = {
  room: string;
  categoryKey: ProductCategoryKey;
  swatchCode: string;
  priceGrade: string;
  manualUnitPrice: string;
  styleId: string;
  controlId: string;
  liningId: string;
  remoteId: string;
  remoteChannel: string;
  hubId: string;
  width: number;
  height: number;
  depth: number;
  mount: "Inside" | "Outside";
  panels: "Pair (Split)" | "Single Left" | "Single Right";
  returns: string;
  trim: string;
  sideBySide: boolean;
  quantity: number;
  notes: string;
};

function parseDim(raw: string): number {
  const s = raw.trim().replace(/["”″]/g, "");
  // Handle feet like 10ft or 7ft 6
  const ftMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:ft|')\s*(?:(\d+(?:\.\d+)?))?$/i);
  if (ftMatch) {
    return Number(ftMatch[1]) * 12 + (ftMatch[2] ? Number(ftMatch[2]) : 0);
  }
  // Handle fractional inches like 32 1/2 or 73 5/8
  const fracMatch = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    return Number(fracMatch[1]) + Number(fracMatch[2]) / Number(fracMatch[3]);
  }
  // Handle centimeters like 120cm / 120厘米 / 120公分
  const cmMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:cm|厘米|公分)$/i);
  if (cmMatch) {
    return Math.round((Number(cmMatch[1]) / 2.54) * 16) / 16;
  }
  // Handle meters like 3.8m / 3.8米
  const mMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|米)$/i);
  if (mMatch) {
    return Math.round((Number(mMatch[1]) * 39.3701) * 4) / 4;
  }
  return Number(s) || 0;
}

/**
 * Parses real-world SMS / WeChat / Email window lists into structured grid rows.
 * Examples handled:
 * - "Liv 250 x 104 no liner, Master 150 x 104 blackout"
 * - "Bay window 32 1/2 x 73 1/2 IM, 32 7/8 x 73 1/2 IM"
 * - "窗帘 遮光的 84x98 1个  窗帘 遮光的 122x98 2 layer"
 * - "7ft x 9ft L OM, 7ft x 9ft R OM roller shade"
 */
export function parseSmartWindowText(rawText: string, defaultCategory: ProductCategoryKey = "drapery"): ParsedWindowDraft[] {
  const globalLower = rawText.toLowerCase();
  let inferredCat: ProductCategoryKey = defaultCategory;
  if (/zebra|斑马|fwb|msb|mfb|ssl|ssb|ysl|xkl/i.test(rawText)) inferredCat = "sheer-vertical";
  else if (/roller|卷帘|omega|jl\d{4}/i.test(rawText)) inferredCat = "roller-zebra";
  else if (/honeycomb|cellular|蜂巢/i.test(rawText)) inferredCat = "woven-roman";
  else if (/roman|罗马帘|bzm|btm|bsm|lm00/i.test(rawText)) inferredCat = "z-series";
  else if (/motor(?:ized)?\s*track|电动轨/i.test(rawText)) inferredCat = "motorized-track";
  else if (/drapery\s*rod|curtain\s*rod|窗帘杆|罗马杆|艺术杆|手动轨/i.test(rawText)) inferredCat = "drapery-rod";
  else if (/cornice|窗帘盒/i.test(rawText)) inferredCat = "cornice";
  else if (/drape|curtain|窗帘|布帘|纱帘|pinch|ripple/i.test(rawText)) inferredCat = "drapery";

  // Normalize Chinese "宽48 高64" / "宽120cm 高180cm" into "48 x 64" before matching
  const normalizedText = rawText.replace(
    /宽\s*(\d+(?:\.\d+)?(?:\s+\d+\/\d+|\s*(?:cm|厘米|公分|m|米|ft|'))?)\s*[,，\s]*高\s*(\d+(?:\.\d+)?(?:\s+\d+\/\d+|\s*(?:cm|厘米|公分|m|米|ft|'))?)/gi,
    "$1 x $2",
  );

  // Match patterns like "32 1/2 x 73 1/2", "250 x 104", "7ft x 9ft", "84*98", "120cm x 180cm"
  const dimRegex =
    /(\d+(?:\.\d+)?(?:\s+\d+\/\d+|\s*(?:cm|厘米|公分|ft|'|m|米))?)\s*["”″]?\s*[xX×*]\s*(\d+(?:\.\d+)?(?:\s+\d+\/\d+|\s*(?:cm|厘米|公分|ft|'|m|米))?)\s*["”″]?/g;

  const matches = Array.from(normalizedText.matchAll(dimRegex));
  if (matches.length === 0) return [];

  const results: ParsedWindowDraft[] = [];

  matches.forEach((m, idx) => {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const prevEnd = idx > 0 ? (matches[idx - 1].index ?? 0) + matches[idx - 1][0].length : 0;
    const nextStart = idx + 1 < matches.length ? (matches[idx + 1].index ?? normalizedText.length) : normalizedText.length;

    const before = normalizedText.slice(Math.max(prevEnd, start - 55), start).trim();
    const after = normalizedText.slice(end, Math.min(nextStart, end + 65)).trim();
    const context = `${before} ${after}`.toLowerCase();

    const width = Math.round(parseDim(m[1]) * 16) / 16;
    const height = Math.round(parseDim(m[2]) * 16) / 16;
    if (width <= 0 || height <= 0) return;

    // Row-level category override
    let rowCat: ProductCategoryKey = inferredCat;
    if (/zebra|斑马|fwb|msb|mfb|ssl|ssb|ysl|xkl/i.test(context)) rowCat = "sheer-vertical";
    else if (/roller|卷帘|jl\d{4}/i.test(context)) rowCat = "roller-zebra";
    else if (/honeycomb|cellular|蜂巢/i.test(context)) rowCat = "woven-roman";
    else if (/roman|罗马/i.test(context)) rowCat = "z-series";
    else if (/motor(?:ized)?\s*track|电动轨/i.test(context)) rowCat = "motorized-track";
    else if (/drapery\s*rod|curtain\s*rod|窗帘杆|罗马杆|艺术杆|手动轨/i.test(context)) rowCat = "drapery-rod";
    else if (/cornice|窗帘盒/i.test(context)) rowCat = "cornice";
    else if (/drape|curtain|布帘|窗帘/i.test(context)) rowCat = "drapery";

    const cat = findCategory(rowCat);

    // Mount detection
    const mount: "Inside" | "Outside" =
      /\bim\b|inside|内装|口内/i.test(context)
        ? "Inside"
        : /\bom\b|outside|外装/i.test(context)
          ? "Outside"
          : rowCat === "drapery" || rowCat === "cornice" || rowCat === "drapery-rod" || rowCat === "motorized-track"
            ? "Outside"
            : "Inside";

    // Motorization detection (per-line only, unless "all motorized / 全屋电动 / 全部电动" is explicitly stated)
    const allMotorized = /all\s+motor|全部电动|全屋电动|都要电动/i.test(globalLower);
    const wantsMotor =
      /motor|电动|自动|alexa|aok|novo/i.test(context) ||
      (allMotorized && !/manual|手动|cordless|无绳/i.test(context));
    const motorCtrl = cat.controls.find((c) => c.isMotorized);
    const controlId = wantsMotor && motorCtrl ? motorCtrl.id : cat.controls[0].id;

    // Style detection (e.g., 2 layer / double rod / ripplefold / pinch)
    let styleId = cat.styles[0].id;
    if (/2\s*layer|double|双层|布.*纱|sheer/i.test(context)) {
      const twoLayer = cat.styles.find((s) => s.id === "two-layer");
      if (twoLayer) styleId = twoLayer.id;
    } else if (/korean|韩折/i.test(context)) {
      const kr = cat.styles.find((s) => s.id === "korean-pleat");
      if (kr) styleId = kr.id;
    } else if (/pinch|捏褶/i.test(context)) {
      const pp = cat.styles.find((s) => s.id === "double-pinch");
      if (pp) styleId = pp.id;
    }

    // Lining detection
    let liningId = cat.linings[0].id;
    if (/interlin|夹棉|隔热衬/i.test(context)) {
      const il = cat.linings.find((l) => l.id === "interlining");
      if (il) liningId = il.id;
    } else if (/blackout|b\/o|bo\b|全遮光|遮光衬|遮光/i.test(context) && !/no liner|unlined|无衬/i.test(context)) {
      const bo = cat.linings.find((l) => l.id === "blackout" || l.id === "bo-liner");
      if (bo) liningId = bo.id;
    } else if (/privacy|隐私衬|半遮光衬/i.test(context)) {
      const pr = cat.linings.find((l) => l.id === "privacy");
      if (pr) liningId = pr.id;
    }

    // Remote, Channel & Hub detection for motorized windows
    let remoteId = "none";
    let remoteChannel = "unassigned";
    let hubId = "none";
    if (wantsMotor) {
      if (/15\s*(?:ch|通道|频道)|whole\s*home/i.test(context)) remoteId = "15ch";
      else if (/6\s*(?:ch|通道|频道)|multi/i.test(context)) remoteId = "6ch";
      else if (/wall|壁挂/i.test(context)) remoteId = "wall-1ch";
      else if (/remote|遥控/i.test(context)) remoteId = "1ch";
      else if (idx === 0) remoteId = "6ch";
      else remoteId = "shared";

      const chMatch = context.match(/(?:ch(?:annel)?|频道|通道)\s*[-#:]?\s*(\d{1,2})/i);
      if (chMatch) {
        const chNum = Math.min(15, Math.max(1, Number(chMatch[1])));
        remoteChannel = `CH-${chNum}`;
      } else {
        remoteChannel = `CH-${Math.min(15, idx + 1)}`;
      }

      if (/matter|homekit|苹果/i.test(context)) hubId = "matter-bridge";
      else if (/hub|alexa|google|网关|小黑盒/i.test(context)) hubId = "aok-ac520";
    }

    // Quantity detection (e.g. "3 windows", "2个", "2扇", "2窗", "qty 2", "x2")
    let quantity = 1;
    const qtyMatch = after.match(/(?:\(?\s*(\d+)\s*(?:windows?|pcs?|sets?|个|套|幅|扇|窗)\)?|qty\s*[:=]?\s*(\d+)|[xX×*]\s*(\d+)\b)/i);
    if (qtyMatch) {
      quantity = Math.max(1, Math.min(50, Number(qtyMatch[1] || qtyMatch[2] || qtyMatch[3]) || 1));
    }

    // Room label extraction
    const roomClean = before
      .replace(/^[\d\-\.\)\s,，;；:：]+/, "")
      .replace(/\b(im|om|qty|and|with|for|the|quote|please|can you|may you)\b/gi, "")
      .replace(/(窗帘|遮光的|遮光|请给我价格|另外的)/g, "")
      .trim()
      .slice(0, 28);

    const panels: ParsedWindowDraft["panels"] =
      /\bleft\b|\bl\b|单开左|向左/i.test(after)
        ? "Single Left"
        : /\bright\b|\br\b|单开右|向右/i.test(after)
          ? "Single Right"
          : "Pair (Split)";

    // Fabric code match (if user mentioned JL2606, FWB06, BZM22, etc.)
    const codeMatch = rawText.match(/\b(JL\d{4}|FWB\d{2}|MSB\d{2}|MFB\d{2}|SSL\d{2}|SSB\d{2}|YSL\d{2}|XKL\d{2}|BZM\d{2}|BTM\d{2}|BSM\d{2}|LJYM\d{2}|BMY\d{2}|BSY\d{2}|BMF\d{2}|LCS\d{2})\b/i);
    const matchedCode = codeMatch?.[1]?.toUpperCase();
    const swatchCode =
      matchedCode && cat.swatches.some((s) => s.code.toUpperCase() === matchedCode)
        ? matchedCode
        : cat.swatches[0].code;

    // Grade detection (e.g. "Grade D", "级别C", "G级")
    const gradeMatch = context.match(/(?:grade|tier|级别|档位)\s*[:#-]?\s*([a-n])\b|\b([a-n])\s*级/i);
    const priceGrade = (gradeMatch?.[1] || gradeMatch?.[2] || "").toUpperCase();

    results.push({
      room: roomClean || `Window ${idx + 1}`,
      categoryKey: rowCat,
      swatchCode,
      priceGrade,
      manualUnitPrice: "",
      styleId,
      controlId,
      liningId,
      remoteId,
      remoteChannel,
      hubId,
      width,
      height,
      depth: mount === "Inside" ? 2.5 : 3,
      mount,
      panels,
      returns: rowCat === "drapery" ? "4\" Standard" : "—",
      trim: "None",
      sideBySide: /bay|side by side|并排/i.test(context),
      quantity,
      notes: after.slice(0, 60),
    });
  });

  return results;
}

