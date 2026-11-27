import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { appUsers } from "@/db/schema";
import { createAppSession, hashPassword, V4_SESSION_COOKIE, writeAuditLog } from "@/lib/v4-auth";

function readRuntimeEnv(key: string): string {
  const cfEnv = env as unknown as Record<string, unknown>;
  const cfValue = typeof cfEnv?.[key] === "string" ? cfEnv[key] : "";
  const nodeValue = typeof process.env?.[key] === "string" ? process.env[key] : "";
  return String(cfValue || nodeValue || "").trim();
}

function safeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function GET() {
  try {
    const db = await getDb();
    const existingOwner = await db
      .select({ id: appUsers.id })
      .from(appUsers)
      .where(eq(appUsers.role, "owner"))
      .limit(1);
    return NextResponse.json({
      initialized: existingOwner.length > 0,
      requiresSetupKey: Boolean(readRuntimeEnv("V4_BOOTSTRAP_KEY")),
    });
  } catch {
    return NextResponse.json({ error: "数据库连接失败 / Database unavailable" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const db = await getDb();
  const existingOwner = await db
    .select({ id: appUsers.id })
    .from(appUsers)
    .where(eq(appUsers.role, "owner"))
    .limit(1);
  if (existingOwner.length > 0) {
    return NextResponse.json({ error: "老板账号已存在，首次初始化已关闭，请直接登录" }, { status: 409 });
  }

  let body: {
    email?: string;
    username?: string;
    password?: string;
    displayName?: string;
    phone?: string;
    bootstrapKey?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式无效 / Invalid request" }, { status: 400 });
  }

  const bootstrapKey = readRuntimeEnv("V4_BOOTSTRAP_KEY");
  const suppliedKey = String(request.headers.get("x-bootstrap-key") || body.bootstrapKey || "").trim();
  const sitesEmail = String(request.headers.get("oai-authenticated-user-email") || "").trim().toLowerCase();
  const allowedOwnerEmail = readRuntimeEnv("V4_OWNER_EMAIL").toLowerCase();
  const validBootstrapKey = Boolean(bootstrapKey && suppliedKey && safeEqual(suppliedKey, bootstrapKey));
  const validPrivateSiteOwner = Boolean(allowedOwnerEmail && sitesEmail && sitesEmail === allowedOwnerEmail);

  if (!validBootstrapKey && !validPrivateSiteOwner) {
    if (!bootstrapKey && !allowedOwnerEmail) {
      return NextResponse.json(
        { error: "服务器尚未配置初始化密钥 (V4_BOOTSTRAP_KEY)，请联系管理员配置" },
        { status: 503 },
      );
    }
    if (!suppliedKey) {
      return NextResponse.json({ error: "请输入初始化密钥 / Setup Key" }, { status: 401 });
    }
    return NextResponse.json({ error: "初始化密钥不正确，请核对后重试 / Invalid setup key" }, { status: 401 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  const displayName = String(body.displayName || "Owner").trim();
  const phone = String(body.phone || "").trim().slice(0, 50);
  const phoneDigits = phone.replace(/\D/g, "");
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "请输入有效的邮箱地址 / Valid email required" }, { status: 400 });
  }
  if (!username || username.length < 2) {
    return NextResponse.json({ error: "请输入登录用户名（至少 2 个字符）/ Username required" }, { status: 400 });
  }
  if (phoneDigits.length < 7 || phoneDigits.length > 20) {
    return NextResponse.json({ error: "请输入有效手机号（7-20 位数字）/ Valid phone number required" }, { status: 400 });
  }
  if (password.length < 10) {
    return NextResponse.json({ error: "密码长度至少需要 10 位 / Password must be at least 10 characters" }, { status: 400 });
  }

  let result: { id: number }[];
  try {
    const passwordData = await hashPassword(password);
    result = await db
      .insert(appUsers)
      .values({
        email,
        username,
        passwordHash: passwordData.hash,
        passwordSalt: passwordData.salt,
        displayName,
        phone,
        role: "owner",
        status: "active",
      })
      .returning({ id: appUsers.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.toLowerCase().includes("unique")) {
      return NextResponse.json({ error: "该邮箱或用户名已被使用，请更换后重试" }, { status: 409 });
    }
    return NextResponse.json({ error: "老板账号初始化失败，请稍后重试" }, { status: 500 });
  }

  const ownerId = result[0]?.id;
  await writeAuditLog({
    userId: ownerId,
    action: "bootstrap_owner_created",
    entityType: "app_user",
    entityId: String(ownerId || ""),
    details: {
      email,
      username,
      phoneAdded: true,
      bootstrapMethod: validPrivateSiteOwner ? "private_site_owner" : "bootstrap_key",
    },
  });

  const response = NextResponse.json({ ok: true, ownerId, signedIn: Boolean(ownerId) }, { status: 201 });
  if (ownerId) {
    const session = await createAppSession(ownerId);
    const isHttps = new URL(request.url).protocol === "https:";
    response.cookies.set(V4_SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: isHttps,
      sameSite: "lax",
      path: "/",
      expires: new Date(session.expiresAt),
    });
  }
  return response;
}
