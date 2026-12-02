import { and, asc, desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import {
  orderFactoryDispatches,
  orderInspectionMedia,
  orderInspectionMediaChunks,
} from "@/db/order-logistics-schema";
import { dispatchBotNotification } from "@/lib/bot-engine";
import { findAccessibleOrder } from "@/lib/order-access";
import { userHasPermission } from "@/lib/permissions";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

const PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);
const VIDEO_MIMES = new Set(["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"]);
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const CHUNK_SIZE_BYTES = 450 * 1024; // 450 KB -> ~600 KB base64 (< 1 MB D1 limit)

function clean(value: unknown, max = 300) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function uint8ToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

function base64ToUint8(b64: string): Uint8Array {
  return new Uint8Array(Buffer.from(b64, "base64"));
}

function isOwnFactoryDispatch(
  d: { createdBy: number | null; factoryCode: string },
  user: { id: number; username?: string | null },
) {
  return (
    d.createdBy === user.id ||
    (Boolean(user.username) && d.factoryCode.toLowerCase() === String(user.username).toLowerCase())
  );
}

async function getVisibleDispatchIds(
  orderId: number,
  user: { id: number; role: string; username?: string | null; permissions?: readonly ("orders.view.all" | string)[] },
) {
  const db = await getDb();
  const rows = await db
    .select({
      id: orderFactoryDispatches.id,
      factoryName: orderFactoryDispatches.factoryName,
      factoryCode: orderFactoryDispatches.factoryCode,
      createdBy: orderFactoryDispatches.createdBy,
    })
    .from(orderFactoryDispatches)
    .where(eq(orderFactoryDispatches.orderId, orderId));

  const isFactoryScoped =
    user.role === "factory" &&
    !userHasPermission(user as Parameters<typeof userHasPermission>[0], "orders.view.all") &&
    !userHasPermission(user as Parameters<typeof userHasPermission>[0], "finance.view");

  const visible = isFactoryScoped ? rows.filter((d) => isOwnFactoryDispatch(d, user)) : rows;
  return { isFactoryScoped, visible, visibleIds: new Set(visible.map((d) => d.id)) };
}

