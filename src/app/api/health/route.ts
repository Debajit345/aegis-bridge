import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim()
  );
  const defaultModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  return NextResponse.json({
    status: "ok",
    hasServerKey,
    defaultModel,
  });
}
