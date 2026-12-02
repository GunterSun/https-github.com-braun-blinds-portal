import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pricingRules, users } from "@/db/erp-core-schema";
import { customers } from "@/db/schema";
import { normalizeErpRole, type ErpAuthUser } from "@/lib/erp-rbac";
import { DEFAULT_PRICING_RULES, type PricingRuleRecord } from "@/lib/pricing-engine";
import { getCurrentAppUser } from "@/lib/v4-auth";

export async function resolveErpAuthUser(): Promise<ErpAuthUser | null> {
  const appUser = await getCurrentAppUser();
  if (!appUser) return null;

  const role = normalizeErpRole(appUser.role);
  let linkedEntityId: number | null = appUser.customerId ?? null;

  try {
    const db = getDb();
    const coreUser = (
      await db
        .select({ linkedEntityId: users.linkedEntityId, role: users.role })
        .from(users)
        .where(eq(users.email, appUser.email))
        .limit(1)
    )[0];
    if (coreUser) {
      linkedEntityId = coreUser.linkedEntityId ?? linkedEntityId;
    }
  } catch {
    // Fallback if core users table is not yet populated
  }

  return {
    id: appUser.id,
    email: appUser.email,
    role,
    company_name: appUser.displayName,
    linked_entity_id: linkedEntityId,
  };
}

export async function loadServerPricingRules(): Promise<PricingRuleRecord[]> {
  try {
    const db = getDb();
    const rows = await db.select().from(pricingRules).limit(500);
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: r.id,
        category: r.category,
        fabric_code: r.fabricCode,
        unit_price_usd: r.unitPriceUsd,
        cost_price_rmb: r.costPriceRmb,
        min_sqft: r.minSqft,
      }));
    }
  } catch {
    // Fall back to default catalog rules if table is empty or unmigrated
  }
  return [...DEFAULT_PRICING_RULES];
}

/**
 * Resolves the locked tier discount_rate strictly from server-side DB records.
 * Never reads discount_rate from client request payloads.
 */
export async function resolveLockedCustomerDiscountRate(customerId: number | null | undefined): Promise<number> {
  if (!customerId || !Number.isInteger(customerId) || customerId <= 0) {
    return 0;
  }
  const db = getDb();

  try {
    const coreUser = (
      await db
        .select({ discountRate: users.discountRate })
        .from(users)
        .where(eq(users.id, customerId))
        .limit(1)
    )[0];
    if (coreUser && Number.isFinite(coreUser.discountRate) && coreUser.discountRate >= 0 && coreUser.discountRate < 1) {
      return coreUser.discountRate;
    }
  } catch {
    // Ignore and check legacy customers table
  }

  try {
    const customer = (
      await db
        .select({ discountPercent: customers.discountPercent })
        .from(customers)
        .where(eq(customers.id, customerId))
        .limit(1)
    )[0];
    if (customer && Number.isFinite(customer.discountPercent) && customer.discountPercent > 0) {
      return Math.min(0.99, Math.max(0, customer.discountPercent / 100));
    }
  } catch {
    // Default 0
  }

  return 0;
}