export async function GET(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });

  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  const db = await getDb();
  const { isFactoryScoped, visibleIds } = await getVisibleDispatchIds(order.id, user);

  const mediaIdParam = request.nextUrl.searchParams.get("id");
  if (mediaIdParam) {
    const mediaId = Number(mediaIdParam);
    if (!Number.isInteger(mediaId) || mediaId <= 0) {
      return NextResponse.json({ error: "无效的媒体 ID" }, { status: 400 });
    }
    const row = (
      await db
        .select()
        .from(orderInspectionMedia)
        .where(and(eq(orderInspectionMedia.id, mediaId), eq(orderInspectionMedia.orderId, order.id)))
        .limit(1)
    )[0];
    if (!row) return NextResponse.json({ error: "媒体不存在 / Media not found" }, { status: 404 });

    if (
      isFactoryScoped &&
      row.createdBy !== user.id &&
      !(row.dispatchId !== null && visibleIds.has(row.dispatchId))
    ) {
      return NextResponse.json({ error: "无权查看其他工厂的检验媒体" }, { status: 403 });
    }

    if (row.externalUrl) {
      return NextResponse.redirect(row.externalUrl);
    }

    const chunks = await db
      .select({
        chunkIndex: orderInspectionMediaChunks.chunkIndex,
        dataBase64: orderInspectionMediaChunks.dataBase64,
      })
      .from(orderInspectionMediaChunks)
      .where(eq(orderInspectionMediaChunks.mediaId, row.id))
      .orderBy(asc(orderInspectionMediaChunks.chunkIndex));

    if (!chunks.length) {
      return NextResponse.json({ error: "媒体文件内容缺失" }, { status: 404 });
    }

    const buffers = chunks.map((c) => base64ToUint8(c.dataBase64));
    const totalLength = buffers.reduce((sum, b) => sum + b.byteLength, 0);
    const full = new Uint8Array(totalLength);
    let offset = 0;
    for (const b of buffers) {
      full.set(b, offset);
      offset += b.byteLength;
    }

    const safeFileName = (row.fileName || `inspection-${row.id}`).replace(/["\r\n]/g, "");
    const rangeHeader = request.headers.get("range");
    if (rangeHeader && totalLength > 0) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader.trim());
      if (match) {
        const start = Math.min(Number(match[1]), totalLength - 1);
        const end = match[2] ? Math.min(Number(match[2]), totalLength - 1) : totalLength - 1;
        if (start <= end) {
          const slice = full.slice(start, end + 1);
          return new Response(slice, {
            status: 206,
            headers: {
              "Content-Type": row.contentType || "application/octet-stream",
              "Content-Range": `bytes ${start}-${end}/${totalLength}`,
              "Accept-Ranges": "bytes",
              "Content-Length": String(slice.byteLength),
              "Content-Disposition": `inline; filename="${safeFileName}"`,
              "Cache-Control": "private, max-age=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
      }
    }

    return new Response(full, {
      status: 200,
      headers: {
        "Content-Type": row.contentType || "application/octet-stream",
        "Accept-Ranges": "bytes",
        "Content-Length": String(totalLength),
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const rows = await db
    .select()
    .from(orderInspectionMedia)
    .where(eq(orderInspectionMedia.orderId, order.id))
    .orderBy(desc(orderInspectionMedia.createdAt), desc(orderInspectionMedia.id));

  const visibleRows = isFactoryScoped
    ? rows.filter((m) => m.createdBy === user.id || (m.dispatchId !== null && visibleIds.has(m.dispatchId)))
    : rows;

  const media = visibleRows.map((m) => ({
    ...m,
    url: m.externalUrl || `/api/v4/orders/${order.orderNumber}/inspection-media?id=${m.id}`,
  }));

  return NextResponse.json({ media });
}

export async function POST(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  const canUpload =
    user.role === "owner" ||
    user.role === "factory" ||
    userHasPermission(user, "factory.update") ||
    userHasPermission(user, "orders.edit");
  if (!canUpload) {
    return NextResponse.json({ error: "无权上传工厂检验照片或视频 / Permission denied" }, { status: 403 });
  }

  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  const db = await getDb();
  const contentTypeHeader = request.headers.get("content-type") || "";
  const isFactoryScoped =
    user.role === "factory" &&
    !userHasPermission(user, "orders.view.all") &&
    !userHasPermission(user, "finance.view");

  const resolveDispatch = async (rawDispatchId: unknown) => {
    const candidateId = rawDispatchId === null || rawDispatchId === undefined || rawDispatchId === ""
      ? null
      : Number(rawDispatchId);
    if (candidateId === null || !Number.isInteger(candidateId) || candidateId <= 0) {
      return { dispatchId: null as number | null, factoryName: user.role === "factory" ? user.displayName || user.username || "" : "" };
    }
    const dispatch = (
      await db
        .select()
        .from(orderFactoryDispatches)
        .where(and(eq(orderFactoryDispatches.id, candidateId), eq(orderFactoryDispatches.orderId, order.id)))
        .limit(1)
    )[0];
    if (!dispatch) {
      throw new Error("DISPATCH_NOT_FOUND");
    }
    if (isFactoryScoped && !isOwnFactoryDispatch(dispatch, user)) {
      throw new Error("DISPATCH_FORBIDDEN");
    }
    return { dispatchId: dispatch.id, factoryName: dispatch.factoryName };
  };

  if (contentTypeHeader.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size <= 0) {
      return NextResponse.json({ error: "请选择要上传的照片或视频文件" }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "单个文件最大支持 8 MB；更大的视频请使用外部链接方式添加" },
        { status: 400 },
      );
    }

    const mime = (file.type || "").toLowerCase();
    const isPhoto = PHOTO_MIMES.has(mime);
    const isVideo = VIDEO_MIMES.has(mime);
    if (!isPhoto && !isVideo) {
      return NextResponse.json(
        { error: "仅支持 JPG/PNG/WebP/HEIC 照片或 MP4/MOV/WebM 视频" },
        { status: 400 },
      );
    }

    let dispatchMeta: { dispatchId: number | null; factoryName: string };
    try {
      dispatchMeta = await resolveDispatch(form.get("dispatchId"));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "DISPATCH_FORBIDDEN") {
        return NextResponse.json({ error: "无权关联其他工厂的派单" }, { status: 403 });
      }
      return NextResponse.json({ error: "关联的工厂派单不存在" }, { status: 400 });
    }

    const title = clean(form.get("title"), 160) || clean(file.name, 160);
    const notes = clean(form.get("notes"), 1000);
    const factoryName = clean(form.get("factoryName"), 160) || dispatchMeta.factoryName;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const totalChunks = Math.ceil(bytes.byteLength / CHUNK_SIZE_BYTES);

    const created = (
      await db
        .insert(orderInspectionMedia)
        .values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          dispatchId: dispatchMeta.dispatchId,
          factoryName,
          mediaType: isVideo ? "video" : "photo",
          title,
          notes,
          fileName: clean(file.name, 200) || (isVideo ? "inspection.mp4" : "inspection.jpg"),
          contentType: mime,
          sizeBytes: bytes.byteLength,
          chunkCount: totalChunks,
          externalUrl: "",
          createdBy: user.id,
          createdByName: user.displayName || user.username || user.email,
        })
        .returning()
    )[0];

    for (let i = 0; i < totalChunks; i++) {
      const slice = bytes.subarray(i * CHUNK_SIZE_BYTES, (i + 1) * CHUNK_SIZE_BYTES);
      await db.insert(orderInspectionMediaChunks).values({
        mediaId: created.id,
        chunkIndex: i,
        dataBase64: uint8ToBase64(slice),
      });
    }

    await writeAuditLog({
      userId: user.id,
      action: "order_inspection_media_uploaded",
      entityType: "order",
      entityId: order.orderNumber,
      details: {
        mediaId: created.id,
        mediaType: created.mediaType,
        dispatchId: dispatchMeta.dispatchId,
        sizeBytes: bytes.byteLength,
      },
    });
    await dispatchBotNotification(
      "factory_updated",
      `订单 #${order.orderNumber} 上传了检验${isVideo ? "视频" : "照片"}`,
      [`标题: ${title}`, `工厂: ${factoryName || "未指定"}`, `操作人: ${user.displayName || user.email}`],
    );

    return NextResponse.json(
      {
        media: {
          ...created,
          url: `/api/v4/orders/${order.orderNumber}/inspection-media?id=${created.id}`,
        },
      },
      { status: 201 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid JSON" }, { status: 400 });
  }

  const externalUrl = String(body.externalUrl || "").trim().slice(0, 1000);
  if (!/^https?:\/\/\S+/i.test(externalUrl)) {
    return NextResponse.json({ error: "请填写有效的 http/https 视频或照片链接" }, { status: 400 });
  }
  const mediaType = body.mediaType === "photo" ? "photo" : "video";

  let dispatchMeta: { dispatchId: number | null; factoryName: string };
  try {
    dispatchMeta = await resolveDispatch(body.dispatchId);
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "DISPATCH_FORBIDDEN") {
      return NextResponse.json({ error: "无权关联其他工厂的派单" }, { status: 403 });
    }
    return NextResponse.json({ error: "关联的工厂派单不存在" }, { status: 400 });
  }

  const title = clean(body.title, 160) || (mediaType === "video" ? "工厂检验视频链接" : "工厂检验照片链接");
  const notes = clean(body.notes, 1000);
  const factoryName = clean(body.factoryName, 160) || dispatchMeta.factoryName;

  const created = (
    await db
      .insert(orderInspectionMedia)
      .values({
        orderId: order.id,
        orderNumber: order.orderNumber,
        dispatchId: dispatchMeta.dispatchId,
        factoryName,
        mediaType,
        title,
        notes,
        fileName: "",
        contentType: "",
        sizeBytes: 0,
        chunkCount: 0,
        externalUrl,
        createdBy: user.id,
        createdByName: user.displayName || user.username || user.email,
      })
      .returning()
  )[0];

  await writeAuditLog({
    userId: user.id,
    action: "order_inspection_media_linked",
    entityType: "order",
    entityId: order.orderNumber,
    details: { mediaId: created.id, mediaType, dispatchId: dispatchMeta.dispatchId, externalUrl },
  });
  await dispatchBotNotification(
    "factory_updated",
    `订单 #${order.orderNumber} 更新了检验${mediaType === "video" ? "视频" : "照片"}链接`,
    [`标题: ${title}`, `工厂: ${factoryName || "未指定"}`, `操作人: ${user.displayName || user.email}`],
  );

  return NextResponse.json({ media: { ...created, url: externalUrl } }, { status: 201 });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ orderNumber: string }> }) {
  const user = await getCurrentAppUser();
  if (!user) return NextResponse.json({ error: "请先登录 / Authentication required" }, { status: 401 });
  const canDelete =
    user.role === "owner" ||
    user.role === "factory" ||
    userHasPermission(user, "factory.update") ||
    userHasPermission(user, "orders.edit");
  if (!canDelete) return NextResponse.json({ error: "无权删除检验媒体" }, { status: 403 });

  const { orderNumber } = await context.params;
  const order = await findAccessibleOrder(orderNumber, user);
  if (!order) return NextResponse.json({ error: "未找到订单 / Order not found" }, { status: 404 });

  const id = Number(request.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "无效的媒体 ID" }, { status: 400 });
  }

  const db = await getDb();
  const existing = (
    await db
      .select()
      .from(orderInspectionMedia)
      .where(and(eq(orderInspectionMedia.id, id), eq(orderInspectionMedia.orderId, order.id)))
      .limit(1)
  )[0];
  if (!existing) return NextResponse.json({ error: "检验媒体不存在" }, { status: 404 });

  const isFactoryScoped =
    user.role === "factory" &&
    !userHasPermission(user, "orders.view.all") &&
    !userHasPermission(user, "finance.view");
  if (isFactoryScoped) {
    const { visibleIds } = await getVisibleDispatchIds(order.id, user);
    if (
      existing.createdBy !== user.id &&
      !(existing.dispatchId !== null && visibleIds.has(existing.dispatchId))
    ) {
      return NextResponse.json({ error: "无权删除其他工厂的检验媒体" }, { status: 403 });
    }
  }

  await db.delete(orderInspectionMediaChunks).where(eq(orderInspectionMediaChunks.mediaId, existing.id));
  await db
    .delete(orderInspectionMedia)
    .where(and(eq(orderInspectionMedia.id, existing.id), eq(orderInspectionMedia.orderId, order.id)));

  await writeAuditLog({
    userId: user.id,
    action: "order_inspection_media_deleted",
    entityType: "order",
    entityId: order.orderNumber,
    details: { mediaId: existing.id, title: existing.title },
  });

  return NextResponse.json({ ok: true });
}
