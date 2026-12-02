import type { PaymentMethod, PricingCategory } from "../db/erp-core-schema.ts";

export const LOCKED_CC_SURCHARGE_RATE = 0.035;
export const LOCKED_MOTOR_PRICE_USD = 70;
export const LOCKED_REMOTE_PRICE_USD = 10;

export const ALLOWED_PAYMENT_METHODS = new Set<PaymentMethod>([
  "zelle",
  "check",
  "wire",
  "rmb",
  "credit_card",
]);

export interface PricingRuleRecord {
  id?: number;
  category: PricingCategory;
  fabric_code: string;
  unit_price_usd: number;
  cost_price_rmb: number;
  min_sqft: number;
}

export interface PricingItemInput {
  room_label?: string;
  category?: PricingCategory;
  fabric_code: string;
  width_in: number;
  height_in: number;
  control_type?: string;
  assigned_factory_id?: number | null;
  motor_qty?: number;
  remote_qty?: number;
  // Client may attempt to spoof these; they are strictly ignored by the engine.
  item_price_usd?: unknown;
  item_cost_rmb?: unknown;
  unit_price_usd?: unknown;
}

export interface PricingCalculationInput {
  items: PricingItemInput[];
  payment_method: PaymentMethod | string;
  tax_usd?: number;
  shipping_usd?: number;
  // Client may attempt to spoof these; they are strictly ignored by the engine.
  discount_rate?: unknown;
  cc_surcharge_rate?: unknown;
  cc_surcharge_amount?: unknown;
  subtotal_usd?: unknown;
  grand_total_usd?: unknown;
}

export interface CalculatedOrderItem {
  room_label: string;
  category: PricingCategory;
  fabric_code: string;
  width_in: number;
  height_in: number;
  billable_sqft: number;
  control_type: string;
  assigned_factory_id: number | null;
  motor_qty: number;
  remote_qty: number;
  motor_addon_usd: number;
  remote_addon_usd: number;
  unit_price_usd: number;
  item_price_usd: number;
  item_cost_rmb: number; // Stripped for non-admin by RBAC serializer
}

export interface CalculatedPricingResult {
  items: CalculatedOrderItem[];
  discount_rate: number;
  subtotal_usd: number;
  discount_amount_usd: number;
  subtotal_after_discount: number;
  tax_usd: number;
  shipping_usd: number;
  payment_method: PaymentMethod;
  cc_surcharge_rate: number;
  cc_surcharge_amount: number;
  grand_total_usd: number;
  total_cost_rmb: number; // Stripped for non-admin by RBAC serializer
}

export const DEFAULT_PRICING_RULES: readonly PricingRuleRecord[] = [
  { category: "Roller", fabric_code: "ROL-101", unit_price_usd: 14.5, cost_price_rmb: 28, min_sqft: 12 },
  { category: "Zebra", fabric_code: "ZEB-201", unit_price_usd: 18.0, cost_price_rmb: 36, min_sqft: 12 },
  { category: "Roman", fabric_code: "ROM-301", unit_price_usd: 26.0, cost_price_rmb: 58, min_sqft: 10 },
  { category: "Drapery", fabric_code: "DRP-401", unit_price_usd: 32.0, cost_price_rmb: 72, min_sqft: 15 },
  { category: "Track", fabric_code: "TRK-501", unit_price_usd: 16.0, cost_price_rmb: 35, min_sqft: 8 },
  // Standalone Curtain Rod / Traverse Track rules (unit_price_usd per linear inch)
  { category: "Track", fabric_code: "ROD-STD-SINGLE", unit_price_usd: 7.0, cost_price_rmb: 14, min_sqft: 36 },
  { category: "Track", fabric_code: "ROD-STD-DOUBLE", unit_price_usd: 14.0, cost_price_rmb: 28, min_sqft: 36 },
  { category: "Track", fabric_code: "ROD-MOTOR-TRACK", unit_price_usd: 20.0, cost_price_rmb: 40, min_sqft: 36 },
];

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function validatePaymentMethod(raw: unknown): PaymentMethod {
  const normalized = String(raw ?? "").trim().toLowerCase() as PaymentMethod;
  if (!ALLOWED_PAYMENT_METHODS.has(normalized)) {
    throw new Error(
      `Invalid payment_method "${String(raw ?? "")}". Expected one of: zelle, check, wire, rmb, credit_card`,
    );
  }
  return normalized;
}

export function normalizeServerDiscountRate(rate: number): number {
  if (!Number.isFinite(rate) || rate < 0 || rate >= 1) {
    throw new Error("Server discount_rate must be a finite number in [0, 1)");
  }
  return Math.round(rate * 10000) / 10000;
}

function parseNonNegativeMoney(value: unknown, fieldName: string): number {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
    throw new Error(`Invalid ${fieldName}: must be a non-negative number`);
  }
  return roundMoney(n);
}

