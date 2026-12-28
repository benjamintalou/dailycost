"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Badge,
  Button,
  Code,
  CopyButton,
  Group,
  NumberInput,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { eurosToCents } from "@/lib/format";

type Props = {
  configured: boolean;
  driveOk: boolean;
  driveMessage: string | null;
  folderPath: string;
  folderFound: boolean;
  oneTimeToken: string | null;
  oauthError: string | null;
  budget: { monthlyEuros: number | null; weeklyEuros: number | null };
};

export function AdminPanel(props: Props) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [weekly, setWeekly] = useState<number | string>(props.budget.weeklyEuros ?? "");

  async function createFolder() {
    setCreating(true);
    try {
      await fetch("/api/admin/folder", { method: "POST" });
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function tokenCopied() {
    await fetch("/api/admin/token-copied", { method: "POST" });
    router.refresh();
  }

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          budget: {
            monthly: null,
            weekly: weekly === "" ? null : eurosToCents(Number(weekly)),
          },
        }),
      });
      if (res.ok) setSavedAt(Date.now());
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack gap="lg">
      <Title order={2}>Administration</Title>

      {props.oauthError && (
        <Alert color="red" variant="light" title="Erreur OAuth Google">
          {props.oauthError}
        </Alert>
      )}

      {props.oneTimeToken && (
        <Alert color="green" variant="light" title="Connexion Google réussie">
          <Stack gap="xs">
            <Text size="sm">
              Collez ce refresh token dans la variable d&apos;environnement{" "}
              <Code>GOOGLE_REFRESH_TOKEN</Code> (Vercel → Settings → Environment
              Variables), puis redéployez. Il n&apos;est affiché qu&apos;une seule fois.
            </Text>
            <Code block style={{ wordBreak: "break-all" }}>
              {props.oneTimeToken}
            </Code>
            <Group>
              <CopyButton value={props.oneTimeToken}>
                {({ copied, copy }) => (
                  <Button size="xs" variant="light" onClick={copy}>
                    {copied ? "Copié !" : "Copier le token"}
                  </Button>
                )}
              </CopyButton>
              <Button size="xs" variant="subtle" color="gray" onClick={tokenCopied}>
                J&apos;ai copié, masquer
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}

      <Paper withBorder p="md" radius="md">
        <Stack gap="sm">
          <Group justify="space-between">
            <Text fw={600}>Google Drive</Text>
            {props.configured && props.driveOk ? (
              <Badge color="green">Connecté</Badge>
            ) : props.configured ? (
              <Badge color="red">Erreur</Badge>
            ) : (
              <Badge color="orange">Non configuré</Badge>
            )}
          </Group>

          {!props.configured && (
            <Text size="sm" c="dimmed">
              Renseignez <Code>GOOGLE_CLIENT_ID</Code>, <Code>GOOGLE_CLIENT_SECRET</Code>{" "}
              puis lancez la connexion ci-dessous pour obtenir le{" "}
              <Code>GOOGLE_REFRESH_TOKEN</Code>.
            </Text>
          )}

          {props.driveMessage && (
            <Text size="sm" c="red.7">
              {props.driveMessage}
            </Text>
          )}

          <Group justify="space-between">
            <Text size="sm">
              Dossier de données : <Code>{props.folderPath}</Code>
            </Text>
            {props.configured &&
              props.driveOk &&
              (props.folderFound ? (
                <Badge color="green" variant="light">
                  Trouvé
                </Badge>
              ) : (
                <Badge color="orange" variant="light">
                  Introuvable
                </Badge>
              ))}
          </Group>

          <Group>
            <Button component="a" href="/api/auth/google" variant="light">
              Se connecter à Google Drive
            </Button>
            {props.configured && props.driveOk && !props.folderFound && (
              <Button onClick={createFolder} loading={creating}>
                Créer l&apos;arborescence
              </Button>
            )}
          </Group>
        </Stack>
      </Paper>

      <Paper withBorder p="md" radius="md">
        <form onSubmit={saveBudget}>
          <Stack gap="sm">
            <Text fw={600}>Budget cible</Text>
            <Text size="sm" c="dimmed">
              Laissez vide pour ne pas suivre de budget. Seul le budget
              hebdomadaire est utilisé : le mois regroupe des semaines
              entières (lundi-dimanche), son budget est donc le budget hebdo
              × son nombre de semaines (4 ou 5).
            </Text>
            <NumberInput
              label="Budget hebdomadaire (€)"
              placeholder="ex. 120"
              min={0}
              decimalScale={2}
              decimalSeparator=","
              value={weekly}
              onChange={setWeekly}
            />
            <NumberInput
              label="Budget mensuel (€)"
              description="Déduit du budget hebdomadaire selon le nombre de semaines du mois"
              placeholder={
                weekly === "" ? "—" : `${Number(weekly) * 4} à ${Number(weekly) * 5}`
              }
              disabled
              value=""
            />
            <Group>
              <Button type="submit" loading={saving} disabled={!props.driveOk}>
                Enregistrer
              </Button>
              {savedAt && (
                <Text size="sm" c="green.7">
                  Budget enregistré.
                </Text>
              )}
            </Group>
          </Stack>
        </form>
      </Paper>
    </Stack>
  );
}
