import { desc } from "drizzle-orm";
import { NextRequest } from "next/server";
import { getDb } from "@/db";
import {
  erpOrderItems,
  erpOrders,
  factoryPos,
  logisticsShipments,
  paymentRecords,
} from "@/db/erp-core-schema";
import { factories, logisticsCompanies } from "@/db/order-logistics-schema";
import { createSecureJsonResponse, withRbacGuard } from "@/lib/erp-rbac";
import { resolveErpAuthUser } from "@/lib/erp-server-pricing";

const USD_CNY_RATE = 7.2;

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export const GET = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin"],
  handler: async (user) => {
    const db = getDb();
    const [orders, items, pos, shipments, payments, factoryRows, logisticsRows] = await Promise.all([
      db.select().from(erpOrders).orderBy(desc(erpOrders.id)).limit(200),
      db.select().from(erpOrderItems).limit(1000),
      db.select().from(factoryPos).orderBy(desc(factoryPos.id)).limit(500),
      db.select().from(logisticsShipments).orderBy(desc(logisticsShipments.id)).limit(500),
      db.select().from(paymentRecords).orderBy(desc(paymentRecords.id)).limit(1000),
      db.select({ id: factories.id, name: factories.name }).from(factories).limit(100).catch(() => []),
      db
        .select({ id: logisticsCompanies.id, name: logisticsCompanies.name })
        .from(logisticsCompanies)
        .limit(100)
        .catch(() => []),
    ]);

    const factoryNameMap = new Map<number, string>();
    for (const f of factoryRows) factoryNameMap.set(f.id, f.name);

    const logisticsNameMap = new Map<number, string>();
    for (const l of logisticsRows) logisticsNameMap.set(l.id, l.name);

    // 1. Factory Payables Summary grouped by factory_id
    const factoryMap = new Map<
      number,
      { factory_id: number; factory_name: string; po_count: number; total_payable_rmb: number; paid_rmb: number }
    >();
    for (const po of pos) {
      const entry = factoryMap.get(po.factoryId) || {
        factory_id: po.factoryId,
        factory_name: factoryNameMap.get(po.factoryId) || `Factory #${po.factoryId}`,
        po_count: 0,
        total_payable_rmb: 0,
        paid_rmb: 0,
      };
      entry.po_count += 1;
      entry.total_payable_rmb = round2(entry.total_payable_rmb + Number(po.factoryPayableRmb || 0));
      factoryMap.set(po.factoryId, entry);
    }
    for (const p of payments) {
      if (p.direction === "out_factory") {
        const entry = factoryMap.get(p.relatedId);
        if (entry) {
          entry.paid_rmb = round2(entry.paid_rmb + Number(p.amount || 0));
        }
      }
    }
    const factoryPayables = Array.from(factoryMap.values()).map((f) => ({
      ...f,
      balance_due_rmb: Math.max(0, round2(f.total_payable_rmb - f.paid_rmb)),
    }));

    // 2. Logistics Payables Summary grouped by logistics_id
    const logisticsMap = new Map<
      number,
      {
        logistics_id: number;
        provider_name: string;
        shipment_count: number;
        total_freight_usd: number;
        paid_usd: number;
      }
    >();
    for (const s of shipments) {
      const entry = logisticsMap.get(s.logisticsId) || {
        logistics_id: s.logisticsId,
        provider_name: logisticsNameMap.get(s.logisticsId) || `Logistics #${s.logisticsId}`,
        shipment_count: 0,
        total_freight_usd: 0,
        paid_usd: 0,
      };
      entry.shipment_count += 1;
      entry.total_freight_usd = round2(entry.total_freight_usd + Number(s.shippingFee || 0));
      logisticsMap.set(s.logisticsId, entry);
    }
    for (const p of payments) {
      if (p.direction === "out_logistics") {
        const entry = logisticsMap.get(p.relatedId);
        if (entry) {
          entry.paid_usd = round2(entry.paid_usd + Number(p.amount || 0));
        }
      }
    }
    const logisticsPayables = Array.from(logisticsMap.values()).map((l) => ({
      ...l,
      balance_due_usd: Math.max(0, round2(l.total_freight_usd - l.paid_usd)),
    }));

    // 3. Order Margin Overview
    const orderMargins = orders.map((o) => {
      const orderPos = pos.filter((p) => p.orderId === o.id);
      const orderItems = items.filter((it) => it.orderId === o.id);
      const orderShipments = shipments.filter((s) => s.orderId === o.id);

      const factoryCostRmb =
        orderPos.length > 0
          ? round2(orderPos.reduce((sum, p) => sum + Number(p.factoryPayableRmb || 0), 0))
          : round2(orderItems.reduce((sum, it) => sum + Number(it.itemCostRmb || 0), 0));
      const factoryCostUsd = round2(factoryCostRmb / USD_CNY_RATE);
      const freightCostUsd = round2(orderShipments.reduce((sum, s) => sum + Number(s.shippingFee || 0), 0));
      const revenueUsd = round2(Number(o.grandTotalUsd || 0));
      const netProfitUsd = round2(revenueUsd - factoryCostUsd - freightCostUsd);
      const marginPct = revenueUsd > 0 ? round2((netProfitUsd / revenueUsd) * 100) : 0;

      return {
        order_id: o.id,
        order_no: o.orderNo,
        overall_status: o.overallStatus,
        revenue_usd: revenueUsd,
        factory_cost_rmb: factoryCostRmb,
        factory_cost_usd: factoryCostUsd,
        freight_cost_usd: freightCostUsd,
        net_profit_usd: netProfitUsd,
        margin_pct: marginPct,
        created_at: o.createdAt,
      };
    });

    const totals = {
      fx_rate_usd_cny: USD_CNY_RATE,
      total_revenue_usd: round2(orderMargins.reduce((s, o) => s + o.revenue_usd, 0)),
      total_factory_payable_rmb: round2(factoryPayables.reduce((s, f) => s + f.total_payable_rmb, 0)),
      total_factory_balance_rmb: round2(factoryPayables.reduce((s, f) => s + f.balance_due_rmb, 0)),
      total_freight_usd: round2(logisticsPayables.reduce((s, l) => s + l.total_freight_usd, 0)),
      total_freight_balance_usd: round2(logisticsPayables.reduce((s, l) => s + l.balance_due_usd, 0)),
      total_net_profit_usd: round2(orderMargins.reduce((s, o) => s + o.net_profit_usd, 0)),
    };

    return createSecureJsonResponse(
      {
        totals,
        factory_payables: factoryPayables,
        logistics_payables: logisticsPayables,
        order_margins: orderMargins,
      },
      user,
      { status: 200 },
    );
  },
});

export const POST = withRbacGuard({
  resolveUser: () => resolveErpAuthUser(),
  allowedRoles: ["admin"],
  handler: async (user, request: NextRequest) => {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: "Invalid JSON body" } };
    }

    const direction = body.direction === "out_logistics" ? "out_logistics" : "out_factory";
    const relatedId = Number(body.related_id);
    const amount = Number(body.amount);
    if (!Number.isInteger(relatedId) || relatedId <= 0) {
      return { status: 400, body: { error: "Valid factory/logistics entity ID required" } };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: 400, body: { error: "Amount must be positive" } };
    }

    const currency = direction === "out_factory" ? "RMB" : "USD";
    const method = String(body.method || (direction === "out_factory" ? "rmb" : "wire")).slice(0, 40);

    const db = getDb();
    const [created] = await db
      .insert(paymentRecords)
      .values({
        direction,
        relatedId,
        amount: round2(amount),
        currency,
        method,
      })
      .returning();

    return createSecureJsonResponse({ payment: created }, user, { status: 201 });
  },
});
