import { NextResponse } from "next/server";
import { oauthClient, SCOPES } from "@/lib/google";

export const runtime = "nodejs";

export async function GET() {
  try {
    const url = oauthClient().generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: SCOPES,
    });
    return NextResponse.redirect(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Google is not configured.";
    return NextResponse.redirect(
      new URL(`/register?drive=error&reason=${encodeURIComponent(msg)}`, process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000")
    );
  }
}
