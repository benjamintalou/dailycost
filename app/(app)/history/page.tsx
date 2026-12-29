import {
  Accordion,
  AccordionControl,
  AccordionItem,
  AccordionPanel,
  Badge,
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

type WeekKind = "current" | "upcoming" | "past";

type Week = {
  monday: string;
  sunday: string;
  entries: Entry[];
  estimated: number;
  total: number;
  doneCount: number;
};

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

// Accent visuel par type de semaine : couleur + libellé (jamais la couleur seule).
const KIND_STYLE: Record<WeekKind, { accent: string | null; badge: string | null; color: string }> = {
  current: { accent: "var(--mantine-color-green-6)", badge: "En cours", color: "green" },
  upcoming: { accent: "var(--mantine-color-blue-5)", badge: "À venir", color: "blue" },
  past: { accent: null, badge: null, color: "gray" },
};

function WeekAccordion({
  weeks,
  kind,
  weeklyBudget,
}: {
  weeks: Week[];
  kind: WeekKind;
  weeklyBudget: number | null;
}) {
  const style = KIND_STYLE[kind];
  return (
    <Accordion multiple variant="separated" radius="md">
      {weeks.map((w) => {
        const over = weeklyBudget !== null && w.total > weeklyBudget;
        const nothingDone = w.doneCount === 0;
        return (
          <AccordionItem
            key={w.monday}
            value={w.monday}
            style={
              style.accent
                ? { borderInlineStart: `3px solid ${style.accent}` }
                : undefined
            }
          >
            <AccordionControl>
              <Group justify="space-between" wrap="nowrap" gap="xs" pr={4}>
                <div style={{ minWidth: 0 }}>
                  <Group gap={6} wrap="nowrap">
                    <Text fw={600} size="sm">
                      {formatPeriod(w.monday, w.sunday)}
                    </Text>
                    {style.badge && (
                      <Badge size="xs" variant="light" color={style.color}>
                        {style.badge}
                      </Badge>
                    )}
                  </Group>
                  <Text size="xs" c="dimmed">
                    {w.entries.length} achat{w.entries.length > 1 ? "s" : ""} · estimé{" "}
                    {formatCents(w.estimated)}
                  </Text>
                </div>
                <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <Text fw={700} c={nothingDone ? "dimmed" : over ? "red.7" : undefined}>
                    {nothingDone ? `≈ ${formatCents(w.estimated)}` : formatCents(w.total)}
                  </Text>
                  {weeklyBudget !== null && (
                    <Text size="xs" c={over ? "red.7" : "dimmed"}>
                      budget {formatCents(weeklyBudget)}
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

  // Regroupement par semaine (lundi-dimanche).
  const byWeek = new Map<string, Entry[]>();
  for (const e of [...byMonth.values()].flat()) {
    const key = mondayOf(e.date);
    const list = byWeek.get(key) ?? [];
    list.push(e);
    byWeek.set(key, list);
  }

  const weeks: Week[] = [...byWeek.entries()].map(([monday, entries]) => {
    const done = entries.filter((e) => entryAmount(e) !== null);
    return {
      monday,
      sunday: sundayOf(monday),
      entries: entries.slice().sort((a, b) => (a.date < b.date ? 1 : -1)),
      estimated: entries.reduce((s, e) => s + expectedAmount(e), 0),
      total: done.reduce((s, e) => s + (entryAmount(e) ?? 0), 0),
      doneCount: done.length,
    };
  });

  const thisWeek = currentWeek();
  // Semaine en cours d'abord, puis les semaines à venir (la plus proche en
  // premier), puis les semaines passées (la plus récente en premier).
  const current = weeks.filter((w) => w.monday === thisWeek);
  const upcoming = weeks
    .filter((w) => w.monday > thisWeek)
    .sort((a, b) => (a.monday < b.monday ? -1 : 1));
  const past = weeks
    .filter((w) => w.monday < thisWeek)
    .sort((a, b) => (a.monday < b.monday ? 1 : -1));

  const sections: Array<{ kind: WeekKind; title: string; weeks: Week[] }> = [
    { kind: "current", title: "Semaine en cours", weeks: current },
    { kind: "upcoming", title: "À venir", weeks: upcoming },
    { kind: "past", title: "Semaines passées", weeks: past },
  ];

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Aperçu</Title>
        <Text size="xs" c="dimmed">
          Par semaine, du lundi au dimanche. Estimé : total prévu des courses
          (y compris à venir) ; réalisé : ce qui a été payé.
        </Text>
      </div>

      {weeks.length === 0 && (
        <Text c="dimmed">Aucun achat enregistré pour le moment.</Text>
      )}

      {sections
        .filter((s) => s.weeks.length > 0)
        .map((s) => (
          <Stack key={s.kind} gap="xs">
            <Title order={4}>{s.title}</Title>
            <WeekAccordion weeks={s.weeks} kind={s.kind} weeklyBudget={budget.weekly} />
          </Stack>
        ))}
    </Stack>
  );
}
