import { notFound } from "next/navigation";
import { CourseView } from "@/components/CourseView";
import { DepenseView } from "@/components/DepenseView";
import { DriveAlert } from "@/components/DriveAlert";
import { currentMonth, previousMonth } from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import { findEntry, getCatalog } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function EntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const { id } = await params;
  const { m } = await searchParams;

  try {
    const hint = m && /^\d{4}-\d{2}$/.test(m) ? m : undefined;
    const [found, catalog] = await Promise.all([
      findEntry(id, hint),
      getCatalog([currentMonth(), previousMonth(currentMonth())]),
    ]);
    if (!found) notFound();

    if (found.entry.type === "course") {
      return (
        <CourseView
          key={found.entry.id}
          entry={found.entry}
          month={found.month}
          catalog={catalog}
        />
      );
    }
    return (
      <DepenseView
        key={found.entry.id}
        entry={found.entry}
        month={found.month}
        catalog={catalog}
      />
    );
  } catch (err) {
    if (err instanceof DriveError) return <DriveAlert message={err.message} />;
    throw err;
  }
}
