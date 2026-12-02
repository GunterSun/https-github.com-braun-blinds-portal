import assert from "node:assert/strict";
import test from "node:test";
import {
  canAccessFactoryPo,
  canAccessLogisticsShipment,
  canAccessOrder,
  canManuallyEditDiscountsOrTotals,
  createSecureJsonResponse,
  getUnifiedLoginRoute,
  stripRestrictedCostFields,
  withRbacGuard,
} from "../lib/erp-rbac.ts";
import {
  calculateLockedPricing,
  DEFAULT_PRICING_RULES,
  LOCKED_CC_SURCHARGE_RATE,
} from "../lib/pricing-engine.ts";
import {
  computeCustomerProgress,
  deriveMasterOrderStatus,
} from "../lib/erp-portal-progress.ts";
import { generateRodAccessories, ROD_ACCESSORIES_CATALOG } from "../lib/rod-accessories-engine.ts";
import {
  calculateDualLayerRmbPerSqm,
  planZSeriesPackages,
  Z_SERIES_AOK_HARDWARE,
  Z_SERIES_PRODUCT_SPECS,
} from "../lib/z-series-rules-engine.ts";

const ADMIN_USER = { id: 1, email: "owner@braun.com", role: "admin", linked_entity_id: null };
const STAFF_USER = { id: 2, email: "sales@braun.com", role: "staff", linked_entity_id: null };
const CUSTOMER_USER = { id: 10, email: "dealer@client.com", role: "customer", linked_entity_id: 10 };
const FACTORY_A = { id: 20, email: "fa@china.cn", role: "factory", linked_entity_id: 101 };
const LOGISTICS_A = { id: 30, email: "ship@freight.com", role: "logistics", linked_entity_id: 201 };

test("RBAC serialization middleware strips all cost fields for every non-admin role", async () => {
  const sensitivePayload = {
    pricing_rule: {
      category: "Roller",
      fabric_code: "ROL-101",
      unit_price_usd: 14.5,
      cost_price_rmb: 28,
      min_sqft: 12,
    },
    order: {
      order_no: "BRN-20261201-ABC123",
      grand_total_usd: 500,
      total_cost_rmb: 920,
      items: [
        { fabric_code: "ROL-101", item_price_usd: 290, item_cost_rmb: 560 },
      ],
      factory_pos: [
        { po_no: "PO-001", factory_id: 101, factory_payable_rmb: 560, status: "Cutting" },
      ],
      logistics_shipments: [
        { tracking_no: "DHL-999", logistics_id: 201, shipping_fee: 145.5, status: "In_Transit" },
      ],
    },
  };

  for (const nonAdmin of [STAFF_USER, CUSTOMER_USER, FACTORY_A, LOGISTICS_A]) {
    const res = createSecureJsonResponse(sensitivePayload, nonAdmin);
    const body = await res.json();

    assert.equal("cost_price_rmb" in body.pricing_rule, false, `${nonAdmin.role} must not see cost_price_rmb`);
    assert.equal("total_cost_rmb" in body.order, false, `${nonAdmin.role} must not see total_cost_rmb`);
    assert.equal("item_cost_rmb" in body.order.items[0], false, `${nonAdmin.role} must not see item_cost_rmb`);
    assert.equal("factory_payable_rmb" in body.order.factory_pos[0], false, `${nonAdmin.role} must not see factory_payable_rmb`);
    assert.equal("shipping_fee" in body.order.logistics_shipments[0], false, `${nonAdmin.role} must not see shipping_fee`);

    // Public pricing fields remain intact
    assert.equal(body.pricing_rule.unit_price_usd, 14.5);
    assert.equal(body.order.items[0].item_price_usd, 290);
    assert.equal(body.order.grand_total_usd, 500);
  }

  // Admin retains full visibility of all cost fields
  const adminRes = createSecureJsonResponse(sensitivePayload, ADMIN_USER);
  const adminBody = await adminRes.json();
  assert.equal(adminBody.pricing_rule.cost_price_rmb, 28);
  assert.equal(adminBody.order.items[0].item_cost_rmb, 560);
  assert.equal(adminBody.order.factory_pos[0].factory_payable_rmb, 560);
  assert.equal(adminBody.order.logistics_shipments[0].shipping_fee, 145.5);
});

