import { Z_SERIES_CATALOG, type ZSeriesCatalogItem } from "@/app/z-series-data";

export type PortalLocale = "en" | "zh-CN";

export type ProductCategoryKey =
  | "drapery"
  | "z-series"
  | "roller-zebra"
  | "sheer-vertical"
  | "woven-roman"
  | "drapery-rod"
  | "motorized-track"
  | "cornice";

export type SwatchOption = {
  code: string;
  nameEn: string;
  nameZh: string;
  colorHex: string;
  imageUrl?: string;
  opacity: "Sheer" | "Light Filtering" | "Room Darkening" | "Blackout";
  opacityZh: string;
  rateSqFt?: number;
  ratePerPanelInch?: number;
};

export type CategorySpec = {
  key: ProductCategoryKey;
  titleEn: string;
  titleZh: string;
  taglineEn: string;
  taglineZh: string;
  leadTimeEn: string;
  leadTimeZh: string;
  heroImage: string;
  startingPrice: number;
  minWidth: number;
  maxWidth: number;
  minHeight: number;
  maxHeight: number;
  minInsideDepth: number;
  swatches: SwatchOption[];
  styles: Array<{ id: string; labelEn: string; labelZh: string; addPerUnit: number; guideImage?: string }>;
  controls: Array<{
    id: string;
    labelEn: string;
    labelZh: string;
    addPerUnit: number;
    requiresHandleCheck?: boolean;
    isMotorized?: boolean;
  }>;
  linings: Array<{ id: string; labelEn: string; labelZh: string; multiplier: number }>;
};

export function getZSeriesSwatchImage(fabricCode: string): string {
  return `/z-roman/fabric_images/swatches/${fabricCode.trim().toUpperCase()}.jpg`;
}

export type RemoteOption = {
  id: string;
  labelEn: string;
  labelZh: string;
  addPerOrderLine: number;
  channels: number;
};

export type SmartHubOption = {
  id: string;
  labelEn: string;
  labelZh: string;
  addOneTime: number;
};

export type RemoteChannelOption = {
  id: string;
  labelEn: string;
  labelZh: string;
};

export const WHOLESALE_HARDWARE_PRICING = {
  manualRodPerInch: 0.7,
  motorizedTrackPerInch: 1.0,
  motorPerUnit: 70,
  remotePerUnit: 10,
  hubPerUnit: 40,
} as const;

export const LEAD_TIME_PRESETS: string[] = [
  "1–2 Weeks (Rush Air / 加急空运)",
  "2–3 Weeks (Air Express / 空运直发)",
  "3–4 Weeks (Standard / 标准定制)",
  "4–6 Weeks (Custom / 异形定制)",
  "6–8 Weeks (Ocean Freight / 海运拼箱)",
  "8–10 Weeks (Large Project / 工程大货)",
];

export const REMOTE_OPTIONS: RemoteOption[] = [
  { id: "none", labelEn: "No Remote (App / Existing Control)", labelZh: "不需要遥控器（手机 App 控制）", addPerOrderLine: 0, channels: 0 },
  { id: "shared", labelEn: "Shared Remote (With Another Window · $0)", labelZh: "共用同单其他窗位遥控器 ($0)", addPerOrderLine: 0, channels: 15 },
  { id: "1ch", labelEn: "1-Channel Handheld Remote (+$10)", labelZh: "单频道手持遥控器 (+$10/台)", addPerOrderLine: 10, channels: 1 },
  { id: "6ch", labelEn: "6-Channel Multi-Window Remote (+$10)", labelZh: "6 频道多窗遥控器 (+$10/台)", addPerOrderLine: 10, channels: 6 },
  { id: "15ch", labelEn: "15-Channel Whole-Home Remote (+$10)", labelZh: "15 频道整屋遥控器 (+$10/台)", addPerOrderLine: 10, channels: 15 },
  { id: "wall-1ch", labelEn: "Wall-Mount Wireless Switch Remote (+$10)", labelZh: "壁挂式无线开关遥控器 (+$10/台)", addPerOrderLine: 10, channels: 1 },
];

export const REMOTE_CHANNEL_OPTIONS: RemoteChannelOption[] = [
  { id: "unassigned", labelEn: "Factory Default / Unassigned", labelZh: "未指定 / 出厂默认" },
  ...Array.from({ length: 15 }, (_, idx) => ({
    id: `CH-${idx + 1}`,
    labelEn: `Channel ${idx + 1} (CH-${idx + 1})`,
    labelZh: `第 ${idx + 1} 频道 (CH-${idx + 1})`,
  })),
  { id: "GROUP-ALL", labelEn: "Group All (Master Open/Close)", labelZh: "群控频道（全开/全关）" },
  { id: "INDIVIDUAL", labelEn: "Independent Channel per Window", labelZh: "每扇窗独立对码频道" },
];

export const SMART_HUB_OPTIONS: SmartHubOption[] = [
  { id: "none", labelEn: "No Smart Hub", labelZh: "不需要智能网关 Hub", addOneTime: 0 },
  { id: "shared", labelEn: "Shared Project Hub ($0)", labelZh: "共用同项目智能网关 Hub ($0)", addOneTime: 0 },
  { id: "aok-ac520", labelEn: "AOK AC520-02 Wi-Fi Hub (Alexa / Google / Tuya) +$40", labelZh: "奥科 AC520-02 小黑盒 Wi-Fi 网关 Hub (+$40/台)", addOneTime: 40 },
  { id: "matter-bridge", labelEn: "Matter / Thread Smart Hub (Apple Home / Alexa / Google) +$40", labelZh: "Matter 苹果/全屋智能网关 Hub (+$40/台)", addOneTime: 40 },
];

export const CORNICE_STYLE_PARAM_MAP: Record<string, string> = {
  linear: "Linear",
  arch: "Arch",
  casual: "Casual",
  deco: "Deco",
  "wide-scallop": "Wide Scallop",
  scallop: "Scallop",
  "partial-arch": "Partial Arch",
};

export type FabricPriceGradeOption = {
  grade: string;
  labelEn: string;
  labelZh: string;
  multiplier: number;
};

export const FABRIC_PRICE_GRADES: FabricPriceGradeOption[] = [
  { grade: "A", labelEn: "Grade A (0.90×)", labelZh: "A 级 (0.90×)", multiplier: 0.9 },
  { grade: "B", labelEn: "Grade B (1.00×)", labelZh: "B 级 (1.00×)", multiplier: 1.0 },
  { grade: "C", labelEn: "Grade C (1.10×)", labelZh: "C 级 (1.10×)", multiplier: 1.1 },
  { grade: "D", labelEn: "Grade D (1.20×)", labelZh: "D 级 (1.20×)", multiplier: 1.2 },
  { grade: "E", labelEn: "Grade E (1.30×)", labelZh: "E 级 (1.30×)", multiplier: 1.3 },
  { grade: "F", labelEn: "Grade F (1.40×)", labelZh: "F 级 (1.40×)", multiplier: 1.4 },
  { grade: "G", labelEn: "Grade G (1.50×)", labelZh: "G 级 (1.50×)", multiplier: 1.5 },
  { grade: "H", labelEn: "Grade H (1.60×)", labelZh: "H 级 (1.60×)", multiplier: 1.6 },
  { grade: "I", labelEn: "Grade I (1.70×)", labelZh: "I 级 (1.70×)", multiplier: 1.7 },
  { grade: "J", labelEn: "Grade J (1.80×)", labelZh: "J 级 (1.80×)", multiplier: 1.8 },
  { grade: "K", labelEn: "Grade K (1.90×)", labelZh: "K 级 (1.90×)", multiplier: 1.9 },
  { grade: "L", labelEn: "Grade L (2.00×)", labelZh: "L 级 (2.00×)", multiplier: 2.0 },
  { grade: "M", labelEn: "Grade M (2.15×)", labelZh: "M 级 (2.15×)", multiplier: 2.15 },
  { grade: "N", labelEn: "Grade N (2.30×)", labelZh: "N 级 (2.30×)", multiplier: 2.3 },
];

export function findFabricGradeMultiplier(grade?: string): number {
  const clean = (grade || "").trim().toUpperCase();
  if (!clean) return 1.0;
  const match = FABRIC_PRICE_GRADES.find((g) => g.grade === clean);
  return match ? match.multiplier : 1.0;
}

export function findRemoteOption(id?: string): RemoteOption {
  return REMOTE_OPTIONS.find((r) => r.id === id) || REMOTE_OPTIONS[0];
}

