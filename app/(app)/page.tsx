import { Badge, Group, Stack, Text, Title } from "@mantine/core";
import { DriveAlert } from "@/components/DriveAlert";
import { LinkButton } from "@/components/LinkButton";
import { LinkCard } from "@/components/LinkCard";
import { StatCard } from "@/components/StatCard";
import { currentMonth, mondayOf, monthOf, previousMonth } from "@/lib/dates";
import { DriveError } from "@/lib/drive";
import { formatCents, formatDate, todayIso } from "@/lib/format";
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

  const month = currentMonth();
  try {
    const [settings, current, previous] = await Promise.all([
      getSettings(),
      getMonthEntries(month),
      getMonthEntries(previousMonth(month)),
    ]);
    budget = settings.budget;
    entries = [...current, ...previous];
  } catch (err) {
    if (err instanceof DriveError) driveError = err.message;
    else throw err;
  }

  const today = todayIso();
  const monday = mondayOf(today);

  const monthTotal = entries
    .filter((e) => monthOf(e.date) === month)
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
        <StatCard label="Cette semaine" total={weekTotal} budget={budget.weekly} />
        <StatCard label="Ce mois" total={monthTotal} budget={budget.monthly} />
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
