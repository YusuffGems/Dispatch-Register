import { NextResponse } from "next/server";
import { authedClient } from "@/lib/google";

export const runtime = "nodejs";

export async function GET() {
  const client = await authedClient();
  return NextResponse.json({ connected: !!client });
}
