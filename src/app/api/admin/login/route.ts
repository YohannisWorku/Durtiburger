import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createToken, createSessionCookie } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

let passwordHash: string | null = null;

function getPasswordHash(): string | null {
  if (passwordHash) return passwordHash;
  const raw = process.env.ADMIN_PASSWORD;
  if (!raw) return null;
  passwordHash = bcrypt.hashSync(raw, 10);
  return passwordHash;
}

function getClientKey(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const clientIp = forwarded.split(",")[0].trim();
  const userAgent = request.headers.get("user-agent") || "unknown";
  const acceptLang = request.headers.get("accept-language") || "unknown";
  return `login:${clientIp}|${userAgent.slice(0, 50)}|${acceptLang.slice(0, 20)}`;
}

export async function POST(request: NextRequest) {
  try {
    if (!checkRateLimit(getClientKey(request), 5, 15 * 60 * 1000)) {
      const url = new URL("/admin/login", getBaseUrl(request));
      url.searchParams.set("error", "Too many attempts. Try again later.");
      return NextResponse.redirect(url);
    }

    const contentType = request.headers.get("content-type") || "";
    let password: string;

    if (contentType.includes("application/json")) {
      const body = await request.json();
      password = body.password;
    } else {
      const formData = await request.formData();
      password = (formData.get("password") as string) || "";
    }

    const hash = getPasswordHash();
    if (!hash || !bcrypt.compareSync(password, hash)) {
      return redirectWithError(request, "Invalid password");
    }

    const token = await createToken();
    const redirectUrl = new URL("/admin", getBaseUrl(request));
    const response = NextResponse.redirect(redirectUrl);
    response.cookies.set(createSessionCookie(token));
    return response;
  } catch {
    return redirectWithError(request, "Invalid password");
  }
}

function getBaseUrl(request: NextRequest): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

function redirectWithError(request: NextRequest, message: string) {
  const url = new URL("/admin/login", getBaseUrl(request));
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}
