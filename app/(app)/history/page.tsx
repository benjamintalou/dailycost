import {
  Accordion,
  AccordionControl,
  AccordionItem,
  AccordionPanel,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { DriveAlert } from "@/components/DriveAlert";
import { LinkCard } from "@/components/LinkCard";
import { currentWeek, mondayOf, monthOf, sundayOf } from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import { formatCents, formatDate, formatPeriod } from "@/lib/format";
import { getAllEntries, getSettings } from "@/lib/repo";
import {
  entryAmount,
  estimatedTotal,
  type CourseEntry,
  type Entry,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function EntryRow({ entry }: { entry: Entry }) {
  const amount = entryAmount(entry);
  const isPending = entry.type === "course" && entry.status === "prevue";
  return (
    <LinkCard href={`/courses/${entry.id}?m=${monthOf(entry.date)}`} padding="sm">
      <Group justify="space-between" wrap="nowrap">
        <div style={{ minWidth: 0 }}>
          <Text fw={600} truncate>
            {entry.store}
          </Text>
          <Text size="xs" c="dimmed">
            {formatDate(entry.date)} ·{" "}
            {entry.type === "depense"
              ? "dépense rapide"
              : `${entry.items.length} article${entry.items.length > 1 ? "s" : ""}`}
            {entry.buyer ? ` · par ${entry.buyer}` : ""}
            {isPending ? " · prévue" : ""}
          </Text>
        </div>
        <Text fw={600} c={isPending ? "dimmed" : undefined} style={{ whiteSpace: "nowrap" }}>
          {isPending
            ? `≈ ${formatCents(estimatedTotal(entry as CourseEntry))}`
            : formatCents(amount ?? 0)}
        </Text>
      </Group>
    </LinkCard>
  );
}

/** Montant attendu d'une entrée : estimation pour une course, montant pour une dépense. */
function expectedAmount(entry: Entry): number {
  return entry.type === "depense" ? entry.amount : estimatedTotal(entry);
}

export default async function HistoryPage() {
  let byMonth = new Map<string, Entry[]>();
  let budget: { monthly: number | null; weekly: number | null } = {
    monthly: null,
    weekly: null,
  };

  try {
    const [entries, settings] = await Promise.all([getAllEntries(), getSettings()]);
    byMonth = entries;
    budget = settings.budget;
  } catch (err) {
    if (err instanceof DriveError) return <DriveAlert message={err.message} />;
    throw err;
  }

  // Regroupement par semaine (lundi-dimanche), de la plus récente à la plus ancienne.
  const byWeek = new Map<string, Entry[]>();
  for (const e of [...byMonth.values()].flat()) {
    const key = mondayOf(e.date);
    const list = byWeek.get(key) ?? [];
    list.push(e);
    byWeek.set(key, list);
  }

  const weeks = [...byWeek.entries()]
    .map(([monday, entries]) => {
      const done = entries.filter((e) => entryAmount(e) !== null);
      return {
        monday,
        sunday: sundayOf(monday),
        entries: entries.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
        estimated: entries.reduce((s, e) => s + expectedAmount(e), 0),
        total: done.reduce((s, e) => s + (entryAmount(e) ?? 0), 0),
        doneCount: done.length,
      };
    })
    .sort((a, b) => (a.monday < b.monday ? 1 : -1));

  const thisWeek = currentWeek();

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Historique</Title>
        <Text size="xs" c="dimmed">
          Par semaine, du lundi au dimanche. Estimé : total prévu des courses
          (y compris à venir) ; réalisé : ce qui a été payé.
        </Text>
      </div>

      {weeks.length === 0 && (
        <Text c="dimmed">Aucun achat enregistré pour le moment.</Text>
      )}

      <Accordion multiple defaultValue={[thisWeek]} variant="separated" radius="md">
        {weeks.map((w) => {
          const over = budget.weekly !== null && w.total > budget.weekly;
          const nothingDone = w.doneCount === 0;
          return (
            <AccordionItem key={w.monday} value={w.monday}>
              <AccordionControl>
                <Group justify="space-between" wrap="nowrap" gap="xs" pr={4}>
                  <div style={{ minWidth: 0 }}>
                    <Text fw={600} size="sm">
                      {formatPeriod(w.monday, w.sunday)}
                      {w.monday === thisWeek ? " · en cours" : ""}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {w.entries.length} achat{w.entries.length > 1 ? "s" : ""} ·
                      estimé {formatCents(w.estimated)}
                    </Text>
                  </div>
                  <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <Text fw={700} c={nothingDone ? "dimmed" : over ? "red.7" : undefined}>
                      {nothingDone ? `≈ ${formatCents(w.estimated)}` : formatCents(w.total)}
                    </Text>
                    {budget.weekly !== null && (
                      <Text size="xs" c={over ? "red.7" : "dimmed"}>
                        budget {formatCents(budget.weekly)}
                      </Text>
                    )}
                  </div>
                </Group>
              </AccordionControl>
              <AccordionPanel>
                <Stack gap="xs">
                  {w.entries.map((e) => (
                    <EntryRow key={e.id} entry={e} />
                  ))}
                </Stack>
              </AccordionPanel>
            </AccordionItem>
          );
        })}
      </Accordion>
    </Stack>
  );
}
