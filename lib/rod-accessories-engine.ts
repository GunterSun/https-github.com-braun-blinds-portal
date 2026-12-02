export interface RodAccessoryCatalogItem {
  img: string;
  name: string;
  desc: string;
  price: number;
}

export const ROD_ACCESSORIES_SHOWCASE_IMG = "/images/rod-accessories/showcase.png";

/**
 * Full 24-item Drapery Rod & Track Accessories Catalog migrated from SSD braun-calculator.
 */
export const ROD_ACCESSORIES_CATALOG: readonly RodAccessoryCatalogItem[] = [
  { img: "/images/rod-accessories/0616f11a15113ab488c7019b0c470045.png", name: "End Stop / 金属尾塞", desc: "Zinc Plated Mild Steel", price: 0.28 },
  { img: "/images/rod-accessories/0782fa403c7f0034e726dbe364083bd1.png", name: "Twist End Stop / 旋转锁尾塞", desc: "White Plastic+Steel", price: 0.42 },
  { img: "/images/rod-accessories/20939566dcf6a536dddfe7afc9a9ffcf.png", name: "Round Carrier / 圆形吊环滑轮", desc: "Standard White Plastic", price: 0.10 },
  { img: "/images/rod-accessories/21686113c89e16ab70d279c0bd6c9f6b.png", name: "Smart Klick Ceiling Bracket / 天花快速金属支架", desc: "White Steel smart ceiling code", price: 0.45 },
  { img: "/images/rod-accessories/23a04498702d88ecfe19ddebd68cb595.png", name: "Fiberglass Baton 60\" / 玻纤拉条 60寸", desc: "White Fiberglass pull rod", price: 4.50 },
  { img: "/images/rod-accessories/3e4db83c9edc8ca59d20d6ecdca152d5.png", name: "Adjustable Single Wall Bracket / 可调单轨墙支架", desc: "White Steel wall mount code", price: 2.80 },
  { img: "/images/rod-accessories/47f840753fb5fe8dd2e0ecf65d70438d.png", name: "Adjustable Double Wall Bracket / 可调双轨墙支架", desc: "White Steel double wall code", price: 6.50 },
  { img: "/images/rod-accessories/543f2f999a94dd2956ee4d5dc3c3d7e0.png", name: "Ripplefold Pendants End Cap / 蛇形帘装饰尾塞", desc: "White Plastic end cap with rings", price: 0.45 },
  { img: "/images/rod-accessories/5e5e9fdf988137043600b115fb0f51a8.png", name: "Smart Klick Wall Bracket 7.5cm / 金属墙码支架 7.5cm", desc: "White Steel wall bracket", price: 2.20 },
  { img: "/images/rod-accessories/6b1eb8f52b6366c3b4283d1433acbdbd.png", name: "Smart Klick Wall Bracket 10cm / 金属墙码支架 10cm", desc: "White Steel wall bracket", price: 2.90 },
  { img: "/images/rod-accessories/6c8b2bed4557497e67322ac7c52a3757.png", name: "Smart Klick Wall Bracket 15.0cm / 金属墙码支架 15cm", desc: "White Steel wall bracket", price: 4.50 },
  { img: "/images/rod-accessories/6d3c4dbe830c818b6721c2ceaf76a922.png", name: "KS/DS Steel Splice / 轨道连接插芯", desc: "White Steel connection pin", price: 1.90 },
  { img: "/images/rod-accessories/8612c15592dfee64fc429484fc6b26bc.png", name: "KS/DS Aluminum Splice / 铝质轨道连接件", desc: "White Aluminum splice", price: 3.80 },
  { img: "/images/rod-accessories/89c874713addc395ba6977e4fb6a12fb.png", name: "Ceiling Bracket / 轨道吸顶安装码", desc: "White Steel ceiling mount", price: 0.38 },
  { img: "/images/rod-accessories/a41f868519ec943f5a9bd2633f57de09.png", name: "Heavy Duty Wall Bracket 7.5cm / 重型铝合金墙码 7.5cm", desc: "White Aluminum bracket", price: 6.50 },
  { img: "/images/rod-accessories/b400d46bad1bcd6969478c98f5a0240f.png", name: "End Cap with Friction Carrier / 阻尼尾塞锁", desc: "White Plastic with drapery pin lock", price: 0.45 },
  { img: "/images/rod-accessories/b44aa962b55c78281a4eb25016d84330.png", name: "Heavy Duty Double Wall Bracket 15.0cm / 重型双轨墙码 15cm", desc: "White Aluminum double bracket", price: 9.80 },
  { img: "/images/rod-accessories/c3d5aa3212f2c5030b3bc973a5c165e2.png", name: "Exposed Baton Master Overlap Right / 右侧交叉手臂主滑轮", desc: "Plastic+Steel heavy duty master", price: 4.80 },
  { img: "/images/rod-accessories/e3d9220c19057b7d7434a58b33a17039.png", name: "Acrylic Baton 48\" / 亚克力水晶拉条 48寸", desc: "Clear Acrylic wand", price: 7.80 },
  { img: "/images/rod-accessories/e613b491269743b77737fb6448fe6f9a.png", name: "Acrylic Baton 60\" / 亚克力水晶拉条 60寸", desc: "Clear Acrylic wand", price: 9.50 },
  { img: "/images/rod-accessories/ebe001163e6144a0c1dcd05226db5e6e.png", name: "16mm Ball-bearing Carrier / 滚珠轴承静音滑轮", desc: "White Plastic heavy duty runner", price: 0.36 },
  { img: "/images/rod-accessories/f45c98059281509742e39369188de62e.png", name: "Round Stop Carrier / 锁紧定位滑轮", desc: "White Plastic glider stop", price: 0.15 },
  { img: "/images/rod-accessories/fdab21972fc0dac7df31e355575bb55f.png", name: "Glider with Stainless Hook / 带不锈钢钩静音滑块", desc: "White Plastic with S.S hook", price: 0.19 },
  { img: "/images/rod-accessories/custom-rod.png", name: "Drapery Custom Rod (per meter) / 高级定制窗帘杆/轨道", desc: "Per meter customized track profile", price: 28.00 },
];

