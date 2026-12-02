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
    factorySku: text("factory_sku").notNull().default(""),
    productScope: text("product_scope").notNull().default(""),
    status: text("status").notNull().default("queued"),
    leadTime: text("lead_time").notNull().default(""),
    expectedCompletionAt: text("expected_completion_at"),
    factoryCostAmount: real("factory_cost_amount").notNull().default(0),
    factoryCostCurrency: text("factory_cost_currency").notNull().default("USD"),
    shippingMethod: text("shipping_method").notNull().default(""),
    shippingAmount: real("shipping_amount").notNull().default(0),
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

export const logisticsCompanies = sqliteTable(
  "logistics_companies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    companyCode: text("company_code").notNull().default(""),
    name: text("name").notNull(),
    englishName: text("english_name").notNull().default(""),
    region: text("region").notNull().default("china"),
    serviceModes: text("service_modes").notNull().default(""),
    contactName: text("contact_name").notNull().default(""),
    phone: text("phone").notNull().default(""),
    wechat: text("wechat").notNull().default(""),
    email: text("email").notNull().default(""),
    accountNumber: text("account_number").notNull().default(""),
    trackingUrlTemplate: text("tracking_url_template").notNull().default(""),
    defaultCurrency: text("default_currency").notNull().default("USD"),
    defaultTransitDays: text("default_transit_days").notNull().default(""),
    warehouseAddress: text("warehouse_address").notNull().default(""),
    billingInfo: text("billing_info").notNull().default(""),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("active"),
    createdBy: integer("created_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    regionIdx: index("logistics_companies_region_idx").on(table.region, table.status, table.name),
  }),
);

export const orderInspectionMedia = sqliteTable(
  "order_inspection_media",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id").notNull(),
    orderNumber: text("order_number").notNull(),
    dispatchId: integer("dispatch_id"),
    factoryName: text("factory_name").notNull().default(""),
    mediaType: text("media_type").notNull(), // "photo" | "video"
    title: text("title").notNull().default(""),
    notes: text("notes").notNull().default(""),
    fileName: text("file_name").notNull().default(""),
    contentType: text("content_type").notNull().default(""),
    sizeBytes: integer("size_bytes").notNull().default(0),
    chunkCount: integer("chunk_count").notNull().default(0),
    externalUrl: text("external_url").notNull().default(""),
    createdBy: integer("created_by"),
    createdByName: text("created_by_name").notNull().default(""),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => ({
    orderIdx: index("order_inspection_media_order_idx").on(table.orderId, table.createdAt),
    dispatchIdx: index("order_inspection_media_dispatch_idx").on(table.dispatchId),
  }),
);

export const orderInspectionMediaChunks = sqliteTable(
  "order_inspection_media_chunks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mediaId: integer("media_id").notNull(),
    chunkIndex: integer("chunk_index").notNull(),
    dataBase64: text("data_base64").notNull(),
  },
  (table) => ({
    mediaChunkIdx: index("order_inspection_media_chunks_idx").on(table.mediaId, table.chunkIndex),
  }),
);

