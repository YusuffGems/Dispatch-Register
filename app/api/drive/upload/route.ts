import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { authedClient, uploadToFolder } from "@/lib/google";

export const runtime = "nodejs";

/** Accepts multipart form-data: `file` (the upload) and `folderId` (destination). */
export async function POST(req: NextRequest) {
  const client = await authedClient();
  if (!client) return NextResponse.json({ error: "not_connected" }, { status: 401 });

  try {
    const form = await req.formData();
    const file = form.get("file");
    const folderId = String(form.get("folderId") || "");

    if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
    if (!folderId) return NextResponse.json({ error: "no_folder" }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    const stream = Readable.from(buffer);
    const result = await uploadToFolder(client, folderId, file.name, file.type || "application/octet-stream", stream);

    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "upload_failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