export interface RodGenerationInputItem {
  room_label?: string;
  category?: string;
  fabric_code?: string;
  width_in: number;
  qty?: number;
  control_type?: string;
  include_rod?: boolean;
  is_double?: boolean;
  is_pair_draw?: boolean;
  header_style?: "standard" | "crossover_snake";
  crossover_overlap_in?: number;
  pendant_spacing_in?: number;
}

export interface RodAccessoryBomRow {
  key: string;
  nameZh: string;
  nameEn: string;
  spec: string;
  qty: number;
  unit: string;
  note: string;
  img: string;
}

export interface ConsolidatedRodAccessories {
  totalRods: number;
  endCaps: number;
  singleBrackets: number;
  doubleBrackets: number;
  runners: number;
  batons: number;
  splices: number;
  rows: RodAccessoryBomRow[];
}

export function isRodOrTrackCode(fabricCode?: string, category?: string): boolean {
  const code = String(fabricCode ?? "").toUpperCase();
  const cat = String(category ?? "").toLowerCase();
  return cat === "track" || cat === "rod" || code.startsWith("ROD-") || code.startsWith("TRK-");
}

/**
 * Exact automatic curtain rod accessories generator ported from SSD braun-calculator/app.js.
 *
 * Rules per rod:
 * - End Caps: 2 per rod
 * - Brackets: <=48" -> 2, <=110" -> 3, <=150" -> 5, >150" -> 7 (routed to Single or Double brackets)
 * - Runners:
 *   - crossover_snake (Ripplefold): ceil(((width/2 - overlap) / spacing) / 2) * 2 * 2
 *   - standard: ceil(width / 4.5)
 * - Baton Wands: 2 for pair/center-open draw, 1 for single/one-way draw (0 if motorized)
 * - Splice Joiners: >96" & <=192" -> 1, >192" -> 2
 */
