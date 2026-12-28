import {
  Badge,
  Group,
  Paper,
  Stack,
  Table,
  TableTbody,
  TableTd,
  TableTr,
  Text,
  Title,
} from "@mantine/core";
import { DriveAlert } from "@/components/DriveAlert";
import { LinkCard } from "@/components/LinkCard";
import {
  monthOf,
  statsMonthOf,
  statsMonthRange,
  statsMonthWeekCount,
  sundayOf,
} from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import { formatCents, formatDate, formatMonth, formatPeriod } from "@/lib/format";
import { getAllEntries, getSettings } from "@/lib/repo";
import { weeklyTotals } from "@/lib/stats";
import {
  entryAmount,
  estimatedTotal,
  type CourseEntry,
  type Entry,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function BudgetBadge({ total, budget }: { total: number; budget: number | null }) {
  if (budget === null) return null;
  const over = total > budget;
  return (
    <Badge color={over ? "red" : "green"} variant="light">
      {over
        ? `+${formatCents(total - budget)} / budget ${formatCents(budget)}`
        : `sous budget (${formatCents(budget)})`}
    </Badge>
  );
}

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

  const all = [...byMonth.values()].flat();
  const pending = all
    .filter((e): e is CourseEntry => e.type === "course" && e.status === "prevue")
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const weeks = weeklyTotals(all).slice(0, 8);

  // Regroupement par mois statistique : semaines entières (lundi-dimanche),
  // chaque semaine comptant dans le mois où tombe son dimanche.
  const byStatsMonth = new Map<string, Entry[]>();
  for (const e of all) {
    const key = statsMonthOf(e.date);
    const list = byStatsMonth.get(key) ?? [];
    list.push(e);
    byStatsMonth.set(key, list);
  }

  const months = [...byStatsMonth.entries()]
    .map(([month, entries]) => {
      const done = entries.filter((e) => entryAmount(e) !== null);
      return {
        month,
        range: statsMonthRange(month),
        weeks: statsMonthWeekCount(month),
        entries: entries
          .slice()
          .sort((a, b) => (a.date < b.date ? 1 : -1)),
        total: done.reduce((s, e) => s + (entryAmount(e) ?? 0), 0),
        count: done.length,
      };
    })
    .filter((m) => m.entries.length > 0)
    .sort((a, b) => (a.month < b.month ? 1 : -1));

  return (
    <Stack gap="lg">
      <Title order={2}>Historique</Title>

      {pending.length > 0 && (
        <Stack gap="xs">
          <Title order={4}>À venir</Title>
          {pending.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </Stack>
      )}

      <Paper withBorder p="md" radius="md">
        <Title order={4} mb={4}>
          Par semaine
        </Title>
        <Text size="xs" c="dimmed" mb="xs">
          Semaines du lundi au dimanche. Chaque semaine compte dans le mois où
          tombe son dimanche : la semaine du 28/12 au 03/01 appartient à
          janvier.
        </Text>
        {weeks.length === 0 ? (
          <Text c="dimmed" size="sm">
            Aucune dépense enregistrée.
          </Text>
        ) : (
          <Table verticalSpacing={6}>
            <TableTbody>
              {weeks.map((w) => {
                const over = budget.weekly !== null && w.total > budget.weekly;
                return (
                  <TableTr key={w.key}>
                    <TableTd>{formatPeriod(w.key, sundayOf(w.key))}</TableTd>
                    <TableTd style={{ textAlign: "right" }}>
                      <Text fw={600} c={over ? "red.7" : undefined} component="span">
                        {formatCents(w.total)}
                      </Text>
                      {budget.weekly !== null && (
                        <Text size="xs" c={over ? "red.7" : "dimmed"}>
                          budget {formatCents(budget.weekly)}
                        </Text>
                      )}
                    </TableTd>
                  </TableTr>
                );
              })}
            </TableTbody>
          </Table>
        )}
      </Paper>

      {months.length === 0 && (
        <Text c="dimmed">Aucun achat enregistré pour le moment.</Text>
      )}

      {months.map(({ month, range, weeks: weekCount, entries, total, count }) => (
        <Stack key={month} gap="xs">
          <Group justify="space-between" align="baseline">
            <Title order={4}>{formatMonth(month)}</Title>
            <Group gap="xs">
              <BudgetBadge
                total={total}
                budget={budget.weekly !== null ? budget.weekly * weekCount : null}
              />
              <Text fw={700}>{formatCents(total)}</Text>
            </Group>
          </Group>
          <Text size="xs" c="dimmed" mt={-8}>
            {formatPeriod(range.start, range.end)} · {weekCount} semaines ·{" "}
            {count} achat{count > 1 ? "s" : ""}
          </Text>
          {entries.map((e) => (
            <EntryRow key={e.id} entry={e} />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}