test("Tamper-proof pricing engine ignores client overrides for discount_rate, cc_surcharge_amount, and grand_total_usd", () => {
  // 48" x 60" = 2880 sq in = 20 sqft (>= min_sqft 12)
  // ROL-101: unit_price_usd = $14.50 -> 20 * 14.50 = $290.00
  // Server-locked tier discount_rate = 0.10 (10%) -> subtotal_after_discount = $261.00
  // tax = $20.00, shipping = $19.00 -> base = $300.00
  // credit_card surcharge = round(300.00 * 0.035, 2) = $10.50
  // grand_total_usd = $310.50
  const result = calculateLockedPricing(
    {
      items: [
        {
          room_label: "Living Room",
          category: "Roller",
          fabric_code: "ROL-101",
          width_in: 48,
          height_in: 60,
          // Client tries to spoof item price & cost
          item_price_usd: 1.0,
          item_cost_rmb: 0,
        },
      ],
      payment_method: "credit_card",
      tax_usd: 20,
      shipping_usd: 19,
      // Client tries to spoof discount, surcharge, and grand total
      discount_rate: 0.9,
      cc_surcharge_rate: 0,
      cc_surcharge_amount: 0,
      subtotal_usd: 1,
      grand_total_usd: 1,
    },
    DEFAULT_PRICING_RULES,
    0.1,
  );

  assert.equal(result.items[0].billable_sqft, 20);
  assert.equal(result.items[0].item_price_usd, 290);
  assert.equal(result.subtotal_usd, 290);
  assert.equal(result.discount_rate, 0.1);
  assert.equal(result.discount_amount_usd, 29);
  assert.equal(result.subtotal_after_discount, 261);
  assert.equal(result.cc_surcharge_rate, LOCKED_CC_SURCHARGE_RATE);
  assert.equal(result.cc_surcharge_amount, 10.5);
  assert.equal(result.grand_total_usd, 310.5);

  // When serialized for staff, item_cost_rmb and total_cost_rmb are stripped
  const staffView = stripRestrictedCostFields(result, STAFF_USER);
  assert.equal("total_cost_rmb" in staffView, false);
  assert.equal("item_cost_rmb" in staffView.items[0], false);
});

test("Non-credit-card payment methods always produce $0 cc_surcharge_amount", () => {
  for (const method of ["zelle", "check", "wire", "rmb"]) {
    const result = calculateLockedPricing(
      {
        items: [{ fabric_code: "ZEB-201", width_in: 36, height_in: 48 }], // 12 sqft * $18 = $216
        payment_method: method,
        tax_usd: 10,
        shipping_usd: 14,
        cc_surcharge_amount: 999, // spoofed
      },
      DEFAULT_PRICING_RULES,
      0,
    );
    assert.equal(result.cc_surcharge_amount, 0, `Method ${method} must have 0 surcharge`);
    assert.equal(result.grand_total_usd, 240);
  }
});

test("Enforces min_sqft floor for small windows", () => {
  // 20" x 20" = 400 / 144 = 2.778 sqft -> clamped to min_sqft = 12 for ROL-101
  const result = calculateLockedPricing(
    {
      items: [{ fabric_code: "ROL-101", width_in: 20, height_in: 20 }],
      payment_method: "zelle",
    },
    DEFAULT_PRICING_RULES,
    0,
  );
  assert.equal(result.items[0].billable_sqft, 12);
  assert.equal(result.items[0].item_price_usd, 174); // 12 * 14.5
});

test("Strict RBAC entity isolation for factory, logistics, customer, and staff", () => {
  // Staff cannot manually edit discounts or totals
  assert.equal(canManuallyEditDiscountsOrTotals(ADMIN_USER), true);
  assert.equal(canManuallyEditDiscountsOrTotals(STAFF_USER), false);
  assert.equal(canManuallyEditDiscountsOrTotals(CUSTOMER_USER), false);

  // Factory only accesses POs matching linked_entity_id
  assert.equal(canAccessFactoryPo(FACTORY_A, { factory_id: 101 }), true);
  assert.equal(canAccessFactoryPo(FACTORY_A, { factory_id: 102 }), false);
  assert.equal(canAccessFactoryPo(LOGISTICS_A, { factory_id: 101 }), false);
  assert.equal(canAccessFactoryPo(ADMIN_USER, { factory_id: 102 }), true);

  // Logistics only accesses shipments matching linked_entity_id
  assert.equal(canAccessLogisticsShipment(LOGISTICS_A, { logistics_id: 201 }), true);
  assert.equal(canAccessLogisticsShipment(LOGISTICS_A, { logistics_id: 202 }), false);
  assert.equal(canAccessLogisticsShipment(FACTORY_A, { logistics_id: 201 }), false);
  assert.equal(canAccessLogisticsShipment(ADMIN_USER, { logistics_id: 202 }), true);

  // Customer only accesses own orders
  assert.equal(canAccessOrder(CUSTOMER_USER, { customer_id: 10 }), true);
  assert.equal(canAccessOrder(CUSTOMER_USER, { customer_id: 11 }), false);
  assert.equal(canAccessOrder(STAFF_USER, { customer_id: 11 }), true);

  // Unified login routing
  assert.equal(getUnifiedLoginRoute("admin"), "/erp");
  assert.equal(getUnifiedLoginRoute("staff"), "/erp");
  assert.equal(getUnifiedLoginRoute("customer"), "/portal");
  assert.equal(getUnifiedLoginRoute("factory"), "/factory-work-orders");
  assert.equal(getUnifiedLoginRoute("logistics"), "/logistics");
});

