import { DriveAlert } from "@/components/DriveAlert";
import { NewEntry } from "@/components/NewEntry";
import { currentMonth, previousMonth } from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import { getCatalog } from "@/lib/repo";
import type { Catalog } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;

  let catalog: Catalog = { products: [], stores: [], buyers: [] };
  let driveError: string | null = null;
  try {
    const month = currentMonth();
    catalog = await getCatalog([month, previousMonth(month)]);
  } catch (err) {
    if (err instanceof DriveError) driveError = err.message;
    else throw err;
  }

  return (
    <>
      {driveError && <DriveAlert message={driveError} />}
      <NewEntry catalog={catalog} initialMode={mode ?? "course"} />
    </>
  );
}
