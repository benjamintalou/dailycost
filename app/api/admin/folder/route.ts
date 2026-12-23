import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { ensureDataFolder } from "@/lib/drive";

/** Crée l'arborescence DRIVE_FOLDER_PATH si elle n'existe pas. */
export async function POST() {
  try {
    const id = await ensureDataFolder();
    return NextResponse.json({ ok: true, folderId: id });
  } catch (err) {
    return handleApiError(err);
  }
}
