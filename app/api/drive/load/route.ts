import { NextResponse } from "next/server";
import { authedClient, readBackup } from "@/lib/google";

export const runtime = "nodejs";

export async function GET() {
  const client = await authedClient();
  if (!client) return NextResponse.json({ error: "not_connected" }, { status: 401 });
  try {
    const raw = await readBackup(client);
    if (!raw) return NextResponse.json({ empty: true });
    return NextResponse.json({ ok: true, data: JSON.parse(raw) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "load_failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