function findRule(
  rules: readonly PricingRuleRecord[],
  fabricCode: string,
  category?: PricingCategory,
): PricingRuleRecord {
  const targetCode = String(fabricCode ?? "").trim().toUpperCase();
  if (!targetCode) {
    throw new Error("fabric_code is required for every order item");
  }
  const exact = rules.find(
    (r) =>
      r.fabric_code.toUpperCase() === targetCode &&
      (!category || r.category === category),
  );
  if (exact) return exact;
  const byFabric = rules.find((r) => r.fabric_code.toUpperCase() === targetCode);
  if (byFabric) return byFabric;
  throw new Error(`No pricing rule found for fabric_code "${targetCode}"`);
}

/**
 * Tamper-proof pricing calculation.
 *
 * Strictly ignores any client-sent discount_rate, cc_surcharge_rate, cc_surcharge_amount,
 * subtotal_usd, grand_total_usd, item_price_usd, or item_cost_rmb fields.
 * All totals are derived solely from server-side pricing_rules and locked tier discount_rate.
 */
export function calculateLockedPricing(
  input: PricingCalculationInput,
  pricingRules: readonly PricingRuleRecord[],
  lockedServerDiscountRate: number,
): CalculatedPricingResult {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("At least one order item is required");
  }

  const payment_method = validatePaymentMethod(input.payment_method);
  const discount_rate = normalizeServerDiscountRate(lockedServerDiscountRate);
  const tax_usd = parseNonNegativeMoney(input.tax_usd, "tax_usd");
  const shipping_usd = parseNonNegativeMoney(input.shipping_usd, "shipping_usd");

  const calculatedItems: CalculatedOrderItem[] = input.items.map((item, idx) => {
    const rule = findRule(pricingRules, item.fabric_code, item.category);
    const isLinearRod = rule.fabric_code.toUpperCase().startsWith("ROD-");

    const width_in = Number(item.width_in);
    const height_in = isLinearRod
      ? Math.max(1, Number(item.height_in) || 1)
      : Number(item.height_in);
    if (!Number.isFinite(width_in) || width_in <= 0 || width_in > 600) {
      throw new Error(`Item #${idx + 1}: invalid width_in`);
    }
    if (!Number.isFinite(height_in) || height_in <= 0 || height_in > 600) {
      throw new Error(`Item #${idx + 1}: invalid height_in`);
    }

    const rawUnits = isLinearRod ? width_in : (width_in * height_in) / 144;
    const billable_sqft = Math.round(Math.max(Number(rule.min_sqft) || 0, rawUnits) * 1000) / 1000;
    const motor_qty = Math.max(0, Math.min(100, Math.floor(Number(item.motor_qty) || 0)));
    const remote_qty = Math.max(0, Math.min(100, Math.floor(Number(item.remote_qty) || 0)));
    const motor_addon_usd = roundMoney(motor_qty * LOCKED_MOTOR_PRICE_USD);
    const remote_addon_usd = roundMoney(remote_qty * LOCKED_REMOTE_PRICE_USD);
    const item_price_usd = roundMoney(billable_sqft * rule.unit_price_usd + motor_addon_usd + remote_addon_usd);
    const item_cost_rmb = roundMoney(billable_sqft * rule.cost_price_rmb);

    return {
      room_label: String(item.room_label ?? "").trim().slice(0, 120),
      category: rule.category,
      fabric_code: rule.fabric_code,
      width_in,
      height_in,
      billable_sqft,
      control_type: String(item.control_type ?? "manual").trim().slice(0, 40) || "manual",
      assigned_factory_id:
        item.assigned_factory_id !== undefined && item.assigned_factory_id !== null
          ? Number(item.assigned_factory_id)
          : null,
      motor_qty,
      remote_qty,
      motor_addon_usd,
      remote_addon_usd,
      unit_price_usd: rule.unit_price_usd,
      item_price_usd,
      item_cost_rmb,
    };
  });

  const subtotal_usd = roundMoney(
    calculatedItems.reduce((sum, item) => sum + item.item_price_usd, 0),
  );
  const total_cost_rmb = roundMoney(
    calculatedItems.reduce((sum, item) => sum + item.item_cost_rmb, 0),
  );

  const discount_amount_usd = roundMoney(subtotal_usd * discount_rate);
  const subtotal_after_discount = roundMoney(subtotal_usd - discount_amount_usd);

  const cc_surcharge_rate = LOCKED_CC_SURCHARGE_RATE;
  const cc_surcharge_amount =
    payment_method === "credit_card"
      ? roundMoney((subtotal_after_discount + tax_usd + shipping_usd) * cc_surcharge_rate)
      : 0;

  const grand_total_usd = roundMoney(
    subtotal_after_discount + tax_usd + shipping_usd + cc_surcharge_amount,
  );

  return {
    items: calculatedItems,
    discount_rate,
    subtotal_usd,
    discount_amount_usd,
    subtotal_after_discount,
    tax_usd,
    shipping_usd,
    payment_method,
    cc_surcharge_rate,
    cc_surcharge_amount,
    grand_total_usd,
    total_cost_rmb,
  };
}
