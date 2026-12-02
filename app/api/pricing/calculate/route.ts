import { asc } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { factories } from "@/db/order-logistics-schema";
import { customers } from "@/db/schema";
import { canCreateOrders, createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import {
  loadServerPricingRules,
  resolveErpAuthUser,
  resolveLockedCustomerDiscountRate,
} from "@/lib/erp-server-pricing";
import { calculateLockedPricing, type PricingCalculationInput } from "@/lib/pricing-engine";

const FALLBACK_FACTORIES = [
  { id: 101, name: "Shenzhen SunShade Roller & Zebra Factory", factoryCode: "SZ-ROL" },
  { id: 102, name: "Hangzhou Luxury Drapery & Roman Atelier", factoryCode: "HZ-DRP" },
  { id: 103, name: "Foshan Smart Motor & Track Systems", factoryCode: "FS-TRK" },
];

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin", "staff", "customer"],
  handler: async (user) => {
    const rules = await loadServerPricingRules();
    let factoryList = FALLBACK_FACTORIES;
    let customerList: Array<{ id: number; name: string; company: string; email: string }> = [];

    try {
      const db = getDb();
      const [dbFactories, dbCustomers] = await Promise.all([
        db
          .select({ id: factories.id, name: factories.name, factoryCode: factories.factoryCode })
          .from(factories)
          .orderBy(asc(factories.id))
          .limit(100),
        user.role === "customer"
          ? Promise.resolve([])
          : db
              .select({
                id: customers.id,
                displayName: customers.displayName,
                companyName: customers.companyName,
                email: customers.email,
              })
              .from(customers)
              .orderBy(asc(customers.id))
              .limit(200),
      ]);
      if (dbFactories.length > 0) {
        factoryList = dbFactories;
      }
      customerList = dbCustomers.map((c) => ({
        id: c.id,
        name: c.displayName || c.companyName || c.email,
        company: c.companyName || "",
        email: c.email,
      }));
    } catch {
      // Use defaults if tables are unavailable
    }

    return createSecureJsonResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          company_name: user.company_name || "",
          linked_entity_id: user.linked_entity_id,
        },
        rules,
        factories: factoryList,
        customers: customerList,
      },
      user,
      { status: 200 },
    );
  },
});

export const POST = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin", "staff", "customer"],
  handler: async (user, request: NextRequest) => {
    if (!canCreateOrders(user)) {
      return { status: 403, body: { error: "Forbidden" } };
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: "Invalid JSON body" } };
    }

    const customerId =
      user.role === "customer"
        ? (user.linked_entity_id ?? user.id)
        : Number.isInteger(Number(body.customer_id)) && Number(body.customer_id) > 0
          ? Number(body.customer_id)
          : null;

    const [rules, lockedDiscountRate] = await Promise.all([
      loadServerPricingRules(),
      resolveLockedCustomerDiscountRate(customerId),
    ]);

    try {
      const calculation = calculateLockedPricing(
        {
          items: Array.isArray(body.items) ? (body.items as PricingCalculationInput["items"]) : [],
          payment_method: String(body.payment_method ?? "zelle"),
          tax_usd: body.tax_usd !== undefined ? Number(body.tax_usd) : 0,
          shipping_usd: body.shipping_usd !== undefined ? Number(body.shipping_usd) : 0,
        },
        rules,
        lockedDiscountRate,
      );

      return createSecureJsonResponse({ pricing: calculation }, user, { status: 200 });
    } catch (error) {
      return {
        status: 400,
        body: { error: error instanceof Error ? error.message : "Pricing calculation failed" },
      };
    }
  },
});
