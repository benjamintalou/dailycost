import { Badge, Group, Stack, Text, Title } from "@mantine/core";
import { DriveAlert } from "@/components/DriveAlert";
import { LinkButton } from "@/components/LinkButton";
import { LinkCard } from "@/components/LinkCard";
import { StatCard } from "@/components/StatCard";
import {
  currentMonth,
  currentStatsMonth,
  mondayOf,
  monthOf,
  previousMonth,
  statsMonthOf,
  statsMonthRange,
  statsMonthWeekCount,
  sundayOf,
} from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import {
  formatCents,
  formatDate,
  formatMonth,
  formatPeriod,
  todayIso,
} from "@/lib/format";
import { getMonthEntries, getSettings } from "@/lib/repo";
import {
  entryAmount,
  estimatedTotal,
  type CourseEntry,
  type Entry,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let entries: Entry[] = [];
  let budget: { monthly: number | null; weekly: number | null } = {
    monthly: null,
    weekly: null,
  };
  let driveError: string | null = null;

  // Mois statistique : semaines entières (lundi-dimanche), rattachées au
  // mois où tombe leur dimanche. Le 28/12/2026 appartient donc à janvier 2027.
  const statsMonth = currentStatsMonth();
  const civilMonth = currentMonth();
  // Fichiers stockés par mois civil : le mois statistique peut déborder sur
  // le mois civil voisin, on charge donc tous les mois concernés.
  const monthsToLoad = [
    ...new Set([
      civilMonth,
      previousMonth(civilMonth),
      statsMonth,
      previousMonth(statsMonth),
    ]),
  ];
  try {
    const [settings, ...monthFiles] = await Promise.all([
      getSettings(),
      ...monthsToLoad.map((m) => getMonthEntries(m)),
    ]);
    budget = settings.budget;
    entries = monthFiles.flat();
  } catch (err) {
    if (err instanceof DriveError) driveError = err.message;
    else throw err;
  }

  const today = todayIso();
  const monday = mondayOf(today);
  const monthRange = statsMonthRange(statsMonth);
  const monthWeeks = statsMonthWeekCount(statsMonth);
  // Seul le budget hebdomadaire fait foi : le budget du mois en découle,
  // selon son nombre de semaines (4 ou 5).
  const monthBudget = budget.weekly !== null ? budget.weekly * monthWeeks : null;

  const monthTotal = entries
    .filter((e) => statsMonthOf(e.date) === statsMonth)
    .reduce((sum, e) => sum + (entryAmount(e) ?? 0), 0);
  const weekTotal = entries
    .filter((e) => mondayOf(e.date) === monday)
    .reduce((sum, e) => sum + (entryAmount(e) ?? 0), 0);

  const pending = entries
    .filter((e): e is CourseEntry => e.type === "course" && e.status === "prevue")
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  return (
    <Stack gap="lg">
      {driveError && <DriveAlert message={driveError} />}

      <Group gap="md" grow>
        <StatCard
          label="Cette semaine"
          sublabel={formatPeriod(monday, sundayOf(today))}
          total={weekTotal}
          budget={budget.weekly}
        />
        <StatCard
          label={formatMonth(statsMonth)}
          sublabel={`${formatPeriod(monthRange.start, monthRange.end)} · ${monthWeeks} semaines`}
          total={monthTotal}
          budget={monthBudget}
        />
      </Group>

      <Group grow>
        <LinkButton href="/new" size="lg">
          Nouvelle course
        </LinkButton>
        <LinkButton href="/new?mode=depense" size="lg" variant="light">
          Dépense rapide
        </LinkButton>
      </Group>

      <Stack gap="sm">
        <Title order={3}>Courses prévues</Title>
        {pending.length === 0 && (
          <Text c="dimmed" size="sm">
            Aucune course prévue. Préparez votre prochaine liste !
          </Text>
        )}
        {pending.map((course) => (
          <LinkCard key={course.id} href={`/courses/${course.id}?m=${monthOf(course.date)}`}>
            <Group justify="space-between">
              <div>
                <Text fw={600}>{course.store}</Text>
                <Text size="sm" c="dimmed">
                  {formatDate(course.date)} · {course.items.length} article
                  {course.items.length > 1 ? "s" : ""}
                  {course.buyer ? ` · par ${course.buyer}` : ""}
                </Text>
              </div>
              <Badge variant="light" size="lg">
                ≈ {formatCents(estimatedTotal(course))}
              </Badge>
            </Group>
          </LinkCard>
        ))}
      </Stack>
    </Stack>
  );
}
