/**
 * Official Z-Series Rules, Package Consolidation, Volumetric Weight & Oversize Freight Engine
 * Ported directly from:
 * - Z系列规则.docx
 * - 包裹重量测算规划.docx
 * - 重量测算表.xlsx
 * - 主要产品预估重量情况.xlsx
 * - 臻品价目表人民币成本不含运费.xlsx
 */

export type ZPackageCategory =
  | "honeycomb"
  | "roller_zebra_roman_shangrila"
  | "canopy"
  | "aluminum_blind"
  | "wood_blind"
  | "pvc_blind"
  | "track";

export interface ZProductWeightLimitSpec {
  id: string;
  nameZh: string;
  nameEn: string;
  weightRangeKg: [number, number, number]; // [min, typical, max]
  widthLimitIn: [number, number, number]; // [min, typical, max]
  heightLimitIn: [number, number, number]; // [min, typical, max]
  tubeSystemNote: string;
}

export const Z_SERIES_PRODUCT_SPECS: readonly ZProductWeightLimitSpec[] = [
  {
    id: "zebra-38-cordless",
    nameZh: "大方贝38无绳斑马帘（包边）",
    nameEn: "38mm Cordless Zebra (Fabric Wrapped Cassette)",
    weightRangeKg: [1.5, 4.5, 8],
    widthLimitIn: [12, 55, 98],
    heightLimitIn: [20, 58, 96],
    tubeSystemNote: "38管配大方贝/大弧织（可选魔方帷幔款）",
  },
  {
    id: "roller-38-chain",
    nameZh: "大弧织38拉珠卷帘（包边）",
    nameEn: "38mm Chain Roller Shade (Curved Cassette)",
    weightRangeKg: [1, 4, 8],
    widthLimitIn: [12, 55, 98],
    heightLimitIn: [20, 58, 96],
    tubeSystemNote: "38管配大弧织（支持双层卷帘：A+B-¥125/㎡）",
  },
  {
    id: "roller-38-cordless",
    nameZh: "大方贝38手托卷帘（包边）",
    nameEn: "38mm Cordless Roller Shade",
    weightRangeKg: [1, 4, 8],
    widthLimitIn: [12, 55, 98],
    heightLimitIn: [20, 58, 96],
    tubeSystemNote: "38管配大方贝；免打孔仅做无绳系统",
  },
  {
    id: "roller-38-motorized",
    nameZh: "大方贝38电动卷帘（包边）",
    nameEn: "38mm Motorized Roller Shade",
    weightRangeKg: [2, 5.5, 10],
    widthLimitIn: [20, 59, 98],
    heightLimitIn: [20, 79, 138],
    tubeSystemNote: "38管配奥科25管状电机（1.1N/1.6N/Zigbee）",
  },
  {
    id: "honeycomb-25",
    nameZh: "东款25普通款蜂巢帘（罩壳同色）",
    nameEn: "25mm Honeycomb Cellular Shade",
    weightRangeKg: [1, 2.5, 5],
    widthLimitIn: [12, 52, 91],
    heightLimitIn: [20, 58, 96],
    tubeSystemNote: "25mm 罩壳同色；蜂巢日夜帘为整套价",
  },
  {
    id: "honeycomb-45",
    nameZh: "东款45拉绳蜂巢帘",
    nameEn: "45mm Corded Honeycomb Shade",
    weightRangeKg: [1, 3, 5],
    widthLimitIn: [18, 59, 100],
    heightLimitIn: [20, 78, 135],
    tubeSystemNote: "45mm 蜂巢隔热降噪结构",
  },
  {
    id: "roman-cordless",
    nameZh: "方形无拉罗马帘（窗幔/中梁缝纫）",
    nameEn: "Cordless Roman Shade (Valance)",
    weightRangeKg: [1, 3, 6.5],
    widthLimitIn: [12, 52, 91],
    heightLimitIn: [20, 56, 91],
    tubeSystemNote: "方形窗幔机构，中梁缝纫",
  },
  {
    id: "roman-tdbu",
    nameZh: "方形无拉上下合罗马帘（帷幔/中梁缝纫）",
    nameEn: "Cordless Top-Down Bottom-Up Roman Shade",
    weightRangeKg: [1.5, 4, 8.5],
    widthLimitIn: [12, 52, 91],
    heightLimitIn: [20, 56, 91],
    tubeSystemNote: "上下合双控机构",
  },
  {
    id: "roman-wood",
    nameZh: "杉林无拉罗马帘（木机构）",
    nameEn: "Wood-Mechanism Cordless Roman Shade",
    weightRangeKg: [1.5, 5.5, 12],
    widthLimitIn: [18, 44, 70],
    heightLimitIn: [20, 58, 96],
    tubeSystemNote: "实木机构，最大宽70英寸",
  },
  {
    id: "shangrila-38",
    nameZh: "大方贝38拉珠香格里拉（包边）",
    nameEn: "38mm Shangri-La Sheer Shade",
    weightRangeKg: [1, 4, 8],
    widthLimitIn: [12, 55, 98],
    heightLimitIn: [20, 79, 138],
    tubeSystemNote: "38管配大方贝/大弧织（同维尔曼、蝴蝶帘）",
  },
];

