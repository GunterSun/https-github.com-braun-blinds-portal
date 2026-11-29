export const USER_ROLES = ["owner", "sales", "factory", "logistics", "installer", "customer"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type Permission =
  | "users.manage"
  | "customers.view"
  | "customers.manage"
  | "orders.view.all"
  | "orders.view.assigned"
  | "orders.create"
  | "orders.edit"
  | "orders.confirm"
  | "pricing.view.wholesale"
  | "measure.access"
  | "catalog.manage"
  | "factory.update"
  | "installation.update"
  | "shipping.manage"
  | "payments.manage"
  | "finance.view"
  | "reports.view";

export type GrantablePermissionSpec = {
  key: Permission;
  zh: string;
  en: string;
  descZh: string;
  descEn: string;
};

export const GRANTABLE_PERMISSIONS: readonly GrantablePermissionSpec[] = [
  {
    key: "orders.view.all",
    zh: "查看全部订单",
    en: "View All Orders",
    descZh: "可查看公司所有订单（不勾则仅看分配给他的订单）",
    descEn: "View all company orders (otherwise assigned only)",
  },
  {
    key: "orders.create",
    zh: "新建订单",
    en: "Create Orders",
    descZh: "可创建新正式订单并添加窗位",
    descEn: "Create new orders & add windows",
  },
  {
    key: "orders.edit",
    zh: "编辑订单与窗位",
    en: "Edit Orders & Items",
    descZh: "可修改订单状态、增删改窗位规格",
    descEn: "Edit order details, stages & window items",
  },
  {
    key: "customers.manage",
    zh: "管理客户档案",
    en: "Manage Customers",
    descZh: "可查看、新建与编辑客户资料",
    descEn: "View, create & edit customer CRM profiles",
  },
  {
    key: "pricing.view.wholesale",
    zh: "查看报价与价格",
    en: "View Pricing & Totals",
    descZh: "可查看订单总额、批发价与客户报价（不勾则隐藏金额）",
    descEn: "See order totals, wholesale & retail prices",
  },
  {
    key: "measure.access",
    zh: "现场测量与设计",
    en: "Measure & Design",
    descZh: "可使用智能测量、拍照测量、房间草图与设计中心",
    descEn: "Use Smart Measure, Photo Measure, Sketch & Design Studio",
  },
  {
    key: "factory.update",
    zh: "合作工厂与加工图",
    en: "Factories & Drawings",
    descZh: "可查看/新建工厂档案、拆单生产与双语加工图",
    descEn: "Manage factory profiles, dispatches & manufacturing drawings",
  },
  {
    key: "shipping.manage",
    zh: "中国/美国物流追踪",
    en: "China & US Logistics",
    descZh: "可管理中国/美国物流公司、录入多票运单与仓库自提",
    descEn: "Manage China/US carriers, tracking numbers & warehouse pickup",
  },
  {
    key: "installation.update",
    zh: "安装排期与售后",
    en: "Install & Aftercare",
    descZh: "可查看安装排期、今日施工任务、完工拍照与售后工单",
    descEn: "Manage installation schedules, field tasks & warranty cases",
  },
  {
    key: "payments.manage",
    zh: "登记收款与账单",
    en: "Payments & Billing",
    descZh: "可签发正式账单、录入 Zelle/支票收款",
    descEn: "Issue invoices & post Zelle/Check/Wire payments",
  },
  {
    key: "finance.view",
    zh: "财务成本与毛利",
    en: "Finance, Costs & Margins",
    descZh: "可查看工厂出厂成本、运费关税、毛利台账与记账",
    descEn: "View factory/freight costs, margins & bookkeeping",
  },
  {
    key: "catalog.manage",
    zh: "产品/面料/五金库",
    en: "Catalog, Fabrics & Hardware",
    descZh: "可查看与编辑产品目录、面料色卡与五金电机库",
    descEn: "Manage product catalog, fabrics & hardware library",
  },
];

const ALL_VALID_PERMISSIONS = new Set<string>([
  "users.manage",
  "customers.view",
  "customers.manage",
  "orders.view.all",
  "orders.view.assigned",
  "orders.create",
  "orders.edit",
  "orders.confirm",
  "pricing.view.wholesale",
  "measure.access",
  "catalog.manage",
  "factory.update",
  "installation.update",
  "shipping.manage",
  "payments.manage",
  "finance.view",
  "reports.view",
]);

const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  owner: [
    "users.manage",
    "customers.view",
    "customers.manage",
    "orders.view.all",
    "orders.view.assigned",
    "orders.create",
    "orders.edit",
    "orders.confirm",
    "pricing.view.wholesale",
    "measure.access",
    "catalog.manage",
    "factory.update",
    "installation.update",
    "shipping.manage",
    "payments.manage",
    "finance.view",
    "reports.view",
  ],
  sales: [
    "customers.view",
    "customers.manage",
    "orders.view.assigned",
    "orders.create",
    "orders.edit",
    "orders.confirm",
    "pricing.view.wholesale",
    "measure.access",
    "shipping.manage",
  ],
  factory: ["orders.view.assigned", "factory.update", "shipping.manage"],
  logistics: ["orders.view.assigned", "shipping.manage"],
  installer: ["orders.view.assigned", "measure.access", "installation.update"],
  customer: ["orders.view.assigned", "pricing.view.wholesale"],
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && USER_ROLES.includes(value as UserRole);
}