test("withRbacGuard middleware enforces roles and strips cost fields automatically", async () => {
  const guarded = withRbacGuard({
    resolveUser: async (u) => u,
    allowedRoles: ["admin", "staff"],
    handler: async () => ({
      status: 200,
      body: { item_price_usd: 200, item_cost_rmb: 450, shipping_fee: 88 },
    }),
  });

  // Unauthenticated -> 401
  const unauthRes = await guarded(null);
  assert.equal(unauthRes.status, 401);

  // Factory -> 403
  const forbiddenRes = await guarded(FACTORY_A);
  assert.equal(forbiddenRes.status, 403);

  // Staff -> 200 with cost fields stripped
  const staffRes = await guarded(STAFF_USER);
  assert.equal(staffRes.status, 200);
  const staffBody = await staffRes.json();
  assert.equal(staffBody.item_price_usd, 200);
  assert.equal("item_cost_rmb" in staffBody, false);
  assert.equal("shipping_fee" in staffBody, false);

  // Admin -> 200 with cost fields preserved
  const adminRes = await guarded(ADMIN_USER);
  assert.equal(adminRes.status, 200);
  const adminBody = await adminRes.json();
  assert.equal(adminBody.item_cost_rmb, 450);
  assert.equal(adminBody.shipping_fee, 88);
});

test("Customer progress stepper maps internal factory, logistics, and QC states automatically", () => {
  // 0: Order Confirmed
  assert.equal(
    computeCustomerProgress({ poStatuses: [], shipmentStatuses: [], completedDocTypes: [] }).stageLabel,
    "Order Confirmed",
  );
  // 1: In Factory Production
  assert.equal(
    computeCustomerProgress({ poStatuses: ["Cutting"], shipmentStatuses: [], completedDocTypes: [] }).stageLabel,
    "In Factory Production",
  );
  // 2: In Cross-Border Transit
  assert.equal(
    computeCustomerProgress({
      poStatuses: ["Shipped_To_Forwarder"],
      shipmentStatuses: ["In_Transit"],
      completedDocTypes: [],
    }).stageLabel,
    "In Cross-Border Transit",
  );
  // 3: Warehouse QC Passed
  assert.equal(
    computeCustomerProgress({
      poStatuses: ["Shipped_To_Forwarder"],
      shipmentStatuses: ["Delivered_To_Warehouse"],
      completedDocTypes: [],
    }).stageLabel,
    "Warehouse QC Passed",
  );
  // 4: Ready for Pick-up / Installation
  assert.equal(
    computeCustomerProgress({
      poStatuses: ["Shipped_To_Forwarder"],
      shipmentStatuses: ["Delivered_To_Warehouse"],
      completedDocTypes: ["qc"],
    }).stageLabel,
    "Ready for Pick-up / Installation",
  );
  assert.equal(
    deriveMasterOrderStatus({
      poStatuses: ["Shipped_To_Forwarder"],
      shipmentStatuses: ["Customs"],
      completedDocTypes: [],
    }),
    "in_transit",
  );
});