export interface ZAokHardwareRef {
  code: string;
  nameZh: string;
  nameEn: string;
  costRmb: number;
  wholesaleUsd: number;
  note: string;
}

/**
 * Official AOK Gateway & Motor Reference from Z系列规则.docx & 臻品价目表人民币成本不含运费.xlsx
 */
export const Z_SERIES_AOK_HARDWARE: readonly ZAokHardwareRef[] = [
  {
    code: "AC520-02",
    nameZh: "奥科 AOK RF 智能网关",
    nameEn: "AOK RF Smart Gateway (AC520-02)",
    costRmb: 180,
    wholesaleUsd: 40,
    note: "替代森瑞网关，以后统一按奥科核算",
  },
  {
    code: "AC526",
    nameZh: "奥科 AOK Zigbee 智能网关",
    nameEn: "AOK Zigbee Smart Gateway (AC526)",
    costRmb: 210,
    wholesaleUsd: 45,
    note: "支持 Zigbee 电机组网与 Apple/Google/Alexa",
  },
  {
    code: "AOK-25-1.6N",
    nameZh: "管状25电机（1.6N 大扭力6KG）",
    nameEn: "Tubular 25mm Motor 1.6N (6kg)",
    costRmb: 167,
    wholesaleUsd: 70,
    note: "适配38管，最大3.5m×3.5m",
  },
  {
    code: "AOK-25-1.1N-Q",
    nameZh: "管状25静音无天线电机（1.1N）",
    nameEn: "Tubular 25mm Quiet Antenna-Free Motor",
    costRmb: 222,
    wholesaleUsd: 70,
    note: "适配38管，超静音无外置天线",
  },
  {
    code: "AOK-25-ZIGBEE",
    nameZh: "管状25 Zigbee 电机（1.1N）",
    nameEn: "Tubular 25mm Zigbee Motor (1.1N)",
    costRmb: 256,
    wholesaleUsd: 80,
    note: "适配38管，直连 AC526 Zigbee 网关",
  },
  {
    code: "SOLAR-PANEL",
    nameZh: "太阳能充电板",
    nameEn: "Solar Charging Panel",
    costRmb: 56,
    wholesaleUsd: 25,
    note: "锂电电机免拆充电配件",
  },
  {
    code: "RE301",
    nameZh: "奥科单通道遥控器",
    nameEn: "AOK 1-Channel Remote (RE301)",
    costRmb: 44,
    wholesaleUsd: 10,
    note: "单频单控",
  },
  {
    code: "RE315",
    nameZh: "奥科15通道遥控器",
    nameEn: "AOK 15-Channel Remote (RE315)",
    costRmb: 56,
    wholesaleUsd: 15,
    note: "多频群控",
  },
];

export const Z_SERIES_CORE_RULES_SUMMARY = [
  "卷管类统一按 38 管配大方贝 / 大弧织方案（卷帘支持双层，斑马帘可选魔方帷幔款，香格里拉/维尔曼/蝴蝶帘为大方贝和大弧织）。",
  "智能网关统一按奥科 AOK 核算：RF 型号 AC520-02 成本 ¥180/个，Zigbee 型号 AC526 成本 ¥210/个。",
  "超宽 50 英寸附加运费：单件超 50\" 加收 $50/个；多件拼箱超长包裹加收 $70–$100/包并按件分摊。",
  "拼箱测算规则：电动与非电动分开打包；同箱宽差 ≤20cm；箱长 = 最大成品宽 + 15cm；宽/高查表各 +2cm；预估重 ≈ 材积重 (L×W×H/5000) + 1kg。",
  "臻品计价规则：不足 1㎡ 按 1㎡ 计；双层帘 = A面料 + B面料 - ¥125/㎡；伸缩杆 ¥15/根；免打孔仅做无绳系统。",
] as const;