export function findSmartHubOption(id?: string): SmartHubOption {
  return SMART_HUB_OPTIONS.find((h) => h.id === id) || SMART_HUB_OPTIONS[0];
}

export function findRemoteChannelOption(id?: string): RemoteChannelOption {
  return REMOTE_CHANNEL_OPTIONS.find((c) => c.id === id) || REMOTE_CHANNEL_OPTIONS[0];
}

export const TECHNICAL_RESOURCES = {
  corniceApp: "/cornice",
  corniceLegacyHtml: "/cornice",
  orderConverterApp: "/order-converter.html",
  photoMeasureApp: "/photo-measure-app.html",
  draperyTemplateXlsx: "/templates/客户模版Drapery Order Form 2026V1.xlsx",
  romanTemplateXlsx: "/templates/客户模版Roman Shade Order Form2026V1.xlsx",
  aokMotorGuideImg: "/z-roman/system_images/guides/manual_aok_ac520_02.png",
  smartHubGuideImg: "/z-roman/system_images/guides/manual_smart_gateway_hub.png",
  aokMotorManualPdf: "/z-roman/system_images/guides/奥科RF控制器说明书-小黑盒AC520-02(1).pdf",
  smartHubManualPdf: "/z-roman/system_images/guides/无线网关-中英文说明书2020-7-7.pdf",
  collectionRoman: "/z-roman/system_images/our_collections/collection_roman_2026.jpg",
  collectionRoller: "/z-roman/system_images/our_collections/collection_roller_2026.jpg",
  collectionZebra: "/z-roman/system_images/our_collections/collection_zebra_2026.jpg",
};

