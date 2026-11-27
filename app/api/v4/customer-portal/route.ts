import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  customerBillingInvoices,
  customerFulfillments,
  customerPropertyAccess,
  customerQuoteVersions,
  measureProperties,
  measureRooms,
  measureWindows,
  measurementVersions,
} from "@/db/schema";
import { customerServiceCases } from "@/db/service-schema";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

export async function GET() {
  const user = await getCurrentAppUser();
  if (!user || !["customer", "owner"].includes(user.role)) {
    return NextResponse.json({ error: "请先登录客户或管理员账号 / Customer authentication required" }, { status: 403 });
  }

  const db = await getDb();
  const isOwnerPreview = user.role === "owner";

  let grants: Array<typeof customerPropertyAccess.$inferSelect> = [];
  let propertyIds: number[] = [];

  if (isOwnerPreview) {
    const allProps = await db.select({ id: measureProperties.id }).from(measureProperties).limit(50);
    propertyIds = allProps.map((p) => p.id);
  } else {
    grants = await db
      .select()
      .from(customerPropertyAccess)
      .where(and(eq(customerPropertyAccess.userId, user.id), eq(customerPropertyAccess.status, "active")));
    propertyIds = grants.map((x) => x.propertyId);
  }

  if (!propertyIds.length) {
    return NextResponse.json({ isOwnerPreview, properties: [] });
  }

  const [properties, rooms, windows, quotes, invoices, fulfillments, serviceCases] = await Promise.all([
    db
      .select({ id: measureProperties.id, name: measureProperties.name, address: measureProperties.address })
      .from(measureProperties)
      .where(inArray(measureProperties.id, propertyIds)),
    db.select().from(measureRooms).where(inArray(measureRooms.propertyId, propertyIds)),
    db
      .select({
        id: measureWindows.id,
        propertyId: measureWindows.propertyId,
        roomId: measureWindows.roomId,
        code: measureWindows.code,
        notes: measureWindows.notes,
      })
      .from(measureWindows)
      .where(inArray(measureWindows.propertyId, propertyIds)),
    db
      .select()
      .from(customerQuoteVersions)
      .where(inArray(customerQuoteVersions.propertyId, propertyIds))
      .orderBy(desc(customerQuoteVersions.createdAt)),
    db
      .select()
      .from(customerBillingInvoices)
      .where(inArray(customerBillingInvoices.propertyId, propertyIds))
      .orderBy(desc(customerBillingInvoices.issuedAt)),
    db
      .select()
      .from(customerFulfillments)
      .where(inArray(customerFulfillments.propertyId, propertyIds))
      .orderBy(desc(customerFulfillments.createdAt)),
    db
      .select()
      .from(customerServiceCases)
      .where(inArray(customerServiceCases.propertyId, propertyIds))
      .orderBy(desc(customerServiceCases.createdAt)),
  ]);

  const windowIds = windows.map((x) => x.id);
  const versions = windowIds.length
    ? await db
        .select({
          windowId: measurementVersions.windowId,
          version: measurementVersions.version,
          productType: measurementVersions.productType,
          mountType: measurementVersions.mountType,
          status: measurementVersions.status,
        })
        .from(measurementVersions)
        .where(and(inArray(measurementVersions.windowId, windowIds), eq(measurementVersions.status, "approved")))
    : [];

  await writeAuditLog({
    userId: user.id,
    action: "customer_dashboard_viewed",
    entityType: "customer_portal",
    details: { propertyIds, isOwnerPreview },
  });

  return NextResponse.json({
    isOwnerPreview,
    properties: properties.map((property) => {
      const propQuotes = quotes.filter((q) => q.propertyId === property.id);
      const propInvoices = invoices.filter((i) => i.propertyId === property.id);
      const propFulfillments = fulfillments.filter((f) => f.propertyId === property.id);
      const propService = serviceCases.filter((s) => s.propertyId === property.id);

      const latestQuote = propQuotes[0];
      const latestInvoice = propInvoices[0];
      const latestFulfillment = propFulfillments[0];

      return {
        ...property,
        accessRole: isOwnerPreview ? "owner_preview" : grants.find((x) => x.propertyId === property.id)?.accessRole || "household",
        quotes: propQuotes.map((q) => ({
          id: q.id,
          quoteNumber: q.quoteNumber,
          version: q.version,
          status: q.status,
          total: q.total,
          depositRequired: q.depositRequired,
          validUntil: q.validUntil,
          signedAt: q.signedAt,
        })),
        invoices: propInvoices.map((i) => ({
          id: i.id,
          invoiceNumber: i.invoiceNumber,
          status: i.status,
          total: i.total,
          depositRequired: i.depositRequired,
          dueDate: i.dueDate,
        })),
        fulfillments: propFulfillments.map((f) => ({
          id: f.id,
          reference: f.reference,
          mode: f.mode,
          status: f.status,
          carrier: f.carrier,
          trackingNumber: f.trackingNumber,
          trackingUrl: f.trackingUrl,
          warehouseInstructions: f.warehouseInstructions,
        })),
        serviceCases: propService.map((s) => ({
          id: s.id,
          category: s.category,
          description: s.description,
          status: s.status,
          resolution: s.customerResolution,
        })),
        rooms: rooms
          .filter((room) => room.propertyId === property.id)
          .map((room) => ({
            ...room,
            windows: windows
              .filter((window) => window.roomId === room.id)
              .map((window) => {
                const winService = propService.find((s) => s.windowId === window.id);
                return {
                  ...window,
                  approvedMeasurement:
                    versions.filter((v) => v.windowId === window.id).sort((a, b) => b.version - a.version)[0] || null,
                  statuses: {
                    quote: latestQuote?.status || "not_issued",
                    invoice: latestInvoice?.status || "not_issued",
                    shipment: latestFulfillment?.status || "not_started",
                    installation: latestFulfillment?.status === "delivered" ? "scheduled" : "pending",
                    warranty: winService ? winService.status : "active_5yr",
                  },
                };
              }),
          })),
      };
    }),
  });
}
