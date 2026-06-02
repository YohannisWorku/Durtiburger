import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const COOKIE_NAME = "digmenu_admin";
const ADMIN_LOGIN_PATH = "/admin/login";
const ADMIN_API_PATH = "/api/admin";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminPage = pathname.startsWith("/admin") && pathname !== ADMIN_LOGIN_PATH;
  const isAdminApi = pathname.startsWith(ADMIN_API_PATH) && !pathname.startsWith(`${ADMIN_API_PATH}/login`);

  if (!isAdminPage && !isAdminApi) return NextResponse.next();

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, getBaseUrl(request)));
  }

  try {
    const { jwtVerify } = await import("jose");
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || "fallback-secret");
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
