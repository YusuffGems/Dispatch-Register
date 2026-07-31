import { NextRequest, NextResponse } from "next/server";
import { authedClient, upsertBackup } from "@/lib/google";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const client = await authedClient();
  if (!client) return NextResponse.json({ error: "not_connected" }, { status: 401 });
  try {
    const body = await req.json();
    const json = JSON.stringify(body, null, 2);
    const id = await upsertBackup(client, json);
    return NextResponse.json({ ok: true, id, savedAt: new Date().toISOString() });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "save_failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
