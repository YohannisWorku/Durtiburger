import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  return NextResponse.redirect(new URL(`/uploads/${file}`, _request.url));
}
