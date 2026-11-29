export type UnifiedModule = {
  key: string;
  zh: string;
  en: string;
  descriptionZh: string;
  descriptionEn: string;
  href: string;
  roles: Array<"owner" | "sales" | "factory" | "installer" | "customer">;
  status: "available" | "migrating" | "planned";
};

export const UNIFIED_MODULES: UnifiedModule[] = [
  // 1. Core Entry Portals (4)
  {
    key: "erp-hub",
    zh: "5 大极简 ERP 主工作台",
    en: "5-Module Staff ERP",
    descriptionZh: "老板与员工日常主控台：今日待办、零售/批发订单与客户 CRM、产品价格、工厂/物流/安装、财务毛利与老板权限授权。",
    descriptionEn: "Primary staff hub: Today KPIs, Retail/Wholesale Orders & CRM, Pricing, Supply & Field, Finance & Owner Access Control.",
    href: "/erp",
    roles: ["owner", "sales", "factory", "installer"],
    status: "available",
  },
  {
    key: "trade-portal",
    zh: "B2B 批发极速批单门户",
    en: "B2B Trade Wholesale Portal",
    descriptionZh: "微信/短信一键粘贴建单、批发折扣与加州免税开关、客户签字确认、2026 Excel 导出与对外报价 PDF。",
    descriptionEn: "Smart Paste grid ordering, wholesale tiers & CA tax-exempt toggle, customer e-signature, 2026 CSV & white-label Proposal PDF.",
    href: "/trade",
    roles: ["owner", "sales", "customer"],
    status: "available",
  },
  {
    key: "public-storefront",
    zh: "美式公开官网与在线选品",
    en: "Public Storefront & Builder",
    descriptionZh: "窗帘品类实景展区、在线自助配单、免费色卡申领与南加州预约上门测量。",
    descriptionEn: "Real-photo collections, custom window builder, free swatch kit & SoCal measure booking.",
    href: "/",
    roles: ["owner", "sales", "factory", "installer", "customer"],
    status: "available",
  },
  {
    key: "customer-portal",
    zh: "客户查单、签字与售后门户",
    en: "Client Order & Care Portal",
    descriptionZh: "客户专属一站式入口：项目进度条、报价/Invoice 签署、在线付款、物流自提与质保售后。",
    descriptionEn: "All-in-one client portal: order timeline, quote/invoice signing, billing, delivery tracking & warranty care.",
    href: "/customer-portal",
    roles: ["owner", "customer"],
    status: "available",
  },

  // 2. Orders, Invoices & Catalog (3)
  {
    key: "invoice-signatures",
    zh: "零售/批发 Invoice 与客户签名",
    en: "Retail & Wholesale Invoices & E-Sign",
    descriptionZh: "统一管理全部零售（SO）与批发（WH）订单账单，一键发起客户电子签名链接、查看签字存证与复制付款链接。",
    descriptionEn: "Manage all retail (SO) & wholesale (WH) invoices, send e-signature links, verify signatures & share payment links.",
    href: "/invoices",
    roles: ["owner", "sales"],
    status: "available",
  },
  {
    key: "calculators",
    zh: "产品与 Z 系列报价计算器",
    en: "Pricing & Z-Series Calculators",
    descriptionZh: "Braun 窗帘算价、Jin/CWF 与 Z 系列 800 规格 1/16 英寸精准价格表统一入口。",
    descriptionEn: "Unified access to Braun Complete, Jin/CWF & Z-Series 800-SKU 1/16-inch pricing calculators.",
    href: "/calculators",
    roles: ["owner", "sales", "customer"],
    status: "available",
  },
  {
    key: "cornice-studio",
    zh: "软包窗帘盒出图与下单中心",
    en: "Upholstered Cornice Studio",
    descriptionZh: "7 款官方软包窗帘盒参数化正视/侧剖出图、内净深/拼接/用布算料、工厂加工单与一键写入云端 ERP 订单。",
    descriptionEn: "7 cornice profiles with live CAD front/side drawings, splice/clearance/yardage math, factory PO & direct ERP order sync.",
    href: "/cornice",
    roles: ["owner", "sales", "factory", "customer"],
    status: "available",
  },
  {
    key: "resources",
    zh: "产品、面料与五金主库",
    en: "Catalog, Fabrics & Hardware",
    descriptionZh: "统一管理产品目录、110+ 实拍面料色卡与 AOK/NOVO 电机轨道五金参数。",
    descriptionEn: "Unified product catalog, visual fabric swatches & AOK/NOVO motor/track hardware specs.",
    href: "/catalog",
    roles: ["owner", "sales", "factory", "installer"],
    status: "available",
  },

  // 3. Measure, Supply Chain & Field (4)
  {
    key: "smart-measure",
    zh: "现场测量、拍照与设计中心",
    en: "Smart Measure & Design",
    descriptionZh: "三点精准测量、拍照画线、房间草图与测量 QA 检查，完成后直接流转建单。",
    descriptionEn: "Three-point measure, photo markup, room sketch & QA checks feeding directly into orders.",
    href: "/measure",
    roles: ["owner", "sales", "installer"],
    status: "available",
  },
  {
    key: "factories",
    zh: "合作工厂档案库",
    en: "Factory Master Directory",
    descriptionZh: "新建与维护布艺、卷帘、电机轨道、窗帘盒等合作工厂档案，支持一单分派多家工厂。",
    descriptionEn: "Manage fabric, shade, motor & cornice factory profiles for instant multi-factory order dispatch.",
    href: "/factories",
    roles: ["owner", "sales", "factory"],
    status: "available",
  },
  {
    key: "logistics-companies",
    zh: "中国/美国物流公司库",
    en: "China & US Logistics Directory",
    descriptionZh: "新建与管理中国货代、中美双清专线与美国本地快递/卡派公司，支持一单录入多票运单。",
    descriptionEn: "Manage China forwarders, cross-border DDP lines & US local carriers across multi-shipment orders.",
    href: "/logistics-companies",
    roles: ["owner", "sales", "factory"],
    status: "available",
  },
  {
    key: "installation",
    zh: "安装排期、施工与售后",
    en: "Installations & Aftercare",
    descriptionZh: "南加州安装师傅排期、今日施工任务、完工拍照证明与客户保修工单处理。",
    descriptionEn: "SoCal installer scheduling, field tasks, completion photo evidence & warranty service cases.",
    href: "/installations",
    roles: ["owner", "sales", "installer"],
    status: "available",
  },

  // 4. Finance & Data Tools (1)
  {
    key: "data-import",
    zh: "历史 Excel 数据导入",
    en: "Excel Data Import",
    descriptionZh: "老板专属：上传历史批发销售与汇总 Excel，预览校验后再写入云端 D1。",
    descriptionEn: "Owner only: import historical wholesale & summary Excel workbooks with validation preview.",
    href: "/data-import",
    roles: ["owner"],
    status: "available",
  },
  {
    key: "partner-portal",
    zh: "工厂与物流独立填报工作台",
    en: "Factory & Logistics Partner Portal",
    descriptionZh: "合作工厂填写单号/产品/货号/金额/货运方式，物流公司上传运单号与运费金额。",
    descriptionEn: "Factory & logistics partner login to submit order numbers, SKUs, tracking & freight amounts.",
    href: "/partner",
    roles: ["owner", "factory"],
    status: "available",
  },
  {
    key: "bots-hub",
    zh: "多渠道 Bot 部署中心",
    en: "Multi-Channel Bot Hub",
    descriptionZh: "老板专属：一键配置 Telegram、企业微信、WhatsApp 通知推送、指令查单与官网 AI 客服助手。",
    descriptionEn: "Owner only: configure Telegram, WeCom, WhatsApp notifications, command queries & Web AI Assistant.",
    href: "/bots",
    roles: ["owner"],
    status: "available",
  },
];
