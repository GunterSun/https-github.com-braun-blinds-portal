import { and, eq, gt, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/db";
import { appSessions, appUsers } from "@/db/schema";
import { sha256, V4_SESSION_COOKIE } from "@/lib/v4-auth";

const PUBLIC_EXACT_PATHS = new Set([
  "/",
  "/login",
  "/setup-owner",
  "/accept-customer-invite",
  "/favicon.svg",
  "/manifest.webmanifest",
  "/sw.js",
  "/robots.txt",
]);

const PUBLIC_PREFIXES = [
  "/api/",
  "/_next/",
  "/assets/",
  "/media/",
  "/z-roman/",
  "/templates/",
  "/complete/",
  "/sign-invoice/",
  "/pay/",
  "/payment/",
];

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  if (PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return true;
  if (/\.(?:svg|png|jpg|jpeg|webp|gif|ico|css|js|map|json|txt|woff2?|xlsx)$/i.test(pathname)) {
    return true;
  }
  return false;
}

const BLOCKED_BOT_UA_RE =
  /(python-requests|scrapy|aiohttp|httpx|go-http-client|java\/|curl\/|wget\/|libwww-perl|nikto|sqlmap|masscan|nmap|headlesschrome|puppeteer|playwright|selenium|phantomjs|gptbot|ccbot|claudebot|bytespider|ahrefsbot|semrushbot|mj12bot|dotbot|blexbot|dataforseobot|petalbot|yandexbot)/i;

const WEBHOOK_ALLOW_PREFIXES = ["/api/v4/bots/", "/api/payments/webhook", "/api/v4/customer-billing/webhook"];

function withSecurityHeaders(res: NextResponse, noIndex = false): NextResponse {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (noIndex) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const ua = request.headers.get("user-agent") || "";
  const isWebhook = WEBHOOK_ALLOW_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Anti-crawler & anti-scraper shield (allows legitimate webhooks and static robots.txt)
  if (!isWebhook && pathname !== "/robots.txt" && (!ua.trim() || BLOCKED_BOT_UA_RE.test(ua))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (isPublicPath(pathname)) {
    const noIndex = pathname !== "/";
    return withSecurityHeaders(NextResponse.next(), noIndex);
  }

  const token = request.cookies.get(V4_SESSION_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const db = getDb();
    const tokenHash = await sha256(token);
    const rows = await db
      .select({
        userId: appUsers.id,
        status: appUsers.status,
      })
      .from(appSessions)
      .innerJoin(appUsers, eq(appSessions.userId, appUsers.id))
      .where(
        and(
          eq(appSessions.tokenHash, tokenHash),
          isNull(appSessions.revokedAt),
          gt(appSessions.expiresAt, new Date().toISOString()),
        ),
      )
      .limit(1);

    if (!rows[0] || rows[0].status !== "active") {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname + search);
      const res = NextResponse.redirect(loginUrl);
      res.cookies.delete(V4_SESSION_COOKIE);
      return res;
    }
  } catch {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(loginUrl);
  }

  return withSecurityHeaders(NextResponse.next(), true);
}
