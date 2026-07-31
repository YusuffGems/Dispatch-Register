import { google } from "googleapis";
import { cookies } from "next/headers";

/** The single backup file we keep in the user's Drive. */
export const BACKUP_FILENAME = "dispatch-register-backup.json";
const TOKEN_COOKIE = "dr_google_tokens";

export function oauthClient() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) {
    throw new Error("Google credentials are not set. Copy .env.example to .env.local and fill it in.");
  }
  return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
}

/**
 * Scope: full Drive access.
 * The narrower "drive.file" scope only reaches files this app itself created, so it
 * cannot write into a folder you made by hand and pasted the link for. Uploading a
 * submission into that folder needs the broader "drive" scope. You are the only
 * (test) user of your own OAuth app, so this stays private to you.
 */
export const SCOPES = ["https://www.googleapis.com/auth/drive"];

export async function saveTokens(tokens: unknown) {
  const jar = await cookies();
  jar.set(TOKEN_COOKIE, JSON.stringify(tokens), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180, // 180 days
  });
}

export async function clearTokens() {
  const jar = await cookies();
  jar.delete(TOKEN_COOKIE);
}

/** Returns an authorised client, or null if the user has not connected Drive. */
export async function authedClient() {
  const jar = await cookies();
  const raw = jar.get(TOKEN_COOKIE)?.value;
  if (!raw) return null;
  try {
    const client = oauthClient();
    client.setCredentials(JSON.parse(raw));
    return client;
  } catch {
    return null;
  }
}

/** Find the id of our backup file if it already exists. */
async function findBackupId(auth: ReturnType<typeof oauthClient>) {
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.list({
    q: `name='${BACKUP_FILENAME}' and trashed=false`,
    fields: "files(id, modifiedTime)",
    spaces: "drive",
    pageSize: 1,
  });
  return res.data.files?.[0]?.id ?? null;
}

/** Create or overwrite the backup file. Returns the file id. */
export async function upsertBackup(auth: ReturnType<typeof oauthClient>, json: string) {
  const drive = google.drive({ version: "v3", auth });
  const existingId = await findBackupId(auth);
  const media = { mimeType: "application/json", body: json };

  if (existingId) {
    await drive.files.update({ fileId: existingId, media });
    return existingId;
  }
  const created = await drive.files.create({
    requestBody: { name: BACKUP_FILENAME, mimeType: "application/json" },
    media,
    fields: "id",
  });
  return created.data.id!;
}

/** Read the backup file's contents, or null if none exists yet. */
export async function readBackup(auth: ReturnType<typeof oauthClient>) {
  const id = await findBackupId(auth);
  if (!id) return null;
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.get({ fileId: id, alt: "media" }, { responseType: "text" });
  return res.data as unknown as string;
}

/** Upload one file into a given Drive folder. Returns the file id and a shareable view link. */
export async function uploadToFolder(
  auth: ReturnType<typeof oauthClient>,
  folderId: string,
  filename: string,
  mimeType: string,
  body: NodeJS.ReadableStream
) {
  const drive = google.drive({ version: "v3", auth });
  const created = await drive.files.create({
    requestBody: { name: filename, parents: folderId ? [folderId] : undefined },
    media: { mimeType, body },
    fields: "id, name, webViewLink",
  });
  return { id: created.data.id!, name: created.data.name!, link: created.data.webViewLink || "" };
}