export function defaultGrantablePermissionsForRole(role: UserRole): Permission[] {
  const grantableKeys = new Set<Permission>(GRANTABLE_PERMISSIONS.map((p) => p.key));
  return ROLE_PERMISSIONS[role].filter((p) => grantableKeys.has(p));
}

export function parseCustomPermissions(raw?: string | null): Permission[] | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is Permission => typeof item === "string" && ALL_VALID_PERMISSIONS.has(item));
  } catch {
    return null;
  }
}

export function resolveUserPermissions(role: UserRole, customPermissionsJson?: string | null): Permission[] {
  if (role === "owner") return [...ROLE_PERMISSIONS.owner];
  const custom = parseCustomPermissions(customPermissionsJson);
  if (custom !== null) {
    const set = new Set<Permission>(custom);
    // Keep assigned-order viewing baseline if any order/install/factory/shipping access is granted
    if (
      set.has("orders.view.all") ||
      set.has("orders.edit") ||
      set.has("factory.update") ||
      set.has("shipping.manage") ||
      set.has("installation.update")
    ) {
      set.add("orders.view.assigned");
    }
    if (set.has("customers.manage")) {
      set.add("customers.view");
    }
    return Array.from(set);
  }
  return [...ROLE_PERMISSIONS[role]];
}

export function hasPermission(role: UserRole, permission: Permission) {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function userHasPermission(
  user: { role: UserRole; permissions?: readonly Permission[] } | null | undefined,
  permission: Permission,
): boolean {
  if (!user) return false;
  if (user.role === "owner") return true;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permission);
  }
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

export function canViewEveryOrder(role: UserRole, permissions?: readonly Permission[]) {
  if (role === "owner") return true;
  if (Array.isArray(permissions)) return permissions.includes("orders.view.all");
  return hasPermission(role, "orders.view.all");
}

export function canAccessOrder(input: {
  role: UserRole;
  userId: number;
  permissions?: readonly Permission[];
  assignedUserIds: readonly number[];
  customerUserId?: number | null;
}) {
  if (canViewEveryOrder(input.role, input.permissions)) return true;
  if (input.customerUserId === input.userId) return true;
  return input.assignedUserIds.includes(input.userId);
}

export function visibleNavigation(role: UserRole, permissions?: readonly Permission[]) {
  if (role === "owner") {
    return [
      "dashboard",
      "orders",
      "customers",
      "quotes",
      "invoices",
      "factories",
      "shipping",
      "installation",
      "finance",
      "reports",
      "resources",
      "users",
      "settings",
    ];
  }
  const perms = new Set<Permission>(permissions ?? ROLE_PERMISSIONS[role]);
  const nav = new Set<string>(["dashboard"]);
  if (perms.has("orders.view.all") || perms.has("orders.view.assigned") || perms.has("orders.create") || perms.has("orders.edit")) {
    nav.add("orders");
  }
  if (perms.has("customers.manage") || perms.has("customers.view")) nav.add("customers");
  if (perms.has("pricing.view.wholesale")) nav.add("quotes");
  if (perms.has("payments.manage")) nav.add("invoices");
  if (perms.has("factory.update")) {
    nav.add("factories");
    nav.add("factory-orders");
  }
  if (perms.has("shipping.manage")) nav.add("shipping");
  if (perms.has("installation.update")) nav.add("installation");
  if (perms.has("finance.view")) {
    nav.add("finance");
    nav.add("reports");
  }
  if (perms.has("catalog.manage")) nav.add("resources");
  return Array.from(nav);
}
