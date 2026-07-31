import { NextRequest, NextResponse } from "next/server";
import { oauthClient, saveTokens } from "@/lib/google";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const base = new URL(req.url).origin;
  if (!code) return NextResponse.redirect(new URL("/register?drive=error", base));
  try {
    const client = oauthClient();
    const { tokens } = await client.getToken(code);
    await saveTokens(tokens);
    return NextResponse.redirect(new URL("/register?drive=connected", base));
  } catch {
    return NextResponse.redirect(new URL("/register?drive=error", base));
  }
}
