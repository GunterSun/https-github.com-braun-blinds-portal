import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const orderFactoryDispatches = sqliteTable(
  "order_factory_dispatches",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id").notNull(),
    orderNumber: text("order_number").notNull(),
    factoryName: text("factory_name").notNull(),
    factoryCode: text("factory_code").notNull().default(""),
    factoryOrderNumber: text("factory_order_number").notNull().default(""),
    productScope: text("product_scope").notNull().default(""),
    status: text("status").notNull().default("queued"),
    leadTime: text("lead_time").notNull().default(""),
    expectedCompletionAt: text("expected_completion_at"),
    factoryCostAmount: real("factory_cost_amount").notNull().default(0),
    factoryCostCurrency: text("factory_cost_currency").notNull().default("USD"),
    notes: text("notes").notNull().default(""),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    orderIdx: index("order_factory_dispatches_order_idx").on(table.orderId, table.createdAt),
    orderNumIdx: index("order_factory_dispatches_order_num_idx").on(table.orderNumber),
  }),
);

export const orderShipments = sqliteTable(
  "order_shipments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id").notNull(),
    orderNumber: text("order_number").notNull(),
    dispatchId: integer("dispatch_id"),
    factoryName: text("factory_name").notNull().default(""),
    carrier: text("carrier").notNull().default("DHL Express"),
    trackingNumber: text("tracking_number").notNull().default(""),
    shippingMode: text("shipping_mode").notNull().default("air"),
    boxCount: integer("box_count").notNull().default(1),
    packageContents: text("package_contents").notNull().default(""),
    freightCost: real("freight_cost").notNull().default(0),
    dutyCost: real("duty_cost").notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    status: text("status").notNull().default("planned"),
    shippedAt: text("shipped_at"),
    eta: text("eta"),
    receivedAt: text("received_at"),
    notes: text("notes").notNull().default(""),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    orderIdx: index("order_shipments_order_idx").on(table.orderId, table.createdAt),
    dispatchIdx: index("order_shipments_dispatch_idx").on(table.dispatchId),
    trackingIdx: index("order_shipments_tracking_idx").on(table.trackingNumber),
  }),
);

export const factories = sqliteTable(
  "factories",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    factoryCode: text("factory_code").notNull().default(""),
    name: text("name").notNull(),
    englishName: text("english_name").notNull().default(""),
    specialties: text("specialties").notNull().default(""),
    contactName: text("contact_name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    wechat: text("wechat").notNull().default(""),
    email: text("email").notNull().default(""),
    city: text("city").notNull().default(""),
    address: text("address").notNull().default(""),
    defaultLeadTime: text("default_lead_time").notNull().default(""),
    defaultCurrency: text("default_currency").notNull().default("CNY"),
    defaultCarrier: text("default_carrier").notNull().default("DHL Express"),
    bankInfo: text("bank_info").notNull().default(""),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("active"),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    statusIdx: index("factories_status_idx").on(table.status, table.name),
  }),
);