export interface ZPackageInputLine {
  id: string;
  label: string;
  widthIn: number;
  heightIn: number;
  quantity: number;
  isMotorized: boolean;
  category?: ZPackageCategory;
}

export interface ZPlannedPackage {
  packageIndex: number;
  groupType: "motorized" | "manual";
  pieceCount: number;
  itemLabels: string[];
  maxWidthIn: number;
  minWidthCm: number;
  maxWidthCm: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumetricWeightKg: number;
  estimatedChargeableKg: number; // volumetric + 1kg per 包裹重量测算规划.docx
  cbm: number;
  girthCm: number;
  isOversizeWidth: boolean; // maxWidthIn > 50"
  oversizeSurchargeUsd: number;
  oversizePerPieceUsd: number;
  girthWarning: boolean; // girthCm > 260
}

export interface ZPackagePlanResult {
  packages: ZPlannedPackage[];
  totalPieces: number;
  totalPackages: number;
  totalVolumetricKg: number;
  totalEstimatedChargeableKg: number;
  totalCbm: number;
  totalOversizeSurchargeUsd: number;
  estimatedAirFreightUsd: number;
}

/**
 * Lookup base carton (widthCm x heightCm) from 重量测算表.xlsx before adding +2cm buffer.
 */
function lookupCartonCrossSection(
  category: ZPackageCategory,
  isMotorized: boolean,
  pieceCount: number,
): [number, number] {
  const n = Math.max(1, pieceCount);
  if (category === "honeycomb") {
    if (isMotorized) {
      if (n === 1) return [12, 9];
      if (n === 2) return [14, 10];
      return [16, 14];
    }
    if (n === 1) return [12, 5];
    if (n === 2) return [12, 9];
    return [15, 12];
  }
  if (category === "aluminum_blind") {
    if (n === 1) return [10, 5];
    if (n === 2) return [10, 9];
    return [14, 10];
  }
  if (category === "wood_blind") {
    return n <= 1 ? [17, 10] : [28, 26];
  }
  if (category === "pvc_blind") {
    if (n === 1) return [12, 5];
    if (n === 2) return [22, 11];
    return [30, 10];
  }
  if (category === "track") {
    return [20, 20];
  }
  // Default: 卷帘、斑马、罗马、香格里拉帘
  if (isMotorized) {
    if (n === 1) return [14, 10];
    if (n === 2) return [16, 14];
    return [20, 18]; // +2cm => 22x20 (matches 包裹重量测算规划.docx example!)
  }
  if (n === 1) return [10, 9];
  if (n === 2) return [17, 10];
  if (n === 3) return [25, 10];
  return [18, 18]; // +2cm => 20x20 (matches 5-piece manual carton example!)
}

function round1(v: number) {
  return Math.round(v * 10) / 10;
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}

/**
 * Automatic Z-Series Package Consolidation & Weight/Freight Calculator.
 * - Separates motorized vs manual products
 * - Groups items within 20cm width difference (up to maxPerCarton=5)
 * - Length = maxWidthCm + 15cm; W & H = table lookup + 2cm each
 * - Volumetric Weight = (L * W * H) / 5000; Estimated Chargeable Weight = Volumetric + 1 kg
 * - Oversize (>50"): $50 for single-item package, or multiPackOversizeUsd ($70–$100, default $85) per package
 */
