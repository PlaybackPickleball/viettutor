import { NextResponse } from "next/server";
import { requireSingAdmin } from "@/lib/karaoke/adminAuth";
import { readTranslationUsage } from "@/lib/quickTranslate/translateStore";

export const runtime = "nodejs";

/** Admin-only translation usage. Never expose this payload to anonymous visitors. */
export async function GET(request: Request) {
  const admin = await requireSingAdmin(request);
  if (admin instanceof Response) return admin;

  try {
    const usage = await readTranslationUsage();
    return NextResponse.json(
      { ok: true, usage },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, message: "Usage is unavailable right now." },
      { status: 503, headers: { "cache-control": "private, no-store" } },
    );
  }
}