test("Automatic rod accessories generator & standalone rod pricing match SSD formulas", () => {
  assert.equal(ROD_ACCESSORIES_CATALOG.length, 24);

  // 120" standalone single rod (pair draw):
  // endCaps=2, singleBrackets=5 (110 < 120 <= 150), runners=ceil(120/4.5)=27, batons=2, splices=1 (>96 & <=192)
  const singleBom = generateRodAccessories([
    { category: "Track", fabric_code: "ROD-STD-SINGLE", width_in: 120, control_type: "Manual Pair Draw" },
  ]);
  assert.equal(singleBom.totalRods, 1);
  assert.equal(singleBom.endCaps, 2);
  assert.equal(singleBom.singleBrackets, 5);
  assert.equal(singleBom.doubleBrackets, 0);
  assert.equal(singleBom.runners, 27);
  assert.equal(singleBom.batons, 2);
  assert.equal(singleBom.splices, 1);

  // 200" double rod: 2 rods, 4 end caps, 7 double brackets, 4 splices (2 per rod >192")
  const doubleBom = generateRodAccessories([
    { category: "Track", fabric_code: "ROD-STD-DOUBLE", width_in: 200, is_double: true },
  ]);
  assert.equal(doubleBom.totalRods, 2);
  assert.equal(doubleBom.endCaps, 4);
  assert.equal(doubleBom.doubleBrackets, 7);
  assert.equal(doubleBom.splices, 4);

  // Standalone rod linear pricing ($7/in single, $14/in double, $20/in motorized + $70/motor + $10/remote)
  const priced = calculateLockedPricing(
    {
      items: [
        { category: "Track", fabric_code: "ROD-STD-SINGLE", width_in: 96, height_in: 1 },
        { category: "Track", fabric_code: "ROD-STD-DOUBLE", width_in: 100, height_in: 1 },
        {
          category: "Track",
          fabric_code: "ROD-MOTOR-TRACK",
          width_in: 100,
          height_in: 1,
          motor_qty: 1,
          remote_qty: 2,
        },
      ],
      payment_method: "zelle",
    },
    DEFAULT_PRICING_RULES,
    0,
  );
  assert.equal(priced.items[0].item_price_usd, 672); // 96 * $7
  assert.equal(priced.items[1].item_price_usd, 1400); // 100 * $14
  assert.equal(priced.items[2].item_price_usd, 2090); // 100 * $20 + 1*$70 + 2*$10
  assert.equal(priced.grand_total_usd, 4162);
});

test("Z-Series package consolidation, volumetric weight, >50\" oversize freight & dual-layer RMB rules", () => {
  assert.equal(Z_SERIES_PRODUCT_SPECS.length, 10);
  assert.equal(Z_SERIES_AOK_HARDWARE.find((h) => h.code === "AC520-02")?.costRmb, 180);
  assert.equal(Z_SERIES_AOK_HARDWARE.find((h) => h.code === "AC526")?.costRmb, 210);
  assert.equal(calculateDualLayerRmbPerSqm(260, 220), 355); // 260 + 220 - 125

  // Real case from 包裹重量测算规划.docx:
  // 3 motorized (~46.7" = 118.6cm), 2 manual (~29.76" = 75.6cm), 5 manual (~70.94" = 180.2cm > 50")
  const plan = planZSeriesPackages(
    [
      { id: "m1", label: "M1", widthIn: 46.73, heightIn: 72, quantity: 3, isMotorized: true },
      { id: "n1", label: "N1", widthIn: 29.76, heightIn: 60, quantity: 2, isMotorized: false },
      { id: "n2", label: "N2", widthIn: 70.94, heightIn: 72, quantity: 5, isMotorized: false },
    ],
    { multiPackOversizeUsd: 85 },
  );

  assert.equal(plan.totalPackages, 3);
  assert.equal(plan.totalPieces, 10);
  // Motorized carton: L ≈ 133.7, W=22, H=20 -> vol ≈ 11.77 -> est ≈ 12.8kg
  const motPkg = plan.packages.find((p) => p.groupType === "motorized");
  assert.ok(motPkg);
  assert.equal(motPkg.widthCm, 22);
  assert.equal(motPkg.heightCm, 20);
  assert.equal(motPkg.oversizeSurchargeUsd, 0);

  // Wide manual carton (>50"): 5 pcs -> multi-pack oversize $85 ($17/pc)
  const widePkg = plan.packages.find((p) => p.isOversizeWidth);
  assert.ok(widePkg);
  assert.equal(widePkg.pieceCount, 5);
  assert.equal(widePkg.oversizeSurchargeUsd, 85);
  assert.equal(widePkg.oversizePerPieceUsd, 17);

  // Single-piece >50" carton -> $50 surcharge
  const singleOversize = planZSeriesPackages([
    { id: "s1", label: "Wide", widthIn: 60, heightIn: 72, quantity: 1, isMotorized: false },
  ]);
  assert.equal(singleOversize.totalOversizeSurchargeUsd, 50);
});
