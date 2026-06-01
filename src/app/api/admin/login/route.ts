import { NextRequest, NextResponse } from "next/server";
import { createToken, createSessionCookie } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let password: string;

    if (contentType.includes("application/json")) {
      const body = await request.json();
      password = body.password;
    } else {
      const formData = await request.formData();
      password = (formData.get("password") as string) || "";
    }

    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminPassword) {
      return redirectWithError(request, "Admin password not configured");
    }

    if (password !== adminPassword) {
      return redirectWithError(request, "Invalid password");
    }

    const token = await createToken();
    const redirectUrl = new URL("/admin", request.url);
    const response = NextResponse.redirect(redirectUrl);
    response.cookies.set(createSessionCookie(token));
    return response;
  } catch {
    return redirectWithError(request, "Invalid password");
  }
}

function redirectWithError(request: NextRequest, message: string) {
  const url = new URL("/admin/login", request.url);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url);
}
