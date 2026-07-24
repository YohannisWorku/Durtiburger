import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const COOKIE_NAME = "digmenu_admin";
const ADMIN_LOGIN_PATH = "/admin/login";
const ADMIN_API_PATH = "/api/admin";

function isValidOrigin(request: NextRequest, pathname: string): boolean {
  if (!pathname.startsWith(ADMIN_API_PATH)) return true;
  if (request.method === "GET") return true;

  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  // Allow requests without Origin/Referer (CLI tools, mobile apps, etc.)
  // CSRF protection relies on SameSite cookie + Origin validation when present
  if (!origin && !referer) return true;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const allowedOrigins = [siteUrl, "http://localhost:3000"];

  const check = (url: string): boolean =>
    allowedOrigins.some((allowed) => allowed && url.startsWith(allowed));

  if (origin && check(origin)) return true;
  if (referer && check(referer)) return true;

  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminPage = pathname.startsWith("/admin") && pathname !== ADMIN_LOGIN_PATH;
  const isAdminApi = pathname.startsWith(ADMIN_API_PATH) && !pathname.startsWith(`${ADMIN_API_PATH}/login`);

  if (!isAdminPage && !isAdminApi) return NextResponse.next();

  if (isAdminApi && !isValidOrigin(request, pathname)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, getBaseUrl(request)));
  }

  try {
    const { jwtVerify } = await import("jose");
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
    }
    const secret = new TextEncoder().encode(jwtSecret);
    await jwtVerify(token, secret);
    return NextResponse.next();
  } catch {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const res = NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, getBaseUrl(request)));
    res.cookies.set(COOKIE_NAME, "", { maxAge: 0, path: "/" });
    return res;
  }
}

function getBaseUrl(request: NextRequest): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
