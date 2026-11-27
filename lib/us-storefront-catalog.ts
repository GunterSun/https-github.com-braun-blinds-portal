import { Z_SERIES_CATALOG, type ZSeriesCatalogItem } from "@/app/z-series-data";

export type PortalLocale = "en" | "zh-CN";

export type ProductCategoryKey =
  | "drapery"
  | "z-series"
  | "roller-zebra"
  | "sheer-vertical"
  | "woven-roman"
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

export const TECHNICAL_RESOURCES = {
  corniceApp: "/cornice.html",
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
    heroImage: "/media/showcase/drapery-concept-hero.jpg",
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
      { id: "manual-track", labelEn: "Manual Heavy-Duty Track", labelZh: "静音手动轨道", addPerUnit: 70 },
      { id: "black-rod", labelEn: "Matte Black Decorative Rod", labelZh: "哑光黑艺术杆", addPerUnit: 95 },
      { id: "gold-rod", labelEn: "Brushed Brass Rod", labelZh: "拉丝金艺术杆", addPerUnit: 135 },
      { id: "motor-aok", labelEn: "AOK Motorized Track (Alexa Ready)", labelZh: "AOK 电动轨道（支持 Alexa）", addPerUnit: 210, isMotorized: true },
    ],
    linings: [
      { id: "unlined", labelEn: "Unlined", labelZh: "无衬里", multiplier: 1.0 },
      { id: "privacy", labelEn: "Privacy Liner", labelZh: "透光隐私衬", multiplier: 1.15 },
      { id: "blackout", labelEn: "100% Blackout Liner", labelZh: "100% 全遮光衬", multiplier: 1.25 },
    ],
  },
  {
    key: "z-series",
    titleEn: "Z-Series Roman Shades",
    titleZh: "Z 系列罗马帘（800 规格）",
    taglineEn: "Direct from Braun's approved 800-SKU USD Z-Series catalog with exact 1/16\" validation & cordless/TDBU systems.",
    taglineZh: "直连博朗官方 800 个 Z 系列 USD 价格库，支持 1/16 英寸精度校验、无绳与上下合系统。",
    leadTimeEn: "2–3 weeks (Air Express)",
    leadTimeZh: "空运直发 2–3 周",
    heroImage: "/media/categories/cat-roman.jpg",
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
      { id: "motor-aok", labelEn: "AOK Motor Upgrade (+$50)", labelZh: "升级 AOK 电机 (+$50)", addPerUnit: 50, isMotorized: true },
    ],
    linings: [
      { id: "factory", labelEn: "Factory Integrated Backing", labelZh: "原厂一体面料", multiplier: 1.0 },
    ],
  },
  {
    key: "roller-zebra",
    titleEn: "Roller Shades",
    titleZh: "阳光与遮光卷帘",
    taglineEn: "Architectural solar screens & 100% blackout roller shades with curved fabric-wrapped cassettes & AOK motors.",
    taglineZh: "极简建筑阳光卷帘与 100% 全遮光卷帘，支持弧形包布罩壳、无绳下拉与 AOK 锂电智能操控。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/categories/cat-roller.jpg",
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
      { id: "motor-aok", labelEn: "AOK Rechargeable Motor (Alexa Ready)", labelZh: "AOK 锂电电机（支持 Alexa）", addPerUnit: 85, isMotorized: true },
    ],
    linings: [
      { id: "standard", labelEn: "Standard Bottom Bar", labelZh: "标准下梁", multiplier: 1.0 },
      { id: "wrapped-bar", labelEn: "Fabric-Wrapped Bottom Bar", labelZh: "下梁包布", multiplier: 1.06 },
    ],
  },
  {
    key: "sheer-vertical",
    titleEn: "Zebra Dual-Sheer Shades",
    titleZh: "双层调光斑马帘",
    taglineEn: "Alternating sheer & blackout bands for instant daylight-to-privacy control with matching fabric-wrapped valance.",
    taglineZh: "透光纱与遮光布交替双层调光，配同色包布罩壳，支持无绳、拉珠与 AOK 智能电动。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/categories/cat-zebra.jpg",
    startingPrice: 135,
    minWidth: 16,
    maxWidth: 110,
    minHeight: 20,
    maxHeight: 120,
    minInsideDepth: 2.5,
    swatches: [
      { code: "FWB06", nameEn: "FWB06 Linen Stripe Beige", nameZh: "FWB06 亚麻条纹米色斑马帘", colorHex: "#D8CCBA", imageUrl: "/media/fabrics/FWB06.jpg", opacity: "Room Darkening", opacityZh: "调光遮阳", rateSqFt: 10.2 },
      { code: "SSL09", nameEn: "SSL09 Modern Gray Dual-Sheer", nameZh: "SSL09 现代高级灰斑马帘", colorHex: "#9DA3A1", imageUrl: "/media/fabrics/SSL09.jpg", opacity: "Light Filtering", opacityZh: "柔光调光", rateSqFt: 9.8 },
      { code: "SSL01", nameEn: "SSL01 Pure White Dual-Sheer", nameZh: "SSL01 纯白透光斑马帘", colorHex: "#F4F4F2", imageUrl: "/media/fabrics/SSL01.jpg", opacity: "Light Filtering", opacityZh: "柔光调光", rateSqFt: 9.8 },
      { code: "MFB06", nameEn: "MFB06 Textured Taupe 75% Dimout", nameZh: "MFB06 肌理暖褐 75% 遮光斑马", colorHex: "#B5A894", imageUrl: "/media/fabrics/MFB06.jpg", opacity: "Room Darkening", opacityZh: "75% 遮光", rateSqFt: 10.5 },
      { code: "SSB01", nameEn: "SSB01 Blackout White Zebra", nameZh: "SSB01 全遮光白色斑马帘", colorHex: "#EFECE6", imageUrl: "/media/fabrics/SSB01.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 11.2 },
      { code: "FWB10", nameEn: "FWB10 Charcoal Blackout Zebra", nameZh: "FWB10 炭黑全遮光斑马帘", colorHex: "#3F4342", imageUrl: "/media/fabrics/FWB10.jpg", opacity: "Blackout", opacityZh: "全遮光", rateSqFt: 11.2 },
    ],
    styles: [
      { id: "curved-wrapped", labelEn: "Curved Fabric-Wrapped Valance", labelZh: "弧形包同色布罩壳", addPerUnit: 25 },
      { id: "square-valance", labelEn: "Square Architectural Cassette", labelZh: "极简方形罩壳", addPerUnit: 20 },
      { id: "no-drill", labelEn: "No-Drill Tension Frame", labelZh: "免打孔安装框", addPerUnit: 35 },
    ],
    controls: [
      { id: "cordless", labelEn: "Cordless Lift (Includes Handle)", labelZh: "无绳升降（配透明手柄）", addPerUnit: 15, requiresHandleCheck: true },
      { id: "chain", labelEn: "Continuous Beaded Chain", labelZh: "循环拉珠（左/右控）", addPerUnit: 0 },
      { id: "motor-aok", labelEn: "AOK Rechargeable Motor (Alexa Ready)", labelZh: "AOK 锂电电机（支持 Alexa）", addPerUnit: 85, isMotorized: true },
    ],
    linings: [
      { id: "standard", labelEn: "Color-Matched Bottom Rail Included", labelZh: "含同色加重下梁", multiplier: 1.0 },
    ],
  },
  {
    key: "woven-roman",
    titleEn: "Honeycomb Cellular Shades",
    titleZh: "隔热降噪蜂巢帘",
    taglineEn: "Energy-saving 38/45mm cellular honeycomb structure with Top-Down Bottom-Up (TDBU) & Day-and-Night dual options.",
    taglineZh: "38/45mm 隔热降噪蜂巢结构，支持上下开合（TDBU）、日夜双层蜂巢与无绳/电动系统。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/categories/cat-honeycomb.jpg",
    startingPrice: 145,
    minWidth: 16,
    maxWidth: 96,
    minHeight: 20,
    maxHeight: 108,
    minInsideDepth: 1.75,
    swatches: [
      { code: "BZM11", nameEn: "Warm Charcoal Blackout Cell", nameZh: "深灰全遮光蜂巢", colorHex: "#5C6160", imageUrl: "/z-roman/fabric_images/swatches/BZM11.jpg", opacity: "Blackout", opacityZh: "全遮光隔热", rateSqFt: 9.8 },
      { code: "BSM01", nameEn: "Crisp White Light-Filtering Cell", nameZh: "纯白柔光蜂巢", colorHex: "#F5F4F0", imageUrl: "/z-roman/fabric_images/swatches/BSM01.jpg", opacity: "Light Filtering", opacityZh: "柔光隔热", rateSqFt: 9.2 },
      { code: "BTM06", nameEn: "Warm Beige Blackout Cell", nameZh: "暖米色全遮光蜂巢", colorHex: "#D9CBB8", imageUrl: "/z-roman/fabric_images/swatches/BTM06.jpg", opacity: "Blackout", opacityZh: "全遮光隔热", rateSqFt: 9.8 },
      { code: "BZM13", nameEn: "Espresso Taupe Blackout Cell", nameZh: "深褐全遮光蜂巢", colorHex: "#7A6A5B", imageUrl: "/z-roman/fabric_images/swatches/BZM13.jpg", opacity: "Blackout", opacityZh: "全遮光隔热", rateSqFt: 9.8 },
    ],
    styles: [
      { id: "tdbu", labelEn: "Top-Down Bottom-Up (TDBU)", labelZh: "上下双向开合（TDBU）", addPerUnit: 35 },
      { id: "day-night", labelEn: "Day & Night (Sheer + Blackout Dual)", labelZh: "日夜双层（半透+全遮）", addPerUnit: 55 },
      { id: "standard", labelEn: "Classic Bottom-Up Cellular", labelZh: "标准下收蜂巢款", addPerUnit: 0 },
    ],
    controls: [
      { id: "cordless", labelEn: "Cordless Lift Included", labelZh: "标配无绳推拉", addPerUnit: 0, requiresHandleCheck: true },
      { id: "motor-aok", labelEn: "AOK Smart Motor (Alexa Ready)", labelZh: "AOK 智能电机（支持 Alexa）", addPerUnit: 85, isMotorized: true },
    ],
    linings: [
      { id: "single-cell", labelEn: "38mm Single Cell Honeycomb", labelZh: "38mm 单层蜂巢", multiplier: 1.0 },
      { id: "double-cell", labelEn: "45mm Acoustic Thermal Blackout", labelZh: "45mm 隔音全遮光涂银蜂巢", multiplier: 1.15 },
    ],
  },
  {
    key: "cornice",
    titleEn: "Rods, Hardware & Cornice",
    titleZh: "高定艺术杆与窗帘盒",
    taglineEn: "Brushed brass & matte black drapery rods, finials, rings & custom upholstered cornice boxes.",
    taglineZh: "拉丝金/哑光黑高定艺术窗帘杆、装饰头与包布窗帘盒（支持在线出图报价）。",
    leadTimeEn: "2–3 weeks",
    leadTimeZh: "2–3 周",
    heroImage: "/media/showcase/rod-hardware-showcase.jpg",
    startingPrice: 195,
    minWidth: 24,
    maxWidth: 220,
    minHeight: 6,
    maxHeight: 24,
    minInsideDepth: 4.0,
    swatches: [
      { code: "BSM01", nameEn: "Ivory Linen Upholstery (BSM01)", nameZh: "象牙白亚麻包布 (BSM01)", colorHex: "#F5F4F0", imageUrl: "/z-roman/fabric_images/swatches/BSM01.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.2 },
      { code: "BZM22", nameEn: "Dove Gray Linen Upholstery (BZM22)", nameZh: "灰白亚麻包布 (BZM22)", colorHex: "#E7E4DD", imageUrl: "/z-roman/fabric_images/swatches/BZM22.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.2 },
      { code: "BZM11", nameEn: "Charcoal Linen Upholstery (BZM11)", nameZh: "深灰耐磨包布 (BZM11)", colorHex: "#5C6160", imageUrl: "/z-roman/fabric_images/swatches/BZM11.jpg", opacity: "Blackout", opacityZh: "全包覆", ratePerPanelInch: 3.5 },
    ],
    styles: [
      { id: "straight", labelEn: "Straight Architectural Profile", labelZh: "极简平直款", addPerUnit: 0 },
      { id: "arch", labelEn: "Soft Arch / Shaped Bottom", labelZh: "优雅弧形下沿", addPerUnit: 65 },
      { id: "led-channel", labelEn: "Integrated LED Cove Channel", labelZh: "预留隐藏灯带槽", addPerUnit: 85 },
    ],
    controls: [
      { id: "wall-bracket", labelEn: "Heavy-Duty L-Brackets Included", labelZh: "含加厚安装角码", addPerUnit: 0 },
    ],
    linings: [
      { id: "standard", labelEn: "6\" Standard Return Depth", labelZh: "标准 6 英寸回转深度", multiplier: 1.0 },
      { id: "deep", labelEn: "8\" Deep Return (For Motorized Drapes)", labelZh: "加厚 8 英寸（适配电动轨道）", multiplier: 1.15 },
    ],
  },
];

export type ConfigCalculationInput = {
  categoryKey: ProductCategoryKey;
  swatchCode: string;
  styleId: string;
  controlId: string;
  liningId: string;
  width: number;
  height: number;
  depth?: number;
  mount: "Inside" | "Outside";
  quantity: number;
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
  const swatch = cat.swatches.find((s) => s.code === input.swatchCode) || cat.swatches[0];
  const style = cat.styles.find((s) => s.id === input.styleId) || cat.styles[0];
  const control = cat.controls.find((c) => c.id === input.controlId) || cat.controls[0];
  const lining = cat.linings.find((l) => l.id === input.liningId) || cat.linings[0];

  const width = Math.max(0, Number(input.width) || 0);
  const height = Math.max(0, Number(input.height) || 0);
  const qty = Math.max(1, Math.floor(Number(input.quantity) || 1));
  const discount = Math.min(80, Math.max(0, Number(input.discountPercent) || 0));

  const issues: ConfigValidationIssue[] = [];
  let zSeriesItem: ZSeriesCatalogItem | null = null;

  if (input.categoryKey === "z-series") {
    zSeriesItem =
      Z_SERIES_CATALOG.find(
        (item) => item.fabricCode === swatch.code && item.productCode === style.id,
      ) ||
      Z_SERIES_CATALOG.find((item) => item.fabricCode === swatch.code) ||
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

  if (control.requiresHandleCheck) {
    issues.push({
      level: "info",
      en: "Factory QC checklist: Cordless pull-down clear handle is auto-flagged on the factory PO.",
      zh: "防漏配件提示：已自动在工厂生产单中勾选【标配无绳下拉透明手柄】。",
    });
  }

  if (control.isMotorized && !input.includeAlexaHub) {
    issues.push({
      level: "info",
      en: "Alexa / Smart Home note: AOK motors pair with Alexa via a Wi-Fi Bridge Hub (+$35 if client doesn't own one).",
      zh: "智能语音提示：AOK 电机接入 Alexa 需搭配 Wi-Fi 网关 Hub（客户若无现有网关可勾选 +$35）。",
    });
  }

  const areaSqFt = Math.max(12, Math.round(((width * height) / 144) * 100) / 100);
  const areaSqM = Math.max(1, Math.round(width * height * 0.00064516 * 1000) / 1000);

  let baseUnit = 0;
  if (input.categoryKey === "z-series" && zSeriesItem) {
    baseUnit = zSeriesItem.retail * areaSqM;
  } else if (input.categoryKey === "drapery") {
    const rate = swatch.ratePerPanelInch ?? 2.7;
    const heightFactor = height > 108 ? 1 + (height - 108) * 0.006 : 1;
    baseUnit = Math.max(160, width * rate * heightFactor) * lining.multiplier;
  } else if (input.categoryKey === "cornice") {
    const rate = swatch.ratePerPanelInch ?? 3.2;
    baseUnit = Math.max(150, width * rate) * lining.multiplier;
  } else {
    const rateSqFt = swatch.rateSqFt ?? 9.5;
    baseUnit = Math.max(95, areaSqFt * rateSqFt) * lining.multiplier;
  }

  const addOns =
    style.addPerUnit +
    control.addPerUnit +
    (input.includeSolarPanel ? 25 : 0) +
    (input.includeRemote ? 15 : 0);

  const oceanDiscount = input.shippingMode === "ocean" ? 50 : 0;
  const unitRetail = Math.max(65, Math.round((baseUnit + addOns - oceanDiscount) * 100) / 100);
  const hubOneTime = input.includeAlexaHub ? 35 : 0;
  const lineRetail = Math.round((unitRetail * qty + hubOneTime) * 100) / 100;
  const lineWholesale = Math.round((lineRetail * (1 - discount / 100)) * 100) / 100;

  return {
    unitRetail,
    lineRetail,
    lineWholesale,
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
  lines: Array<{
    room: string;
    category: string;
    fabricCode: string;
    style: string;
    width: number;
    height: number;
    mount: string;
    control: string;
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
    `============================================================`,
  ];
  const body = params.lines.map((line, i) => {
    const wCm = (line.width * 2.54).toFixed(1);
    const hCm = (line.height * 2.54).toFixed(1);
    return [
      `${i + 1}. 房间 Room: ${line.room || `Window ${i + 1}`} | 数量 Qty: ${line.qty}`,
      `   品类 Category: ${line.category} | 面料号 Fabric: ${line.fabricCode} | 款式 Style: ${line.style}`,
      `   成品尺寸 Size: ${line.width}" W × ${line.height}" H (${wCm}cm × ${hCm}cm) | 安装 Mount: ${line.mount === "Inside" ? "内装 (IM)" : "外装 (OM)"}`,
      `   操控/电机 Control: ${line.control}`,
      line.notes ? `   工艺备注 Notes: ${line.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });
  const qc = [
    `============================================================`,
    `【出厂质检与必查配件清单 / FACTORY QC CHECKLIST】`,
    `[ ] 无绳卷帘/罗马帘：确认每套均配有透明下拉手柄 (Pull-down handles)`,
    `[ ] 电动产品：确认电机型号（AOK/NOVO）、遥控器、充电线/太阳能板齐全`,
    `[ ] 布艺/梦幻帘：确认滑轮、挂钩、轨道拼接件随箱发出并标注箱号`,
    `[ ] 外箱贴清晰英文 Sidemark + 房间名标签`,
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

