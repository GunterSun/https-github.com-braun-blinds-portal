import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const ERP_ROLES = ["admin", "staff", "customer", "factory", "logistics"] as const;
export type ErpRole = (typeof ERP_ROLES)[number];

export const PRICING_CATEGORIES = ["Roller", "Zebra", "Roman", "Drapery", "Track"] as const;
export type PricingCategory = (typeof PRICING_CATEGORIES)[number];

export const PAYMENT_METHODS = ["zelle", "check", "wire", "rmb", "credit_card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const FACTORY_PO_STATUSES = [
  "Accepted",
  "Cutting",
  "Assembling",
  "QC_Passed",
  "Shipped_To_Forwarder",
] as const;
export type FactoryPoStatus = (typeof FACTORY_PO_STATUSES)[number];

export const LOGISTICS_SHIPMENT_STATUSES = [
  "Picked_Up",
  "In_Transit",
  "Customs",
  "Delivered_To_Warehouse",
] as const;
export type LogisticsShipmentStatus = (typeof LOGISTICS_SHIPMENT_STATUSES)[number];

export const FULFILLMENT_DOC_TYPES = ["qc", "pickup", "install"] as const;
export type FulfillmentDocType = (typeof FULFILLMENT_DOC_TYPES)[number];

export const PAYMENT_DIRECTIONS = ["in_customer", "out_factory", "out_logistics"] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: text("role").$type<ErpRole>().notNull().default("customer"),
    companyName: text("company_name").notNull().default(""),
    linkedEntityId: integer("linked_entity_id"),
    discountRate: real("discount_rate").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    roleEntityIdx: index("users_role_entity_idx").on(table.role, table.linkedEntityId),
  }),
);

export const pricingRules = sqliteTable(
  "pricing_rules",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    category: text("category").$type<PricingCategory>().notNull(),
    fabricCode: text("fabric_code").notNull(),
    unitPriceUsd: real("unit_price_usd").notNull(),
    costPriceRmb: real("cost_price_rmb").notNull(), // Admin only
    minSqft: real("min_sqft").notNull().default(10),
  },
  (table) => ({
    categoryFabricUnique: uniqueIndex("pricing_rules_category_fabric_unique").on(
      table.category,
      table.fabricCode,
    ),
    fabricIdx: index("pricing_rules_fabric_idx").on(table.fabricCode),
  }),
);

export const erpOrders = sqliteTable(
  "erp_orders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderNo: text("order_no").notNull().unique(),
    customerId: integer("customer_id").notNull(),
    discountRate: real("discount_rate").notNull().default(0), // Locked server-side
    subtotalUsd: real("subtotal_usd").notNull().default(0),
    taxUsd: real("tax_usd").notNull().default(0),
    shippingUsd: real("shipping_usd").notNull().default(0),
    paymentMethod: text("payment_method").$type<PaymentMethod>().notNull().default("zelle"),
    ccSurchargeRate: real("cc_surcharge_rate").notNull().default(0.035),
    ccSurchargeAmount: real("cc_surcharge_amount").notNull().default(0),
    grandTotalUsd: real("grand_total_usd").notNull().default(0),
    overallStatus: text("overall_status").notNull().default("draft"),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    customerIdx: index("erp_orders_customer_idx").on(table.customerId, table.createdAt),
    statusIdx: index("erp_orders_status_idx").on(table.overallStatus),
  }),
);

export const erpOrderItems = sqliteTable(
  "erp_order_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id").notNull(),
    roomLabel: text("room_label").notNull().default(""),
    fabricCode: text("fabric_code").notNull(),
    widthIn: real("width_in").notNull(),
    heightIn: real("height_in").notNull(),
    controlType: text("control_type").notNull().default("manual"),
    assignedFactoryId: integer("assigned_factory_id"),
    itemPriceUsd: real("item_price_usd").notNull(),
    itemCostRmb: real("item_cost_rmb").notNull(), // Admin only
  },
  (table) => ({
    orderIdx: index("erp_order_items_order_idx").on(table.orderId),
    factoryIdx: index("erp_order_items_factory_idx").on(table.assignedFactoryId),
  }),
);

export const factoryPos = sqliteTable(
  "factory_pos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    poNo: text("po_no").notNull().unique(),
    orderId: integer("order_id").notNull(),
    factoryId: integer("factory_id").notNull(),
    factoryPayableRmb: real("factory_payable_rmb").notNull().default(0), // Admin only
    status: text("status").$type<FactoryPoStatus>().notNull().default("Accepted"),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    orderIdx: index("factory_pos_order_idx").on(table.orderId),
    factoryIdx: index("factory_pos_factory_idx").on(table.factoryId, table.status),
  }),
);

export const logisticsShipments = sqliteTable(
  "logistics_shipments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    trackingNo: text("tracking_no").notNull().default(""),
    orderId: integer("order_id").notNull(),
    poId: integer("po_id"),
    logisticsId: integer("logistics_id").notNull(),
    shippingFee: real("shipping_fee").notNull().default(0), // Admin only
    status: text("status").$type<LogisticsShipmentStatus>().notNull().default("Picked_Up"),
    etaDate: text("eta_date"),
  },
  (table) => ({
    orderIdx: index("logistics_shipments_order_idx").on(table.orderId),
    logisticsIdx: index("logistics_shipments_logistics_idx").on(table.logisticsId, table.status),
    trackingIdx: index("logistics_shipments_tracking_idx").on(table.trackingNo),
  }),
);

export const fulfillmentDocs = sqliteTable(
  "fulfillment_docs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id").notNull(),
    docType: text("doc_type").$type<FulfillmentDocType>().notNull(),
    status: text("status").notNull().default("pending"),
    notes: text("notes").notNull().default(""),
    signatureData: text("signature_data").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    orderDocIdx: index("fulfillment_docs_order_type_idx").on(table.orderId, table.docType),
  }),
);

export const paymentRecords = sqliteTable(
  "payment_records",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    direction: text("direction").$type<PaymentDirection>().notNull(),
    relatedId: integer("related_id").notNull(),
    amount: real("amount").notNull(),
    currency: text("currency").notNull().default("USD"),
    method: text("method").notNull().default("zelle"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    directionRelatedIdx: index("payment_records_direction_related_idx").on(
      table.direction,
      table.relatedId,
    ),
  }),
);