export const STOREFRONT_CATEGORIES: CategorySpec[] = [
  {
    key: "drapery",
    titleEn: "Custom Drapery",
    titleZh: "高端布艺窗帘",
    taglineEn: "Tailored pinch pleat, ripplefold & two-layer sheer drapery with manual or Alexa-ready AOK tracks.",
    taglineZh: "韩折、S 折（Ripplefold）与双层布纱定制，可选手动轨道、艺术杆或 AOK 智能电动轨道。",
    leadTimeEn: "2–3 weeks (Air) / 6–8 weeks (Ocean)",
    leadTimeZh: "空运 2–3 周 / 海运 6–8 周",
    heroImage: "/media/showcase/motorized-track-hero.jpg",
    startingPrice: 280,
    minWidth: 24,
    maxWidth: 360,
    minHeight: 36,
    maxHeight: 240,
    minInsideDepth: 2.5,
    swatches: [
      { code: "BTM06", nameEn: "Belgian Linen Warm Beige (BTM06)", nameZh: "比利时暖米麻布 (BTM06)", colorHex: "#D9CBB8", imageUrl: "/z-roman/fabric_images/swatches/BTM06.jpg", opacity: "Blackout", opacityZh: "遮光麻布", ratePerPanelInch: 2.7 },
      { code: "BSM01", nameEn: "Alabaster Pure White Linen (BSM01)", nameZh: "素雅纯白亚麻 (BSM01)", colorHex: "#F5F4F0", imageUrl: "/z-roman/fabric_images/swatches/BSM01.jpg", opacity: "Light Filtering", opacityZh: "柔光麻", ratePerPanelInch: 2.5 },
      { code: "BZM22", nameEn: "Warm Off-White Gray Linen (BZM22)", nameZh: "众麻灰白高定布 (BZM22)", colorHex: "#E7E4DD", imageUrl: "/z-roman/fabric_images/swatches/BZM22.jpg", opacity: "Blackout", opacityZh: "全遮光", ratePerPanelInch: 2.85 },
      { code: "BZM11", nameEn: "Architectural Dark Gray (BZM11)", nameZh: "建筑深灰全遮光 (BZM11)", colorHex: "#5C6160", imageUrl: "/z-roman/fabric_images/swatches/BZM11.jpg", opacity: "Blackout", opacityZh: "全遮光", ratePerPanelInch: 3.1 },
      { code: "BMF18", nameEn: "Ivory Textured Weave (BMF18)", nameZh: "麻纺象牙白 (BMF18)", colorHex: "#EFEBE2", imageUrl: "/z-roman/fabric_images/swatches/BMF18.jpg", opacity: "Room Darkening", opacityZh: "半遮光", ratePerPanelInch: 2.8 },
      { code: "BSY07", nameEn: "Sage Botanical Green (BSY07)", nameZh: "鼠尾草绿遮光布 (BSY07)", colorHex: "#9EB2A3", imageUrl: "/z-roman/fabric_images/swatches/BSY07.jpg", opacity: "Blackout", opacityZh: "全遮光", ratePerPanelInch: 2.95 },
    ],
    styles: [
      { id: "ripplefold", labelEn: "Ripplefold (S-Wave)", labelZh: "蛇形帘 / S 折 (Ripplefold)", addPerUnit: 35 },
      { id: "double-pinch", labelEn: "Double Pinch Pleat", labelZh: "双褶 / 捏褶 (Double Pinch)", addPerUnit: 25 },
      { id: "korean-pleat", labelEn: "Korean Pleat (2x Fullness)", labelZh: "韩折（2 倍褶）", addPerUnit: 20 },
      { id: "two-layer", labelEn: "2-Layer (Drape + Sheer)", labelZh: "双层（布帘 + 纱帘）", addPerUnit: 185 },
    ],
    controls: [
      { id: "panels-only", labelEn: "Curtain Panels Only (No Rod / Track)", labelZh: "仅定制布帘（不含杆/轨道，可单独选购）", addPerUnit: 0 },
      { id: "manual-track", labelEn: "Manual Track ($0.70/in Wholesale)", labelZh: "手动静音轨道（$0.70/英寸）", addPerUnit: 0 },
      { id: "black-rod", labelEn: "Matte Black Decorative Rod ($0.70/in)", labelZh: "哑光黑手动窗帘杆（$0.70/英寸）", addPerUnit: 0 },
      { id: "gold-rod", labelEn: "Brushed Brass Rod ($0.70/in)", labelZh: "拉丝金手动窗帘杆（$0.70/英寸）", addPerUnit: 0 },
      { id: "motor-aok", labelEn: "AOK Motorized Track ($1/in + $70 Motor)", labelZh: "奥科 AOK 电动轨道（$1/英寸 + 电机 $70/台）", addPerUnit: 70, isMotorized: true },
      { id: "motor-aok-ac", labelEn: "AOK AC Motorized Track ($1/in + $70 Motor)", labelZh: "奥科 AOK 插电电动轨道（$1/英寸 + 电机 $70/台）", addPerUnit: 70, isMotorized: true },
      { id: "motor-novo-matter", labelEn: "NOVO Matter Motorized Track ($1/in + $70 Motor)", labelZh: "诺沃 NOVO Matter 电动轨道（$1/英寸 + 电机 $70/台）", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "unlined", labelEn: "Unlined (No Liner)", labelZh: "无衬里 (Unlined)", multiplier: 1.0 },
      { id: "privacy", labelEn: "Privacy / Light-Filtering Liner (+15%)", labelZh: "透光隐私衬 (+15%)", multiplier: 1.15 },
      { id: "blackout", labelEn: "100% Blackout Liner (+25%)", labelZh: "100% 全遮光衬 (+25%)", multiplier: 1.25 },
      { id: "interlining", labelEn: "Thermal Flannel Interlining (+32%)", labelZh: "隔热加厚夹棉衬 (+32%)", multiplier: 1.32 },
    ],
  },
  {
    key: "z-series",
    titleEn: "Z-Series Roman Shades",
    titleZh: "Z 系列罗马帘（800 规格）",
    taglineEn: "Direct from Braun's approved 800-SKU USD Z-Series catalog with lining, exact 1/16\" validation & cordless/motorized systems.",
    taglineZh: "直连博朗官方 800 个 Z 系列 USD 价格库，支持无衬/隐私衬/全遮光衬、1/16 英寸校验及无绳/电动智能操控。",
    leadTimeEn: "2–3 weeks (Air Express)",
    leadTimeZh: "空运直发 2–3 周",
    heroImage: "/media/showcase/roman-shades-hero.jpg",
    startingPrice: 220,
    minWidth: 12,
    maxWidth: 96,
    minHeight: 20,
    maxHeight: 118,
    minInsideDepth: 1.5,
    swatches: [
      { code: "BZM22", nameEn: "Textured Linen · Off-White Gray", nameZh: "众麻 · 遮光灰白", colorHex: "#E7E4DD", imageUrl: "/z-roman/fabric_images/swatches/BZM22.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "BTM06", nameEn: "Coated Linen · Beige", nameZh: "涂麻 · 遮光米色", colorHex: "#D9CBB8", imageUrl: "/z-roman/fabric_images/swatches/BTM06.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "BSM01", nameEn: "Plain Linen · White", nameZh: "素麻 · 遮光白色", colorHex: "#F5F4F0", imageUrl: "/z-roman/fabric_images/swatches/BSM01.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "LJYM06", nameEn: "Flax Linen · Light Filtering Beige", nameZh: "亚麻 · 滤景米色", colorHex: "#DFD4C2", imageUrl: "/z-roman/fabric_images/swatches/LJYM06.jpg", opacity: "Light Filtering", opacityZh: "滤景柔光" },
      { code: "BMY03", nameEn: "Moonlight · Light Gray", nameZh: "明月 · 遮光浅灰", colorHex: "#C5C8C6", imageUrl: "/z-roman/fabric_images/swatches/BMY03.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "BSY07", nameEn: "Elegant Plain · Sage Green", nameZh: "素雅 · 遮光绿色", colorHex: "#9EB2A3", imageUrl: "/z-roman/fabric_images/swatches/BSY07.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "BMF18", nameEn: "Linen Weave · Ivory", nameZh: "麻纺 · 遮光米白", colorHex: "#EFEBE2", imageUrl: "/z-roman/fabric_images/swatches/BMF18.jpg", opacity: "Blackout", opacityZh: "全遮光" },
      { code: "LCS06", nameEn: "Silk Ramie · Light Filtering Beige", nameZh: "蚕丝苎麻 · 滤光米色", colorHex: "#E2D7C5", imageUrl: "/z-roman/fabric_images/swatches/LCS06.jpg", opacity: "Light Filtering", opacityZh: "高档滤光" },
    ],
    styles: [
      { id: "LM0002", labelEn: "Cordless Square Standard", labelZh: "无绳 · 方形标准 (LM0002)", addPerUnit: 0, guideImage: "/z-roman/system_images/guides/guide_square_standard.png" },
      { id: "LM0001", labelEn: "Cordless Top-Down Bottom-Up", labelZh: "无绳 · 上下合 (LM0001)", addPerUnit: 0, guideImage: "/z-roman/system_images/guides/guide_square_tdbu.png" },
      { id: "LM0003", labelEn: "Beaded Chain Classic", labelZh: "拉珠 · 经典款 (LM0003)", addPerUnit: 0, guideImage: "/z-roman/system_images/guides/guide_classic_chain.png" },
      { id: "LM0022", labelEn: "No-Drill Square Wrapped Mid-Rail", labelZh: "免打孔 · 方形包中梁 (LM0022)", addPerUnit: 0, guideImage: "/z-roman/system_images/guides/guide_nodrill_standard.png" },
      { id: "LML0005", labelEn: "Cordless Dual-Layer Cube", labelZh: "无绳 · 魔方双层 (LML0005)", addPerUnit: 0, guideImage: "/z-roman/system_images/guides/guide_mf_double.png" },
    ],
    controls: [
      { id: "standard-manual", labelEn: "Manual / Cordless Included", labelZh: "含所选手动/无绳系统", addPerUnit: 0, requiresHandleCheck: true },
      { id: "motor-aok", labelEn: "AOK AM25 Rechargeable Quiet Motor (+$70/unit)", labelZh: "奥科 AOK AM25 锂电静音电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-aok-ac", labelEn: "AOK Plug-In / Hardwired AC Motor (+$70/unit)", labelZh: "奥科 AOK 插电/强电静音电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-novo-matter", labelEn: "NOVO N28 Matter / Apple Home Motor (+$70/unit)", labelZh: "诺沃 NOVO N28 Matter 苹果智能电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "unlined", labelEn: "Unlined / Factory Integrated Backing", labelZh: "无衬 / 原厂一体单层", multiplier: 1.0 },
      { id: "privacy", labelEn: "Privacy / Light-Filtering Liner (+12%)", labelZh: "半遮光隐私衬布 (+12%)", multiplier: 1.12 },
      { id: "blackout", labelEn: "100% Blackout Liner (+20%)", labelZh: "100% 全遮光衬布 (+20%)", multiplier: 1.2 },
      { id: "interlining", labelEn: "Thermal Flannel Interlining (+28%)", labelZh: "隔热加厚夹棉衬布 (+28%)", multiplier: 1.28 },
    ],
  },
  {
    key: "roller-zebra",
    titleEn: "Solar Roller & Zebra Shades",
    titleZh: "阳光卷帘与双层斑马帘",
    taglineEn: "Architectural solar screens, 100% blackout roller shades & dual-sheer zebra blinds with fabric-wrapped cassettes.",
    taglineZh: "极简阳光卷帘、全遮光卷帘与日夜调光斑马帘，支持同色包布罩壳、无绳与电动智能操控。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/zebra-roller-hero.jpg",
    startingPrice: 115,
    minWidth: 16,
    maxWidth: 118,
    minHeight: 20,
    maxHeight: 132,
    minInsideDepth: 2.0,
    swatches: [
      { code: "JL2606", nameEn: "JL2606 Beige Blackout (Best Seller)", nameZh: "JL2606 米色全遮光卷帘（热销）", colorHex: "#D9CEBD", imageUrl: "/media/fabrics/JL2606.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 9.2 },
      { code: "JL2601", nameEn: "JL2601 Pure White Blackout", nameZh: "JL2601 纯白全遮光卷帘", colorHex: "#F0EEE9", imageUrl: "/media/fabrics/JL2601.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 8.8 },
      { code: "JL2610", nameEn: "JL2610 Charcoal Blackout", nameZh: "JL2610 炭黑全遮光卷帘", colorHex: "#2F3231", imageUrl: "/media/fabrics/JL2610.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 9.2 },
      { code: "JL0709", nameEn: "JL0709 Solar Screen Gray", nameZh: "JL0709 阳光卷帘浅灰", colorHex: "#C7CAC8", imageUrl: "/media/fabrics/JL0709.jpg", opacity: "Light Filtering", opacityZh: "柔光透景", rateSqFt: 8.5 },
      { code: "JL0106", nameEn: "JL0106 Warm Sand Roller", nameZh: "JL0106 暖沙卷帘布", colorHex: "#ECE7DD", imageUrl: "/media/fabrics/JL0106.jpg", opacity: "Room Darkening", opacityZh: "半遮光", rateSqFt: 8.8 },
      { code: "JL1809", nameEn: "JL1809 Graphite Roller", nameZh: "JL1809 石墨灰全遮光卷帘", colorHex: "#5B6062", imageUrl: "/media/fabrics/JL1809.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 9.4 },
    ],
    styles: [
      { id: "curved-wrapped", labelEn: "Curved Fabric-Wrapped Cassette", labelZh: "弧形罩壳包同色布", addPerUnit: 28 },
      { id: "open-roll", labelEn: "Minimalist Open Roll", labelZh: "极简露卷款", addPerUnit: 0 },
      { id: "side-channels", labelEn: "Blackout Side Channels (Zero Light Gap)", labelZh: "加装全遮光防漏光边槽", addPerUnit: 55 },
    ],
    controls: [
      { id: "cordless", labelEn: "Cordless (Includes Pull-Down Handle)", labelZh: "无绳系统（标配下拉透明手柄）", addPerUnit: 15, requiresHandleCheck: true },
      { id: "chain", labelEn: "Continuous Beaded Chain", labelZh: "循环拉珠（左/右控）", addPerUnit: 0 },
      { id: "motor-aok", labelEn: "AOK AM25 Rechargeable Motor (+$70/unit)", labelZh: "奥科 AOK AM25 锂电电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-aok-ac", labelEn: "AOK Plug-In / Hardwired AC Motor (+$70/unit)", labelZh: "奥科 AOK 插电/强电静音电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-novo-matter", labelEn: "NOVO N28 Matter / Apple Home Motor (+$70/unit)", labelZh: "诺沃 NOVO N28 Matter 苹果智能电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "standard", labelEn: "Standard Bottom Bar", labelZh: "标准下梁", multiplier: 1.0 },
      { id: "wrapped-bar", labelEn: "Fabric-Wrapped Bottom Bar", labelZh: "下梁包布", multiplier: 1.06 },
    ],
  },
  {
    key: "sheer-vertical",
    titleEn: "Dream Sheer Vertical Curtains",
    titleZh: "梦幻柔纱竖百叶帘",
    taglineEn: "Floor-to-ceiling soft S-fold translucent sheer vanes for patio doors & wide architectural glass walls.",
    taglineZh: "落地透光柔纱竖叶片设计，兼具窗纱仙气与百叶调光隐私，专为推拉门与大面落地窗定制。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/sheer-vertical-hero.jpg",
    startingPrice: 185,
    minWidth: 24,
    maxWidth: 240,
    minHeight: 36,
    maxHeight: 144,
    minInsideDepth: 3.0,
    swatches: [
      { code: "SHR-IVR", nameEn: "Pure Ivory Translucent Sheer", nameZh: "象牙白梦幻柔纱", colorHex: "#F7F5F0", opacity: "Light Filtering", opacityZh: "柔光透景", rateSqFt: 10.2 },
      { code: "SHR-LIN", nameEn: "Warm Linen Textured Sheer", nameZh: "暖亚麻质感梦幻纱", colorHex: "#EAE2D3", opacity: "Light Filtering", opacityZh: "柔光透景", rateSqFt: 10.6 },
      { code: "SHR-OAT", nameEn: "Soft Oat Room-Darkening Vane", nameZh: "燕麦米调光竖纱", colorHex: "#D8CCBA", opacity: "Room Darkening", opacityZh: "调光隐私", rateSqFt: 11.2 },
      { code: "SHR-GRY", nameEn: "Mist Gray Architectural Sheer", nameZh: "云雾灰极简梦幻纱", colorHex: "#C5C8C6", opacity: "Room Darkening", opacityZh: "调光隐私", rateSqFt: 10.8 },
    ],
    styles: [
      { id: "s-fold-sheer", labelEn: "S-Fold Vertical Sheer Vanes", labelZh: "S 折垂感梦幻竖叶片", addPerUnit: 0 },
      { id: "blackout-vane", labelEn: "Privacy Rotating Vane System", labelZh: "180° 调光隐私叶片", addPerUnit: 35 },
    ],
    controls: [
      { id: "wand-draw", labelEn: "Acrylic Wand Draw & Tilt", labelZh: "透明拉棒开合与调光", addPerUnit: 0 },
      { id: "motor-aok", labelEn: "AOK Motorized Draw & Tilt (+$70/unit)", labelZh: "奥科 AOK 电动开合调光 (+$70/台)", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "standard", labelEn: "Color-Matched Bottom Rail Included", labelZh: "含同色加重下梁", multiplier: 1.0 },
    ],
  },
  {
    key: "woven-roman",
    titleEn: "Tailored Linen & Woven Roman Shades",
    titleZh: "定制亚麻与天然编织罗马帘",
    taglineEn: "Cordless waterfall-fold Belgian linen and woven wood Roman shades tailored to 1/8\" precision.",
    taglineZh: "无绳水波纹亚麻罗马帘与天然草编织帘，1/8 英寸高精度定制，支持隐私衬与全遮光衬。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/roman-shades-hero.jpg",
    startingPrice: 145,
    minWidth: 16,
    maxWidth: 96,
    minHeight: 20,
    maxHeight: 108,
    minInsideDepth: 1.75,
    swatches: [
      { code: "LIN-OAT", nameEn: "Belgian Linen · Oatmeal", nameZh: "比利时亚麻 · 燕麦米", colorHex: "#D9CBB8", opacity: "Light Filtering", opacityZh: "柔光透景", rateSqFt: 9.8 },
      { code: "LIN-ALB", nameEn: "Belgian Linen · Alabaster", nameZh: "比利时亚麻 · 象牙白", colorHex: "#F5F4F0", opacity: "Light Filtering", opacityZh: "柔光透景", rateSqFt: 9.4 },
      { code: "WVN-NAT", nameEn: "Woven Grass · Natural Reed", nameZh: "天然草编 · 原木竹麻", colorHex: "#C7B293", opacity: "Room Darkening", opacityZh: "半遮光", rateSqFt: 10.5 },
      { code: "LIN-CHR", nameEn: "Tailored Linen · Charcoal", nameZh: "定制亚麻 · 炭灰全遮", colorHex: "#5C6160", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 10.2 },
    ],
    styles: [
      { id: "waterfall", labelEn: "Waterfall / Flat Fold", labelZh: "现代平折款 (Waterfall)", addPerUnit: 0 },
      { id: "tdbu", labelEn: "Top-Down Bottom-Up (TDBU)", labelZh: "上下双向开合（TDBU）", addPerUnit: 35 },
      { id: "hobbled", labelEn: "Soft Hobbled Fold", labelZh: "优雅垂褶款 (Hobbled)", addPerUnit: 28 },
    ],
    controls: [
      { id: "cordless", labelEn: "Cordless Lift Included", labelZh: "标配无绳推拉", addPerUnit: 0, requiresHandleCheck: true },
      { id: "motor-aok", labelEn: "AOK Rechargeable Smart Motor (+$70/unit)", labelZh: "奥科 AOK 锂电智能电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-novo-matter", labelEn: "NOVO N28 Matter / Apple Home Motor (+$70/unit)", labelZh: "诺沃 NOVO N28 Matter 苹果智能电机 (+$70/台)", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "single-cell", labelEn: "38mm Single Cell Honeycomb", labelZh: "38mm 单层蜂巢", multiplier: 1.0 },
      { id: "double-cell", labelEn: "45mm Acoustic Thermal Blackout", labelZh: "45mm 隔音全遮光涂银蜂巢", multiplier: 1.15 },
    ],
  },
  {
    key: "drapery-rod",
    titleEn: "Drapery Rods & Manual Tracks",
    titleZh: "高定窗帘杆与手动轨道",
    taglineEn: "Standalone custom-cut manual rods & heavy-duty tracks — wholesale $0.70/inch.",
    taglineZh: "独立下单定制尺寸：哑光黑、拉丝金、拉丝镍艺术罗马杆与重型静音手动轨（批发 $0.70/英寸）。",
    leadTimeEn: "1–2 weeks",
    leadTimeZh: "1–2 周",
    heroImage: "/media/showcase/cornice-box-hero.jpg",
    startingPrice: 25,
    minWidth: 24,
    maxWidth: 360,
    minHeight: 1,
    maxHeight: 300,
    minInsideDepth: 2.0,
    swatches: [
      { code: "ROD-BLK", nameEn: "Matte Black 1-1/8\" Manual Rod ($0.70/in)", nameZh: "哑光黑手动窗帘杆 ($0.70/英寸)", colorHex: "#252627", opacity: "Blackout", opacityZh: "哑光黑", ratePerPanelInch: 0.7 },
      { code: "ROD-BRS", nameEn: "Brushed Brass Manual Rod ($0.70/in)", nameZh: "拉丝古铜金手动窗帘杆 ($0.70/英寸)", colorHex: "#B89352", opacity: "Blackout", opacityZh: "拉丝金", ratePerPanelInch: 0.7 },
      { code: "ROD-NKL", nameEn: "Satin Nickel Manual Rod ($0.70/in)", nameZh: "拉丝镍/银手动窗帘杆 ($0.70/英寸)", colorHex: "#BFC4C6", opacity: "Blackout", opacityZh: "拉丝银", ratePerPanelInch: 0.7 },
      { code: "ROD-GLD", nameEn: "Champagne Gold Manual Rod ($0.70/in)", nameZh: "香槟金手动窗帘杆 ($0.70/英寸)", colorHex: "#D1BA8E", opacity: "Blackout", opacityZh: "香槟金", ratePerPanelInch: 0.7 },
      { code: "TRK-WHT", nameEn: "Silent White Manual Track ($0.70/in)", nameZh: "白色静音手动轨道 ($0.70/英寸)", colorHex: "#F5F5F3", opacity: "Blackout", opacityZh: "哑光白轨", ratePerPanelInch: 0.7 },
      { code: "TRK-BLK", nameEn: "Matte Black Manual Track ($0.70/in)", nameZh: "哑光黑静音手动轨道 ($0.70/英寸)", colorHex: "#2C2E30", opacity: "Blackout", opacityZh: "哑光黑轨", ratePerPanelInch: 0.7 },
    ],
    styles: [
      { id: "single-rod", labelEn: "Single Manual Rod ($0.70/in)", labelZh: "单层手动窗帘杆 ($0.70/英寸)", addPerUnit: 0 },
      { id: "double-rod", labelEn: "Double Manual Rod · Drape + Sheer (2× $0.70/in)", labelZh: "双层手动窗帘杆 · 布+纱 (2× $0.70/英寸)", addPerUnit: 0 },
      { id: "manual-ripple-track", labelEn: "Single Manual Track ($0.70/in)", labelZh: "单层手动轨道 ($0.70/英寸)", addPerUnit: 0 },
      { id: "double-manual-track", labelEn: "Double Manual Track · Drape + Sheer (2× $0.70/in)", labelZh: "双层手动轨道 · 布+纱 (2× $0.70/英寸)", addPerUnit: 0 },
    ],
    controls: [
      { id: "wall-brackets", labelEn: "Wall Mount Brackets & Hardware Included", labelZh: "墙装支架（含全套配件）", addPerUnit: 0 },
      { id: "ceiling-brackets", labelEn: "Ceiling Mount Hidden Brackets", labelZh: "顶装隐藏安装码", addPerUnit: 0 },
      { id: "baton-wand", labelEn: "Add Pull Baton / Wand (+$10)", labelZh: "加配透明/金属拉帘棒 (+$10)", addPerUnit: 10 },
    ],
    linings: [
      { id: "straight", labelEn: "Straight Cut to Exact Length (1.0×)", labelZh: "标准直线定制切割 (1.0×)", multiplier: 1.0 },
      { id: "corner-bay", labelEn: "Bay / 90° Corner Elbow Connectors (+15%)", labelZh: "飘窗 / 90° 转角弯头拼接 (+15%)", multiplier: 1.15 },
      { id: "commercial-heavy", labelEn: "Extra Heavy-Duty Commercial Spec (+20%)", labelZh: "商业级加厚承重规格 (+20%)", multiplier: 1.2 },
    ],
  },
  {
    key: "motorized-track",
    titleEn: "Motorized Drapery Tracks",
    titleZh: "智能电动窗帘轨道",
    taglineEn: "Standalone custom-cut motorized tracks — wholesale $1.00/inch + $70/motor + $10/remote + $40/Hub.",
    taglineZh: "独立下单定制电动轨道：批发 $1.00/英寸 + 电机 $70/台 + 遥控器 $10/台 + Hub $40/台，支持频道预对码。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/motorized-track-hero.jpg",
    startingPrice: 106,
    minWidth: 36,
    maxWidth: 360,
    minHeight: 1,
    maxHeight: 300,
    minInsideDepth: 3.0,
    swatches: [
      { code: "MTRK-WHT", nameEn: "Matte White Motorized Track ($1.00/in)", nameZh: "哑光白电动轨道 ($1.00/英寸)", colorHex: "#F4F5F3", opacity: "Blackout", opacityZh: "哑光白", ratePerPanelInch: 1.0 },
      { code: "MTRK-BLK", nameEn: "Matte Black Motorized Track ($1.00/in)", nameZh: "哑光黑电动轨道 ($1.00/英寸)", colorHex: "#26282A", opacity: "Blackout", opacityZh: "哑光黑", ratePerPanelInch: 1.0 },
      { code: "MTRK-GLD", nameEn: "Champagne Gold Motorized Track ($1.00/in)", nameZh: "香槟金电动轨道 ($1.00/英寸)", colorHex: "#CEB584", opacity: "Blackout", opacityZh: "香槟金", ratePerPanelInch: 1.0 },
      { code: "MTRK-HD", nameEn: "Commercial Heavy-Duty Motorized Track ($1.00/in)", nameZh: "商用重型超静音电动轨 ($1.00/英寸)", colorHex: "#E5E7E6", opacity: "Blackout", opacityZh: "重型商用", ratePerPanelInch: 1.0 },
    ],
    styles: [
      { id: "single-pinch", labelEn: "Single Motorized Track · Pinch / Korean ($1/in + 1 Motor)", labelZh: "单层电动轨 · 捏褶/韩折 ($1/英寸 + 1台电机)", addPerUnit: 0 },
      { id: "single-ripple", labelEn: "Single Motorized Track · Ripplefold S-Wave ($1/in + 1 Motor)", labelZh: "单层电动轨 · S 折蛇形帘 ($1/英寸 + 1台电机)", addPerUnit: 0 },
      { id: "dual-motorized", labelEn: "Dual Motorized Track · Drape + Sheer (2× $1/in + 2 Motors)", labelZh: "双层双电机电动轨 · 布+纱 (2× $1/英寸 + 2台电机)", addPerUnit: 0 },
      { id: "curved-bay", labelEn: "Curved / 90° L-Shape / Bay Motorized Track (+$50 Bend)", labelZh: "定制弯轨 / L 型 / 飘窗电动轨 (+$50 弯轨加工)", addPerUnit: 50 },
    ],
    controls: [
      { id: "motor-aok-bat", labelEn: "AOK Rechargeable Lithium Battery Motor ($70/unit)", labelZh: "奥科 AOK 锂电静音电机 ($70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-aok-ac", labelEn: "AOK Plug-In / Hardwired AC Quiet Motor ($70/unit)", labelZh: "奥科 AOK 插电/强电静音电机 ($70/台)", addPerUnit: 70, isMotorized: true },
      { id: "motor-novo-matter", labelEn: "NOVO Matter / Apple HomeKit Motor ($70/unit)", labelZh: "诺沃 NOVO Matter 苹果智能电机 ($70/台)", addPerUnit: 70, isMotorized: true },
    ],
    linings: [
      { id: "ceiling-mount", labelEn: "Ceiling Mount Hidden Brackets (1.0×)", labelZh: "顶装隐藏安装码 (1.0×)", multiplier: 1.0 },
      { id: "wall-mount", labelEn: "Wall Mount L-Brackets (1.0×)", labelZh: "墙装 L 型支架 (1.0×)", multiplier: 1.0 },
      { id: "recessed-channel", labelEn: "Recessed Ceiling Plaster-In Channel (+15%)", labelZh: "天花预埋暗藏式轨道槽 (+15%)", multiplier: 1.15 },
    ],
  },
  {
    key: "cornice",
    titleEn: "Upholstered Cornice Box",
    titleZh: "软包窗帘盒",
    taglineEn: "7 custom upholstered cornice silhouettes (Linear, Arch, Casual, Deco, Wide Scallop, Scallop, Partial Arch) with live production drawings.",
    taglineZh: "含 7 大官方软包窗帘盒造型（直线、拱形、休闲凹口、阶梯、宽波浪、波浪、局部拱形），实时出图核算报价。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/cornice-box-hero.jpg",
    startingPrice: 90,
    minWidth: 18,
    maxWidth: 240,
    minHeight: 4,
    maxHeight: 20,
    minInsideDepth: 3.5,
    swatches: [
      { code: "BSM01", nameEn: "Ivory Linen Upholstery (BSM01)", nameZh: "象牙白亚麻包布 (BSM01)", colorHex: "#F5F4F0", imageUrl: "/z-roman/fabric_images/swatches/BSM01.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.0 },
      { code: "BZM22", nameEn: "Dove Gray Linen Upholstery (BZM22)", nameZh: "灰白亚麻包布 (BZM22)", colorHex: "#E7E4DD", imageUrl: "/z-roman/fabric_images/swatches/BZM22.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.0 },
      { code: "BTM06", nameEn: "Warm Beige Linen Upholstery (BTM06)", nameZh: "暖米亚麻包布 (BTM06)", colorHex: "#D9CBB8", imageUrl: "/z-roman/fabric_images/swatches/BTM06.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.0 },
      { code: "BZM11", nameEn: "Charcoal Linen Upholstery (BZM11)", nameZh: "深灰耐磨包布 (BZM11)", colorHex: "#5C6160", imageUrl: "/z-roman/fabric_images/swatches/BZM11.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.0 },
    ],
    styles: [
      { id: "linear", labelEn: "Linear (Straight Rectangular · 1.0×)", labelZh: "Linear · 直线长方形 (1.0×)", addPerUnit: 0 },
      { id: "arch", labelEn: "Arch (Curved Arch · 1.2×)", labelZh: "Arch · 拱形 (1.2×)", addPerUnit: 0 },
      { id: "casual", labelEn: "Casual (Recessed Legs · 1.2×)", labelZh: "Casual · 休闲凹口 (1.2×)", addPerUnit: 0 },
      { id: "deco", labelEn: "Deco (Stepped Architectural · 1.2×)", labelZh: "Deco · 阶梯装饰 (1.2×)", addPerUnit: 0 },
      { id: "wide-scallop", labelEn: "Wide Scallop (Broad Wave · 1.2×)", labelZh: "Wide Scallop · 宽波浪 (1.2×)", addPerUnit: 0 },
      { id: "scallop", labelEn: "Scallop (Classic Wave · 1.2×)", labelZh: "Scallop · 波浪 (1.2×)", addPerUnit: 0 },
      { id: "partial-arch", labelEn: "Partial Arch (Center Arch · 1.2×)", labelZh: "Partial Arch · 局部拱形 (1.2×)", addPerUnit: 0 },
    ],
    controls: [
      { id: "wall-bracket", labelEn: "Solid Top + Timber Frame + Heavy-Duty L-Brackets", labelZh: "实木防尘顶板 + 木方框架 + 加厚 L 型角码", addPerUnit: 0 },
      { id: "welt-piping", labelEn: "Add Self / Contrast Welt Piping (+$35)", labelZh: "加做同色/撞色包绳滚边 (+$35)", addPerUnit: 35 },
      { id: "contrast-banding", labelEn: "Add Decorative Contrast Banding (+$45)", labelZh: "加做撞色织带饰边 (+$45)", addPerUnit: 45 },
      { id: "nailhead-trim", labelEn: "Add Brass / Nickel Nailhead Trim (+$65)", labelZh: "加做复古黄铜/镍色铆钉 (+$65)", addPerUnit: 65 },
      { id: "led-cove", labelEn: "Add Hidden LED Cove Channel (+$65)", labelZh: "预留隐藏式 LED 氛围灯带槽 (+$65)", addPerUnit: 65 },
    ],
    linings: [
      { id: "depth-3.5", labelEn: '3.5" Standard Depth (Single Shade · 1.0×)', labelZh: '3.5" 标准深度（适配单层卷帘/罗马帘 · 1.0×）', multiplier: 1.0 },
      { id: "depth-6", labelEn: '6" Return Depth (Single Drapery Track · 1.0×)', labelZh: '6" 回转深度（适配单层布艺轨道 · 1.0×）', multiplier: 1.0 },
      { id: "depth-8", labelEn: '8" Deep Return (Double / Motorized Tracks · 1.1×)', labelZh: '8" 加厚深度（适配双层/电动轨道 · 1.1×）', multiplier: 1.1 },
      { id: "depth-9.5", labelEn: '9.5" Extra-Deep Return (Dual Motorized + LED · 1.2×)', labelZh: '9.5" 超深回转（双电动轨+灯槽 · 1.2×）', multiplier: 1.2 },
    ],
  },
];

export type ConfigCalculationInput = {
  categoryKey: ProductCategoryKey;
  swatchCode: string;
  priceGrade?: string;
  manualUnitPrice?: number | null;
  styleId: string;
  controlId: string;
  liningId: string;
  width: number;
  height: number;
  depth?: number;
  mount: "Inside" | "Outside";
  quantity: number;
  remoteId?: string;
  remoteChannel?: string;
  hubId?: string;
  includeAlexaHub?: boolean;
  includeSolarPanel?: boolean;
  includeRemote?: boolean;
  shippingMode?: "air" | "ocean";
  discountPercent?: number;
};

export type ConfigValidationIssue = {
  level: "error" | "warning" | "info";
  en: string;
  zh: string;
};

export type ConfigCalculationResult = {
  unitRetail: number;
  lineRetail: number;
  lineWholesale: number;
  remoteOneTime: number;
  hubOneTime: number;
  isManualPrice: boolean;
  areaSqFt: number;
  areaSqM: number;
  zSeriesItem: ZSeriesCatalogItem | null;
  issues: ConfigValidationIssue[];
  hasErrors: boolean;
};

export function findCategory(key: ProductCategoryKey): CategorySpec {
  return STOREFRONT_CATEGORIES.find((c) => c.key === key) || STOREFRONT_CATEGORIES[0];
}

export function calculateConfiguredWindow(input: ConfigCalculationInput): ConfigCalculationResult {
  const cat = findCategory(input.categoryKey);
  const swatchCodeClean = (input.swatchCode || "").trim();
  const swatch =
    cat.swatches.find((s) => s.code.toUpperCase() === swatchCodeClean.toUpperCase()) || cat.swatches[0];
  const style = cat.styles.find((s) => s.id === input.styleId) || cat.styles[0];
  const control = cat.controls.find((c) => c.id === input.controlId) || cat.controls[0];
  const lining = cat.linings.find((l) => l.id === input.liningId) || cat.linings[0];
  const gradeMultiplier = findFabricGradeMultiplier(input.priceGrade);

  const resolvedRemoteId = input.remoteId ?? (input.includeRemote ? "1ch" : "none");
  const resolvedHubId = input.hubId ?? (input.includeAlexaHub ? "aok-ac520" : "none");
  const remoteOpt = findRemoteOption(resolvedRemoteId);
  const hubOpt = findSmartHubOption(resolvedHubId);
  const channelOpt = findRemoteChannelOption(input.remoteChannel);

  const width = Math.max(0, Number(input.width) || 0);
  const height = Math.max(0, Number(input.height) || 0);
  const qty = Math.max(1, Math.floor(Number(input.quantity) || 1));
  const discount = Math.min(80, Math.max(0, Number(input.discountPercent) || 0));

  const issues: ConfigValidationIssue[] = [];
  let zSeriesItem: ZSeriesCatalogItem | null = null;

  if (input.categoryKey === "z-series") {
    zSeriesItem =
      Z_SERIES_CATALOG.find(
        (item) => item.fabricCode.toUpperCase() === swatchCodeClean.toUpperCase() && item.productCode === style.id,
      ) ||
      Z_SERIES_CATALOG.find((item) => item.fabricCode.toUpperCase() === swatchCodeClean.toUpperCase()) ||
      Z_SERIES_CATALOG.find((item) => item.productCode === style.id) ||
      Z_SERIES_CATALOG[0];
  }

  const minW = zSeriesItem ? zSeriesItem.minWidth : cat.minWidth;
  const maxW = zSeriesItem ? zSeriesItem.maxWidth : cat.maxWidth;
  const minH = zSeriesItem ? zSeriesItem.minHeight : cat.minHeight;
  const maxH = zSeriesItem ? zSeriesItem.maxHeight : cat.maxHeight;
  const minD = zSeriesItem ? zSeriesItem.minDepthExclusive : cat.minInsideDepth;

  if (width < minW) {
    issues.push({
      level: "error",
      en: `Width ${width}" is below minimum ${minW}".`,
      zh: `宽度 ${width}" 小于最小制作宽度 ${minW}"。`,
    });
  }
  if (width > maxW) {
    issues.push({
      level: "error",
      en: `Width ${width}" exceeds max single-unit width ${maxW}". Split into 2 units or contact factory.`,
      zh: `宽度 ${width}" 超过单幅最大宽度 ${maxW}"，建议拆分为 2 幅或联系工厂复核。`,
    });
  }
  if (height < minH) {
    issues.push({
      level: "error",
      en: `Height ${height}" is below minimum ${minH}".`,
      zh: `高度 ${height}" 小于最小制作高度 ${minH}"。`,
    });
  }
  if (height > maxH) {
    issues.push({
      level: "error",
      en: `Height ${height}" exceeds maximum ${maxH}".`,
      zh: `高度 ${height}" 超过最大制作高度 ${maxH}"。`,
    });
  }

  if (input.mount === "Inside" && input.depth !== undefined && input.depth > 0 && input.depth < minD) {
    issues.push({
      level: "warning",
      en: `Window depth ${input.depth}" is shallower than ${minD}" required for flush inside mount — consider Outside Mount.`,
      zh: `窗框深度 ${input.depth}" 小于内装所需 ${minD}"，建议改为外装（Outside Mount）。`,
    });
  }

  if (input.categoryKey === "drapery" && input.mount === "Outside" && width >= 70 && width <= 150) {
    issues.push({
      level: "info",
      en: "Sliding door tip: Standard drapery track extends +10\" past glass width (5\" each side) for stack-back.",
      zh: "推拉门防呆提示：常规窗帘轨道宽度建议比玻璃门框加宽 10 英寸（左右各多 5 英寸）以留出叠布空间。",
    });
  }

  if (input.categoryKey === "cornice" && width > 96) {
    const pcs = width > 168 ? 3 : 2;
    const brackets = Math.max(2, Math.ceil(width / 30) + 1);
    issues.push({
      level: "warning",
      en: `Oversize cornice (${width}" > 96"): Auto-flagged as ${pcs}-Piece Splice with concealed steel joiners & ${brackets} heavy-duty L-brackets.`,
      zh: `超长窗帘盒提示（${width}" > 96"）：建议【${pcs} 段拼接 + 隐藏铁片连接】，标配 ${brackets} 个加厚 L 型角码，节省跨境超长运费。`,
    });
  }

  if (control.requiresHandleCheck) {
    issues.push({
      level: "info",
      en: "Factory QC checklist: Cordless pull-down clear handle is auto-flagged on the factory PO.",
      zh: "防漏配件提示：已自动在工厂生产单中勾选【标配无绳下拉透明手柄】。",
    });
  }

  if (control.isMotorized && resolvedRemoteId !== "none" && channelOpt.id === "unassigned") {
    issues.push({
      level: "info",
      en: "Remote pairing tip: Assign a Remote Channel (CH-1 to CH-15) so the factory pre-pairs each motor before shipment.",
      zh: "遥控对码提示：建议指定遥控器对应频道（如 CH-1 ~ CH-15），工厂将在出货前预先帮您完成对码。",
    });
  }

  if (control.isMotorized && resolvedHubId === "none") {
    issues.push({
      level: "info",
      en: "Smart Hub tip: Select AOK AC520-02 Hub or Matter Hub (+$40/unit wholesale) for Alexa / Google / Apple Home.",
      zh: "智能网关提示：如需接入 Alexa / Google / 苹果 HomeKit，可选配智能网关 Hub（批发价 +$40/台）。",
    });
  }

  const areaSqFt = Math.max(12, Math.round(((width * height) / 144) * 100) / 100);
  const areaSqM = Math.max(1, Math.round(width * height * 0.00064516 * 1000) / 1000);

  // Separate discountable fabric/shade body from fixed net-wholesale hardware/motors/remotes/hubs:
  // Official Wholesale Hardware Rates: Manual Rod $0.70/in, Motorized Track $1.00/in, Motor $70/unit, Remote $10/unit, Hub $40/unit
  let fabricBodyUnit = 0;
  let fixedHardwareUnit = 0;

  if (input.categoryKey === "z-series" && zSeriesItem) {
    fabricBodyUnit = zSeriesItem.retail * areaSqM * lining.multiplier * gradeMultiplier + style.addPerUnit;
    fixedHardwareUnit = control.addPerUnit;
  } else if (input.categoryKey === "drapery") {
    const rate = swatch.ratePerPanelInch ?? 2.7;
    const heightFactor = height > 108 ? 1 + (height - 108) * 0.006 : 1;
    fabricBodyUnit = Math.max(160, width * rate * heightFactor) * lining.multiplier * gradeMultiplier + style.addPerUnit;
    const isTwoLayer = style.id === "two-layer";
    const trackCount = isTwoLayer ? 2 : 1;
    if (control.id === "manual-track" || control.id === "black-rod" || control.id === "gold-rod") {
      fixedHardwareUnit = width * WHOLESALE_HARDWARE_PRICING.manualRodPerInch * trackCount;
    } else if (control.isMotorized) {
      fixedHardwareUnit =
        width * WHOLESALE_HARDWARE_PRICING.motorizedTrackPerInch * trackCount +
        WHOLESALE_HARDWARE_PRICING.motorPerUnit * trackCount;
    }
  } else if (input.categoryKey === "drapery-rod") {
    const isDouble = style.id === "double-rod" || style.id === "double-manual-track";
    const rodCount = isDouble ? 2 : 1;
    const rate = swatch.ratePerPanelInch ?? WHOLESALE_HARDWARE_PRICING.manualRodPerInch;
    fixedHardwareUnit = width * rate * rodCount * lining.multiplier * gradeMultiplier + style.addPerUnit + control.addPerUnit;
  } else if (input.categoryKey === "motorized-track") {
    const isDual = style.id === "dual-motorized";
    const trackCount = isDual ? 2 : 1;
    const rate = swatch.ratePerPanelInch ?? WHOLESALE_HARDWARE_PRICING.motorizedTrackPerInch;
    fixedHardwareUnit =
      width * rate * trackCount * lining.multiplier * gradeMultiplier +
      WHOLESALE_HARDWARE_PRICING.motorPerUnit * trackCount +
      style.addPerUnit;
  } else if (input.categoryKey === "cornice") {
    // Official Braun Cornice Formula (synced with 窗帘盒报价.html / public/cornice.html)
    const corniceBase = 90 + Math.max(0, width - 30) * 3;
    const heightFactor = height <= 9 ? 1.0 : height <= 15 ? 1.1 : 1.2;
    const shapeFactor = style.id === "linear" ? 1.0 : 1.2;
    fabricBodyUnit = corniceBase * heightFactor * shapeFactor * lining.multiplier * gradeMultiplier + style.addPerUnit + control.addPerUnit;
  } else {
    const rateSqFt = swatch.rateSqFt ?? 9.5;
    fabricBodyUnit = Math.max(95, areaSqFt * rateSqFt) * lining.multiplier * gradeMultiplier + style.addPerUnit;
    fixedHardwareUnit = control.addPerUnit;
  }

  const solarAddOn = control.isMotorized && input.includeSolarPanel ? 25 : 0;
  const oceanDiscount =
    input.shippingMode === "ocean" && input.categoryKey !== "drapery-rod" && input.categoryKey !== "motorized-track"
      ? 50
      : 0;
  const parsedManual = input.manualUnitPrice != null ? Number(input.manualUnitPrice) : NaN;
  const isManualPrice = Number.isFinite(parsedManual) && parsedManual > 0;

  const isHardwareCategory = input.categoryKey === "drapery-rod" || input.categoryKey === "motorized-track";
  const computedUnitRetail = isHardwareCategory
    ? Math.max(0, Math.round((fixedHardwareUnit + solarAddOn) * 100) / 100)
    : Math.max(65, Math.round((fabricBodyUnit + fixedHardwareUnit + solarAddOn - oceanDiscount) * 100) / 100);
  const unitRetail = isManualPrice ? Math.round(parsedManual * 100) / 100 : computedUnitRetail;

  const remoteOneTime = control.isMotorized ? remoteOpt.addPerOrderLine : 0;
  const hubOneTime = control.isMotorized ? hubOpt.addOneTime : 0;
  const lineRetail = Math.round((unitRetail * qty + remoteOneTime + hubOneTime) * 100) / 100;

  // In wholesale mode: apply dealer discount only to fabric/shade body; hardware ($0.70/in, $1/in, $70 motor, $10 remote, $40 hub) stays exact net wholesale!
  const discountFactor = 1 - discount / 100;
  const lineWholesale = isManualPrice
    ? Math.round((unitRetail * qty + remoteOneTime + hubOneTime) * 100) / 100
    : isHardwareCategory
      ? lineRetail
      : Math.round(
          (Math.max(0, fabricBodyUnit - oceanDiscount) * discountFactor * qty +
            (fixedHardwareUnit + solarAddOn) * qty +
            remoteOneTime +
            hubOneTime) *
            100,
        ) / 100;

  return {
    unitRetail,
    lineRetail,
    lineWholesale,
    remoteOneTime,
    hubOneTime,
    isManualPrice,
    areaSqFt,
    areaSqM,
    zSeriesItem,
    issues,
    hasErrors: issues.some((i) => i.level === "error"),
  };
}

export function buildChinaFactoryPoText(params: {
  orderNumber: string;
  sidemark: string;
  customerName: string;
  shippingMode: "air" | "ocean";
  leadTime?: string;
  lines: Array<{
    room: string;
    category: string;
    fabricCode: string;
    priceGrade?: string;
    style: string;
    lining?: string;
    width: number;
    height: number;
    mount: string;
    control: string;
    remote?: string;
    remoteChannel?: string;
    hub?: string;
    qty: number;
    notes?: string;
  }>;
}) {
  const dateStr = new Date().toISOString().slice(0, 10);
  const header = [
    `【博朗窗饰 · 广州工厂生产单 / BRAUN FACTORY WORK ORDER】`,
    `日期 Date: ${dateStr}`,
    `订单号 Order #: ${params.orderNumber}`,
    `项目唛头 Sidemark: ${params.sidemark || "—"}`,
    `客户简称 Dealer/Client: ${params.customerName || "—"}`,
    `发货方式 Shipping: ${params.shippingMode === "ocean" ? "海运 Ocean Freight" : "DHL 空运直发 Air Express"}`,
    `预计工期 Lead Time: ${params.leadTime?.trim() || (params.shippingMode === "ocean" ? "6–8 Weeks (Ocean)" : "2–3 Weeks (Air)")}`,
    `============================================================`,
  ];
  const body = params.lines.map((line, i) => {
    const wCm = (line.width * 2.54).toFixed(1);
    const hCm = (line.height * 2.54).toFixed(1);
    const motorExtras = [
      line.remote ? `遥控器 Remote: ${line.remote}` : "",
      line.remoteChannel ? `对码频道 Channel: ${line.remoteChannel}` : "",
      line.hub ? `智能网关 Hub: ${line.hub}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    return [
      `${i + 1}. 房间 Room: ${line.room || `Window ${i + 1}`} | 数量 Qty: ${line.qty}`,
      `   品类 Category: ${line.category} | 面料号 Fabric: ${line.fabricCode}${line.priceGrade ? ` (级别 Grade ${line.priceGrade})` : ""} | 款式 Style: ${line.style}`,
      line.lining ? `   衬里/配置 Lining: ${line.lining}` : "",
      `   成品尺寸 Size: ${line.width}" W × ${line.height}" H (${wCm}cm × ${hCm}cm) | 安装 Mount: ${line.mount === "Inside" ? "内装 (IM)" : "外装 (OM)"}`,
      `   操控/电机 Control: ${line.control}`,
      motorExtras ? `   智能配件 Smart Acc: ${motorExtras}` : "",
      line.notes ? `   工艺备注 Notes: ${line.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });
  const qc = [
    `============================================================`,
    `【出厂质检与必查配件清单 / FACTORY QC CHECKLIST】`,
    `[ ] 无绳卷帘/罗马帘：确认每套均配有透明下拉手柄 (Pull-down handles)`,
    `[ ] 罗马帘/布艺衬里：核对无衬 / 隐私衬 / 全遮光衬 / 夹棉衬缝制规格`,
    `[ ] 电动产品：确认电机型号（AOK/NOVO）、遥控器及对应对码频道（CH-1~15）、Hub 网关、充电线/太阳能板齐全`,
    `[ ] 布艺/梦幻帘：确认滑轮、挂钩、轨道拼接件随箱发出并标注箱号`,
    `[ ] 外箱贴清晰英文 Sidemark + 房间名 + 遥控频道标签`,
  ];
  return [...header, ...body, ...qc].join("\n");
}

export function buildQuickBooksCsv(
  rows: Array<{
    date: string;
    invoiceNumber: string;
    customer: string;
    sidemark: string;
    revenue: number;
    paid: number;
    balance: number;
    factoryCost: number;
    freightDuty: number;
    installCost: number;
    commission: number;
    paymentStatus: string;
  }>,
) {
  const cols = [
    "Date",
    "Invoice/Order #",
    "Customer",
    "Sidemark/Memo",
    "Invoice Total (USD)",
    "Amount Paid (USD)",
    "Balance Due (USD)",
    "Factory COGS (USD)",
    "Freight & Duty (USD)",
    "Install Labor (USD)",
    "Commission (USD)",
    "Estimated Gross Profit (USD)",
    "Gross Margin %",
    "Payment Status",
  ];
  const esc = (v: string | number) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const lines = rows.map((r) => {
    const profit = r.revenue - r.factoryCost - r.freightDuty - r.installCost - r.commission;
    const margin = r.revenue > 0 ? `${((profit / r.revenue) * 100).toFixed(1)}%` : "0.0%";
    return [
      r.date,
      r.invoiceNumber,
      r.customer,
      r.sidemark,
      r.revenue.toFixed(2),
      r.paid.toFixed(2),
      r.balance.toFixed(2),
      r.factoryCost.toFixed(2),
      r.freightDuty.toFixed(2),
      r.installCost.toFixed(2),
      r.commission.toFixed(2),
      profit.toFixed(2),
      margin,
      r.paymentStatus,
    ]
      .map(esc)
      .join(",");
  });
  return "\ufeff" + [cols.map(esc).join(","), ...lines].join("\n");
}

export type FactoryWeightSpec = {
  id: string;
  nameZh: string;
  categoryKey: ProductCategoryKey;
  weightKg: [number, number, number];
  widthIn: [number, number, number];
  heightIn: [number, number, number];
};

export const FACTORY_WEIGHT_SPECS: FactoryWeightSpec[] = [
  { id: "zebra-38-cordless", nameZh: "大方贝38无绳斑马帘（包边）", categoryKey: "roller-zebra", weightKg: [1.5, 4.5, 8], widthIn: [12, 55, 98], heightIn: [20, 58, 96] },
  { id: "roller-38-beaded", nameZh: "大弧织38拉珠卷帘（包边）", categoryKey: "roller-zebra", weightKg: [1, 4, 8], widthIn: [12, 55, 98], heightIn: [20, 58, 96] },
  { id: "roller-38-cordless", nameZh: "大方贝38手托卷帘（包边）", categoryKey: "roller-zebra", weightKg: [1, 4, 8], widthIn: [12, 55, 98], heightIn: [20, 58, 96] },
  { id: "roller-38-motor", nameZh: "大方贝38电动卷帘（包边）", categoryKey: "roller-zebra", weightKg: [2, 5.5, 10], widthIn: [20, 59, 98], heightIn: [20, 79, 138] },
  { id: "honeycomb-25", nameZh: "东款25普通款蜂巢帘罩壳同色", categoryKey: "z-series", weightKg: [1, 2.5, 5], widthIn: [12, 52, 91], heightIn: [20, 58, 96] },
  { id: "honeycomb-45", nameZh: "东款45拉绳蜂巢帘", categoryKey: "z-series", weightKg: [1, 3, 5], widthIn: [18, 59, 100], heightIn: [20, 78, 135] },
  { id: "roman-cordless-valance", nameZh: "方形无拉罗马帘（窗幔）（中梁缝纫）", categoryKey: "woven-roman", weightKg: [1, 3, 6.5], widthIn: [12, 52, 91], heightIn: [20, 56, 91] },
  { id: "roman-tdbu", nameZh: "方形无拉上下合罗马帘（帷幔）（中梁缝纫）", categoryKey: "woven-roman", weightKg: [1.5, 4, 8.5], widthIn: [12, 52, 91], heightIn: [20, 56, 91] },
  { id: "roman-wood", nameZh: "杉林无拉罗马帘（木机构）", categoryKey: "woven-roman", weightKg: [1.5, 5.5, 12], widthIn: [18, 44, 70], heightIn: [20, 58, 96] },
  { id: "shangrila-38", nameZh: "大方贝38拉珠香格里拉（包边）", categoryKey: "woven-roman", weightKg: [1, 4, 8], widthIn: [12, 55, 98], heightIn: [20, 79, 138] },
];

export function estimateStorefrontWeightKg(params: {
  categoryKey: ProductCategoryKey;
  widthIn: number;
  heightIn: number;
  quantity: number;
  isMotorized?: boolean;
}) {
  const { categoryKey, widthIn, heightIn, quantity, isMotorized } = params;
  const qty = Math.max(1, quantity);
  let spec = FACTORY_WEIGHT_SPECS[6];
  if (categoryKey === "roller-zebra") {
    spec = isMotorized ? FACTORY_WEIGHT_SPECS[3] : FACTORY_WEIGHT_SPECS[0];
  } else if (categoryKey === "z-series") {
    spec = FACTORY_WEIGHT_SPECS[5];
  } else if (categoryKey === "woven-roman") {
    spec = FACTORY_WEIGHT_SPECS[6];
  }

  const [wMin, wMid, wMax] = spec.weightKg;
  const minArea = spec.widthIn[0] * spec.heightIn[0];
  const midArea = spec.widthIn[1] * spec.heightIn[1];
  const maxArea = spec.widthIn[2] * spec.heightIn[2];
  const area = Math.max(minArea, widthIn * heightIn);

  let unitKg: number;
  if (categoryKey === "drapery-rod" || categoryKey === "motorized-track") {
    unitKg = Math.max(1.2, widthIn * 0.045 + (isMotorized ? 1.1 : 0));
  } else if (categoryKey === "cornice") {
    unitKg = Math.max(2.0, widthIn * 0.08 + (heightIn / 12) * 0.8);
  } else if (categoryKey === "drapery" || categoryKey === "sheer-vertical") {
    unitKg = Math.max(1.5, (area / 144) * 0.18 + (isMotorized ? 1.2 : 0.4));
  } else if (area <= midArea) {
    const ratio = (area - minArea) / Math.max(1, midArea - minArea);
    unitKg = wMin + ratio * (wMid - wMin);
  } else {
    const ratio = Math.min(1.25, (area - midArea) / Math.max(1, maxArea - midArea));
    unitKg = wMid + ratio * (wMax - wMid) + (isMotorized && spec.id !== "roller-38-motor" ? 1.0 : 0);
  }

  const roundedUnit = Math.round(unitKg * 10) / 10;
  const totalKg = Math.round(roundedUnit * qty * 10) / 10;
  const totalLbs = Math.round(totalKg * 2.20462 * 10) / 10;
  return { unitKg: roundedUnit, totalKg, totalLbs };
}


