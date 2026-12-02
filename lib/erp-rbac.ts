import type { ErpRole } from "../db/erp-core-schema.ts";

export type { ErpRole };

export interface ErpAuthUser {
  id: number;
  email: string;
  role: ErpRole;
  company_name?: string;
  linked_entity_id: number | null;
}

/**
 * Restricted financial/cost field keys stripped from every non-admin response.
 * Covers both snake_case (API/DB) and camelCase (Drizzle/TS) forms.
 */
export const RESTRICTED_COST_FIELDS = new Set<string>([
  "cost_price_rmb",
  "costPriceRmb",
  "item_cost_rmb",
  "itemCostRmb",
  "total_cost_rmb",
  "totalCostRmb",
  "factory_payable_rmb",
  "factoryPayableRmb",
  "factory_payable_amount",
  "factoryPayableAmount",
  "shipping_fee",
  "shippingFee",
  "profit_margin",
  "profitMargin",
]);

/**
 * Maps legacy/v4 portal roles (owner, sales, installer, etc.) into the 5 strict ERP roles.
 */
export function normalizeErpRole(rawRole: string | null | undefined): ErpRole {
  const r = String(rawRole ?? "").trim().toLowerCase();
  if (r === "admin" || r === "owner") return "admin";
  if (r === "staff" || r === "sales" || r === "installer" || r === "warehouse" || r === "ops") return "staff";
  if (r === "factory") return "factory";
  if (r === "logistics") return "logistics";
  return "customer";
}

/**
 * Unified login routing destination by role.
 */
export function getUnifiedLoginRoute(role: ErpRole): string {
  switch (role) {
    case "admin":
      return "/erp";
    case "staff":
      return "/erp";
    case "customer":
      return "/portal";
    case "factory":
      return "/factory-work-orders";
    case "logistics":
      return "/logistics";
  }
}

export function isAdmin(user: Pick<ErpAuthUser, "role"> | null | undefined): boolean {
  return Boolean(user && user.role === "admin");
}

export function canCreateOrders(user: Pick<ErpAuthUser, "role"> | null | undefined): boolean {
  return Boolean(user && (user.role === "admin" || user.role === "staff" || user.role === "customer"));
}

/**
 * STRICT: Non-admin users (including staff) can NEVER manually edit discounts or totals.
 */
export function canManuallyEditDiscountsOrTotals(
  user: Pick<ErpAuthUser, "role"> | null | undefined,
): boolean {
  return isAdmin(user);
}

export function canAccessOrder(
  user: ErpAuthUser | null | undefined,
  order: { customer_id?: number; customerId?: number },
): boolean {
  if (!user) return false;
  if (user.role === "admin" || user.role === "staff") return true;
  if (user.role === "customer") {
    const orderCustomerId = order.customer_id ?? order.customerId;
    return orderCustomerId !== undefined && (orderCustomerId === user.id || orderCustomerId === user.linked_entity_id);
  }
  return false;
}

/**
 * Factory users can ONLY view & update Purchase Orders matching their linked_entity_id.
 */
export function canAccessFactoryPo(
  user: ErpAuthUser | null | undefined,
  po: { factory_id?: number; factoryId?: number },
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role === "factory") {
    const poFactoryId = po.factory_id ?? po.factoryId;
    return user.linked_entity_id !== null && poFactoryId === user.linked_entity_id;
  }
  return false;
}

/**
 * Logistics users can ONLY view & update shipments matching their linked_entity_id.
 */
export function canAccessLogisticsShipment(
  user: ErpAuthUser | null | undefined,
  shipment: { logistics_id?: number; logisticsId?: number },
): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.role === "logistics") {
    const shipmentLogisticsId = shipment.logistics_id ?? shipment.logisticsId;
    return user.linked_entity_id !== null && shipmentLogisticsId === user.linked_entity_id;
  }
  return false;
}

/**
 * Serialization middleware utility:
 * Deeply strips all cost/payable/shipping_fee fields whenever user.role !== "admin".
 */
export function stripRestrictedCostFields<T>(
  payload: T,
  user: Pick<ErpAuthUser, "role"> | null | undefined,
): T {
  if (isAdmin(user)) {
    return payload;
  }
  return redactValue(payload) as T;
}

function redactValue(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (value instanceof Date) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item));
  }
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (RESTRICTED_COST_FIELDS.has(key)) {
      continue;
    }
    result[key] = redactValue(val);
  }
  return result;
}

/**
 * Middleware helper for API route responses:
 * Serializes JSON after stripping restricted cost fields for non-admin callers.
 */
export function createSecureJsonResponse(
  payload: unknown,
  user: Pick<ErpAuthUser, "role"> | null | undefined,
  init?: ResponseInit,
): Response {
  const sanitized = stripRestrictedCostFields(payload, user);
  const headers = new Headers(init?.headers);
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json; charset=utf-8");
  }
  return new Response(JSON.stringify(sanitized), {
    ...init,
    headers,
  });
}

/**
 * Route-level RBAC middleware wrapper that enforces authentication, optional allowed roles,
 * and automatic response cost-field stripping for non-admin users.
 */
export function withRbacGuard<TArgs extends unknown[]>(options: {
  resolveUser: (...args: TArgs) => Promise<ErpAuthUser | null>;
  allowedRoles?: readonly ErpRole[];
  handler: (user: ErpAuthUser, ...args: TArgs) => Promise<{ status?: number; body: unknown } | Response>;
}) {
  return async (...args: TArgs): Promise<Response> => {
    const user = await options.resolveUser(...args);
    if (!user) {
      return createSecureJsonResponse({ error: "Authentication required" }, null, { status: 401 });
    }
    if (options.allowedRoles && !options.allowedRoles.includes(user.role)) {
      return createSecureJsonResponse({ error: "Forbidden: insufficient role permissions" }, user, {
        status: 403,
      });
    }
    const result = await options.handler(user, ...args);
    if (result instanceof Response) {
      if (isAdmin(user)) return result;
      const contentType = result.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) return result;
      const cloned = await result.clone().json().catch(() => null);
      if (cloned === null) return result;
      return createSecureJsonResponse(cloned, user, {
        status: result.status,
        statusText: result.statusText,
        headers: result.headers,
      });
    }
    return createSecureJsonResponse(result.body, user, { status: result.status ?? 200 });
  };
}