export function planZSeriesPackages(
  lines: readonly ZPackageInputLine[],
  options?: {
    multiPackOversizeUsd?: number; // $70–$100 per package, default $85
    airRatePerKgUsd?: number; // default $9.5/kg
    maxWidthDiffCm?: number; // default 20cm
    maxPiecesPerPackage?: number; // default 5
  },
): ZPackagePlanResult {
  const multiPackOversizeUsd = Math.min(100, Math.max(70, Number(options?.multiPackOversizeUsd ?? 85)));
  const airRatePerKgUsd = Math.max(0, Number(options?.airRatePerKgUsd ?? 9.5));
  const maxWidthDiffCm = Math.max(5, Number(options?.maxWidthDiffCm ?? 20));
  const maxPieces = Math.max(1, Math.min(10, Number(options?.maxPiecesPerPackage ?? 5)));

  type Unit = {
    label: string;
    widthIn: number;
    widthCm: number;
    isMotorized: boolean;
    category: ZPackageCategory;
  };

  const units: Unit[] = [];
  for (const line of lines) {
    const qty = Math.max(1, Math.floor(Number(line.quantity) || 1));
    const widthIn = Math.max(1, Number(line.widthIn) || 0);
    for (let i = 0; i < qty; i++) {
      units.push({
        label: line.label || "Shade",
        widthIn,
        widthCm: widthIn * 2.54,
        isMotorized: Boolean(line.isMotorized),
        category: line.category || "roller_zebra_roman_shangrila",
      });
    }
  }

  const packages: ZPlannedPackage[] = [];
  const groups: Array<{ type: "motorized" | "manual"; items: Unit[] }> = [
    { type: "motorized", items: units.filter((u) => u.isMotorized) },
    { type: "manual", items: units.filter((u) => !u.isMotorized) },
  ];

  let pkgIdx = 1;
  for (const group of groups) {
    if (group.items.length === 0) continue;
    const sorted = [...group.items].sort((a, b) => a.widthCm - b.widthCm);
    const buckets: Unit[][] = [];

    for (const unit of sorted) {
      const last = buckets[buckets.length - 1];
      if (
        last &&
        last.length < maxPieces &&
        unit.widthCm - last[0].widthCm <= maxWidthDiffCm
      ) {
        last.push(unit);
      } else {
        buckets.push([unit]);
      }
    }

    for (const bucket of buckets) {
      const minWidthCm = round1(bucket[0].widthCm);
      const maxWidthCm = round1(bucket[bucket.length - 1].widthCm);
      const maxWidthIn = round2(bucket[bucket.length - 1].widthIn);
      const primaryCategory = bucket[0].category;
      const [baseW, baseH] = lookupCartonCrossSection(
        primaryCategory,
        group.type === "motorized",
        bucket.length,
      );

      const lengthCm = round1(maxWidthCm + 15);
      const widthCm = baseW + 2;
      const heightCm = baseH + 2;

      const volumetricWeightKg = round2((lengthCm * widthCm * heightCm) / 5000);
      const estimatedChargeableKg = round1(volumetricWeightKg + 1);
      const cbm = Math.round(((lengthCm * widthCm * heightCm) / 1_000_000) * 10000) / 10000;
      const girthCm = round1(lengthCm + 2 * (widthCm + heightCm));

      const isOversizeWidth = maxWidthIn > 50;
      const oversizeSurchargeUsd = !isOversizeWidth
        ? 0
        : bucket.length === 1
          ? 50
          : multiPackOversizeUsd;
      const oversizePerPieceUsd = round2(oversizeSurchargeUsd / bucket.length);

      packages.push({
        packageIndex: pkgIdx++,
        groupType: group.type,
        pieceCount: bucket.length,
        itemLabels: bucket.map((u) => u.label),
        maxWidthIn,
        minWidthCm,
        maxWidthCm,
        lengthCm,
        widthCm,
        heightCm,
        volumetricWeightKg,
        estimatedChargeableKg,
        cbm,
        girthCm,
        isOversizeWidth,
        oversizeSurchargeUsd,
        oversizePerPieceUsd,
        girthWarning: girthCm > 260,
      });
    }
  }

  const totalVolumetricKg = round2(packages.reduce((s, p) => s + p.volumetricWeightKg, 0));
  const totalEstimatedChargeableKg = round1(packages.reduce((s, p) => s + p.estimatedChargeableKg, 0));
  const totalCbm = Math.round(packages.reduce((s, p) => s + p.cbm, 0) * 10000) / 10000;
  const totalOversizeSurchargeUsd = round2(packages.reduce((s, p) => s + p.oversizeSurchargeUsd, 0));
  const estimatedAirFreightUsd = round2(
    totalEstimatedChargeableKg * airRatePerKgUsd + totalOversizeSurchargeUsd,
  );

  return {
    packages,
    totalPieces: units.length,
    totalPackages: packages.length,
    totalVolumetricKg,
    totalEstimatedChargeableKg,
    totalCbm,
    totalOversizeSurchargeUsd,
    estimatedAirFreightUsd,
  };
}

/**
 * Dual-layer shade RMB formula from 臻品价目表人民币成本不含运费.xlsx:
 * Dual Layer RMB/m² = fabricA + fabricB - 125
 */
export function calculateDualLayerRmbPerSqm(fabricARmbPerSqm: number, fabricBRmbPerSqm: number): number {
  return Math.max(0, round2(fabricARmbPerSqm + fabricBRmbPerSqm - 125));
}
