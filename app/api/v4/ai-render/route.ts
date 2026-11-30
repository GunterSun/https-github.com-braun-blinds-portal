import { env } from "cloudflare:workers";
import { NextRequest, NextResponse } from "next/server";
import { findCategory, type ProductCategoryKey } from "@/lib/us-storefront-catalog";
import { getCurrentAppUser, writeAuditLog } from "@/lib/v4-auth";

type RenderRequestBody = {
  imageBase64?: string;
  mimeType?: string;
  categoryKey?: ProductCategoryKey;
  swatchCode?: string;
  styleLabel?: string;
  mountType?: string;
  controlType?: string;
  widthIn?: number;
  heightIn?: number;
  windowCount?: number;
  windowDims?: Array<{ label?: string; widthIn: number; heightIn: number }>;
  pairingMode?: "uniform" | "layered" | "split";
  userPrompt?: string;
  customerName?: string;
};

export async function POST(request: NextRequest) {
  let body: RenderRequestBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid JSON" }, { status: 400 });
  }

  const categoryKey = (body.categoryKey || "woven-roman") as ProductCategoryKey;
  const cat = findCategory(categoryKey);
  const swatch =
    cat.swatches.find((s) => s.code.toUpperCase() === (body.swatchCode || "").trim().toUpperCase()) ||
    cat.swatches[0];

  const widthIn = Number(body.widthIn) || 48;
  const heightIn = Number(body.heightIn) || 72;
  const windowCount = Math.min(12, Math.max(1, Math.floor(Number(body.windowCount) || 1)));
  const windowDims = Array.isArray(body.windowDims) && body.windowDims.length > 0
    ? body.windowDims.slice(0, windowCount).map((d, i) => ({
        label: String(d.label || `Window ${i + 1}`),
        widthIn: Number(d.widthIn) || widthIn,
        heightIn: Number(d.heightIn) || heightIn,
      }))
    : Array.from({ length: windowCount }, (_, i) => ({
        label: `Window ${i + 1}`,
        widthIn,
        heightIn,
      }));
  const dimsSummary = windowDims.map((d) => `${d.label}: ${d.widthIn}"W x ${d.heightIn}"H`).join("; ");
  const pairingMode = body.pairingMode || "uniform";
  const styleLabel = String(body.styleLabel || cat.styles[0]?.labelEn || "Standard");
  const mountType = String(body.mountType || "Inside");
  const controlType = String(body.controlType || "Manual");
  const userPrompt = String(body.userPrompt || "").trim();

  const pairingInstruction =
    windowCount === 1
      ? "Dress the single window cleanly with exact architectural alignment."
      : pairingMode === "layered"
        ? `There are ${windowCount} windows in this space: dress the main/center window(s) with full tailored layering and coordinate all ${windowCount} windows in matching ${swatch.nameEn} (${swatch.code}) tone and header height.`
        : pairingMode === "split"
          ? `There are ${windowCount} windows in this space: install ${windowCount} independent custom units (${widthIn}" W x ${heightIn}" H each) with crisp mullion spacing between each window.`
          : `There are ${windowCount} windows in this space: dress all ${windowCount} windows uniformly with matching ${cat.titleEn} (${swatch.code} ${swatch.nameEn}) and aligned headrails.`;

  const prompt = [
    "Photorealistic architectural interior design rendering.",
    "Preserve the exact room geometry, walls, flooring, furniture, and natural daylight from the provided room photo.",
    `Install custom Braun Blinds ${cat.titleEn} (${categoryKey}) across ${windowCount} window(s):`,
    `- Window count & pairing: ${pairingInstruction}`,
    `- Fabric: ${swatch.code} ${swatch.nameEn} (color ${swatch.colorHex}, opacity ${swatch.opacity})`,
    `- Style / Tailoring: ${styleLabel}`,
    `- Mount: ${mountType} mount, per-window dimensions: ${dimsSummary}`,
    `- Control: ${controlType}`,
    userPrompt ? `- Customer requirements: ${userPrompt}` : "",
    "Ensure crisp natural shadows, realistic fabric drape/texture, and clean architectural proportions.",
  ]
    .filter(Boolean)
    .join("\n");

  const user = await getCurrentAppUser().catch(() => null);
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "";

  await writeAuditLog({
    userId: user?.id ?? null,
    action: "ai_render_generated",
    entityType: "ai_render",
    entityId: `${categoryKey}:${swatch.code}`,
    details: {
      categoryKey,
      swatchCode: swatch.code,
      styleLabel,
      mountType,
      controlType,
      widthIn,
      heightIn,
      windowCount,
      windowDims,
      pairingMode,
      userPrompt: userPrompt.slice(0, 200),
      customerName: body.customerName || user?.displayName || "Guest",
    },
    ipAddress: ip,
  }).catch(() => {});

  const workerEnv = env as unknown as Record<string, unknown>;
  const geminiKey =
    (typeof workerEnv.GEMINI_API_KEY === "string" && workerEnv.GEMINI_API_KEY) ||
    process.env.GEMINI_API_KEY ||
    "";

  if (geminiKey && body.imageBase64) {
    try {
      const cleanBase64 = body.imageBase64.replace(/^data:image\/\w+;base64,/, "");
      const mimeType = body.mimeType || "image/jpeg";
      const aiRes = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "x-goog-api-key": geminiKey,
          "Content-Type": "application/json",
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model: "gemini-nano-banana-2.1",
          input: [
            { type: "text", text: prompt },
            { type: "image", mime_type: mimeType, data: cleanBase64 },
          ],
        }),
      });

      if (aiRes.ok) {
        const aiData = (await aiRes.json()) as {
          output_image?: { data?: string; mime_type?: string };
          outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
        };
        const outImg =
          aiData.output_image?.data ||
          aiData.outputs?.find((o) => o.type === "image" && o.data)?.data;
        const outMime =
          aiData.output_image?.mime_type ||
          aiData.outputs?.find((o) => o.type === "image")?.mime_type ||
          "image/png";

        if (outImg) {
          return NextResponse.json({
            ok: true,
            mode: "gemini-ai",
            imageDataUrl: `data:${outMime};base64,${outImg}`,
            prompt,
          });
        }
      }
    } catch {
      // Fall back cleanly to studio composite mode below
    }
  }

  return NextResponse.json({
    ok: true,
    mode: "studio-composite",
    prompt,
    spec: {
      categoryTitle: cat.titleEn,
      categoryTitleZh: cat.titleZh,
      swatchCode: swatch.code,
      swatchName: swatch.nameEn,
      swatchNameZh: swatch.nameZh,
      colorHex: swatch.colorHex,
      opacity: swatch.opacity,
      styleLabel,
      mountType,
      controlType,
      widthIn,
      heightIn,
    },
    notice: geminiKey
      ? "Gemini 渲染暂未返回图片，已切换为本地实时效果合成预览。"
      : "已生成实时设计效果合成预览（在 Cloudflare Secrets 添加 GEMINI_API_KEY 后可升级为照片级 Gemini AI 实景生成）。",
  });
}
