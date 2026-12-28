import { Paper, Text } from "@mantine/core";
import { formatCents } from "@/lib/format";

export function StatCard({
  label,
  sublabel,
  total,
  budget,
}: {
  label: string;
  sublabel?: string;
  total: number;
  budget: number | null;
}) {
  const over = budget !== null && total > budget;
  return (
    <Paper withBorder p="md" radius="md" style={{ flex: 1 }}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      {sublabel && (
        <Text size="xs" c="dimmed">
          {sublabel}
        </Text>
      )}
      <Text size="xl" fw={700} c={budget === null ? undefined : over ? "red.7" : "green.7"}>
        {formatCents(total)}
      </Text>
      {budget !== null && (
        <Text size="xs" c={over ? "red.7" : "dimmed"}>
          {over
            ? `Dépassement de ${formatCents(total - budget)} (budget ${formatCents(budget)})`
            : `Budget : ${formatCents(budget)} — reste ${formatCents(budget - total)}`}
        </Text>
      )}
    </Paper>
  );
}