export function generateRodAccessories(
  items: readonly RodGenerationInputItem[],
): ConsolidatedRodAccessories {
  let totalRods = 0;
  let endCaps = 0;
  let singleBrackets = 0;
  let doubleBrackets = 0;
  let runners = 0;
  let batons = 0;
  let splices = 0;

  for (const item of items) {
    const widthVal = Number(item.width_in) || 0;
    const itemQty = Math.max(1, Math.floor(Number(item.qty) || 1));
    if (widthVal <= 0) continue;

    const code = String(item.fabric_code ?? "").toUpperCase();
    const control = String(item.control_type ?? "").toLowerCase();
    const isStandaloneRod = isRodOrTrackCode(item.fabric_code, item.category);
    const isDraperyWithRod =
      String(item.category ?? "").toLowerCase() === "drapery" && item.include_rod !== false;

    if (!isStandaloneRod && !isDraperyWithRod) continue;

    const isDouble =
      item.is_double === true ||
      code.includes("DOUBLE") ||
      control.includes("double") ||
      control.includes("双轨");
    const isMotorized = control.includes("motor") || control.includes("电动") || code.includes("MOTOR");
    const isPairDraw =
      item.is_pair_draw !== undefined
        ? item.is_pair_draw
        : !control.includes("single") && !control.includes("单开");

    const rodMultiplier = isDouble ? 2 : 1;
    totalRods += itemQty * rodMultiplier;
    endCaps += 2 * itemQty * rodMultiplier;

    let br = 2;
    if (widthVal <= 48) br = 2;
    else if (widthVal <= 110) br = 3;
    else if (widthVal <= 150) br = 5;
    else br = 7;

    if (isDouble) {
      doubleBrackets += br * itemQty;
    } else {
      singleBrackets += br * itemQty;
    }

    let rn = 0;
    if (item.header_style === "crossover_snake") {
      const overlap = Number(item.crossover_overlap_in) || 3.5;
      const spacing = Number(item.pendant_spacing_in) || 2.125;
      const theoretical = Math.max(2, (widthVal / 2 - overlap) / spacing);
      const actual = Math.ceil(theoretical / 2) * 2;
      rn = actual * 2;
    } else {
      rn = Math.ceil(widthVal / 4.5);
    }
    runners += rn * itemQty * rodMultiplier;

    if (!isMotorized) {
      batons += (isPairDraw ? 2 : 1) * itemQty * rodMultiplier;
    }

    let sp = 0;
    if (widthVal > 96 && widthVal <= 192) sp = 1;
    else if (widthVal > 192) sp = 2;
    splices += sp * itemQty * rodMultiplier;
  }

  const rows: RodAccessoryBomRow[] = [];
  if (totalRods > 0) {
    rows.push({
      key: "main_rod",
      nameZh: "窗帘轨主杆",
      nameEn: "Track Main Rod",
      spec: "AriA 28mm H-Track System",
      qty: totalRods,
      unit: "根",
      note: "按对应窗位切长尺寸切割",
      img: "/images/rod-accessories/custom-rod.png",
    });
    rows.push({
      key: "end_caps",
      nameZh: "轨道装饰堵头",
      nameEn: "Finial End Caps",
      spec: "Standard End Cap",
      qty: endCaps,
      unit: "个",
      note: "每根主杆配 2 个",
      img: "/images/rod-accessories/543f2f999a94dd2956ee4d5dc3c3d7e0.png",
    });
    if (singleBrackets > 0) {
      rows.push({
        key: "single_brackets",
        nameZh: "单轨墙壁支架",
        nameEn: "Single Wall Brackets",
        spec: "Wall Mount Single (7.5–10cm)",
        qty: singleBrackets,
        unit: "个",
        note: "≤48\"配2 / ≤110\"配3 / ≤150\"配5 / >150\"配7",
        img: "/images/rod-accessories/3e4db83c9edc8ca59d20d6ecdca152d5.png",
      });
    }
    if (doubleBrackets > 0) {
      rows.push({
        key: "double_brackets",
        nameZh: "双轨多功能支架",
        nameEn: "Double Wall Brackets (Shared)",
        spec: "Heavy Duty Double Wall 15cm",
        qty: doubleBrackets,
        unit: "个",
        note: "双轨共用墙码托架",
        img: "/images/rod-accessories/b44aa962b55c78281a4eb25016d84330.png",
      });
    }
    rows.push({
      key: "runners",
      nameZh: "重载静音滑轮/吊环",
      nameEn: "Heavy-Duty Runners / Carriers",
      spec: "16mm Ball-Bearing Carrier",
      qty: runners,
      unit: "个",
      note: "按宽/4.5或蛇形帘间距自动算量",
      img: "/images/rod-accessories/ebe001163e6144a0c1dcd05226db5e6e.png",
    });
    if (batons > 0) {
      rows.push({
        key: "batons",
        nameZh: "防静电手拉杆",
        nameEn: "Acrylic Baton Wands",
        spec: "Clear Acrylic Baton 48\"/60\"",
        qty: batons,
        unit: "根",
        note: "对开配2根 / 单开配1根（电动免配）",
        img: "/images/rod-accessories/e3d9220c19057b7d7434a58b33a17039.png",
      });
    }
    if (splices > 0) {
      rows.push({
        key: "splices",
        nameZh: "超长轨道连接驳器",
        nameEn: "Internal Splice Joiners",
        spec: "KS/DS Aluminum Splice",
        qty: splices,
        unit: "个",
        note: ">96\"配1个 / >192\"配2个",
        img: "/images/rod-accessories/8612c15592dfee64fc429484fc6b26bc.png",
      });
    }
  }

  return {
    totalRods,
    endCaps,
    singleBrackets,
    doubleBrackets,
    runners,
    batons,
    splices,
    rows,
  };
}
