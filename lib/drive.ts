// Client Google Drive minimal (API REST v3, fetch natif), côté serveur uniquement.
// Auth : refresh token (GOOGLE_REFRESH_TOKEN) -> access tokens en mémoire.

import { driveFolderPath } from "./env";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export class DriveError extends Error {
  constructor(
    message: string,
    public code: "not_configured" | "auth_failed" | "api_error",
  ) {
    super(message);
    this.name = "DriveError";
  }
}

export function isDriveConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}

// ---------------------------------------------------------------------------
// Access token (cache mémoire au niveau module)
// ---------------------------------------------------------------------------

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (!isDriveConfigured()) {
    throw new DriveError(
      "Google Drive n'est pas configuré (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN).",
      "not_configured",
    );
  }
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.token;
  }
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    cachedToken = null;
    const body = await res.text();
    throw new DriveError(
      `Échec du rafraîchissement du token Google (${res.status}) : ${body}`,
      "auth_failed",
    );
  }
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return cachedToken.token;
}

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = await getAccessToken();
  const res = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new DriveError(`Erreur API Drive (${res.status}) : ${body}`, "api_error");
  }
  return res;
}

function escapeQuery(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

type DriveFile = { id: string; name: string };

async function listFiles(q: string): Promise<DriveFile[]> {
  const params = new URLSearchParams({
    q,
    fields: "files(id,name)",
    pageSize: "1000",
    spaces: "drive",
  });
  const res = await driveFetch(`${DRIVE_API}/files?${params}`);
  const data = (await res.json()) as { files: DriveFile[] };
  return data.files ?? [];
}

// ---------------------------------------------------------------------------
// Résolution du dossier de données (DRIVE_FOLDER_PATH), cache mémoire
// ---------------------------------------------------------------------------

const FOLDER_MIME = "application/vnd.google-apps.folder";
let cachedFolderId: { path: string; id: string } | null = null;

async function findChildFolder(parentId: string, name: string): Promise<string | null> {
  const files = await listFiles(
    `name = '${escapeQuery(name)}' and '${parentId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
  );
  return files[0]?.id ?? null;
}

/** Résout DRIVE_FOLDER_PATH en ID de dossier. Retourne null si un segment manque. */
export async function resolveDataFolderId(): Promise<string | null> {
  const path = driveFolderPath();
  if (cachedFolderId && cachedFolderId.path === path) return cachedFolderId.id;
  let parentId = "root";
  for (const segment of path.split("/").filter(Boolean)) {
    const id = await findChildFolder(parentId, segment);
    if (!id) return null;
    parentId = id;
  }
  cachedFolderId = { path, id: parentId };
  return parentId;
}

/** Crée les segments manquants de DRIVE_FOLDER_PATH et retourne l'ID du dossier final. */
export async function ensureDataFolder(): Promise<string> {
  const path = driveFolderPath();
  let parentId = "root";
  for (const segment of path.split("/").filter(Boolean)) {
    let id = await findChildFolder(parentId, segment);
    if (!id) {
      const res = await driveFetch(`${DRIVE_API}/files?fields=id`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: segment, mimeType: FOLDER_MIME, parents: [parentId] }),
      });
      id = ((await res.json()) as { id: string }).id;
    }
    parentId = id;
  }
  cachedFolderId = { path, id: parentId };
  return parentId;
}

async function requireDataFolderId(): Promise<string> {
  const id = await resolveDataFolderId();
  if (!id) {
    throw new DriveError(
      `Dossier Drive introuvable : ${driveFolderPath()}. Créez-le depuis /admin.`,
      "api_error",
    );
  }
  return id;
}

// ---------------------------------------------------------------------------
// Lecture / écriture de fichiers JSON dans le dossier de données
// ---------------------------------------------------------------------------

const fileIdCache = new Map<string, string>();

async function findFileId(name: string): Promise<string | null> {
  const cached = fileIdCache.get(name);
  if (cached) return cached;
  const folderId = await requireDataFolderId();
  const files = await listFiles(
    `name = '${escapeQuery(name)}' and '${folderId}' in parents and trashed = false`,
  );
  const id = files[0]?.id ?? null;
  if (id) fileIdCache.set(name, id);
  return id;
}

export async function readJsonFile<T>(name: string): Promise<T | null> {
  const id = await findFileId(name);
  if (!id) return null;
  try {
    const res = await driveFetch(`${DRIVE_API}/files/${id}?alt=media`);
    return (await res.json()) as T;
  } catch (err) {
    // Le fichier a pu être supprimé entre-temps : invalider le cache et réessayer une fois.
    if (err instanceof DriveError && err.code === "api_error") {
      fileIdCache.delete(name);
      const freshId = await findFileId(name);
      if (!freshId) return null;
      const res = await driveFetch(`${DRIVE_API}/files/${freshId}?alt=media`);
      return (await res.json()) as T;
    }
    throw err;
  }
}

export async function writeJsonFile(name: string, data: unknown): Promise<void> {
  const body = JSON.stringify(data, null, 2);
  const existingId = await findFileId(name);
  if (existingId) {
    await driveFetch(`${DRIVE_UPLOAD}/files/${existingId}?uploadType=media`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body,
    });
    return;
  }
  const folderId = await requireDataFolderId();
  const boundary = "cabascope-boundary";
  const multipart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name, parents: [folderId], mimeType: "application/json" }) +
    `\r\n--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    body +
    `\r\n--${boundary}--`;
  const res = await driveFetch(`${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
  const created = (await res.json()) as { id: string };
  fileIdCache.set(name, created.id);
}

/** Liste les noms de fichiers du dossier de données correspondant à un préfixe. */
export async function listDataFiles(prefix: string): Promise<string[]> {
  const folderId = await requireDataFolderId();
  const files = await listFiles(
    `'${folderId}' in parents and trashed = false and name contains '${escapeQuery(prefix)}'`,
  );
  return files
    .filter((f) => f.name.startsWith(prefix))
    .map((f) => f.name)
    .sort();
}
