import { cookies } from "next/headers";
import { Group, Stack, Text } from "@mantine/core";
import { AdminPanel } from "@/components/AdminPanel";
import { LinkCard } from "@/components/LinkCard";
import { driveFolderPath } from "@/lib/env";
import { DriveError, isDriveConfigured, resolveDataFolderId } from "@/lib/drive";
import { centsToEuros } from "@/lib/format";
import { getProducts, getSettings } from "@/lib/repo";
import { ONE_TIME_TOKEN_COOKIE } from "@/lib/session";

export const dynamic = "force-dynamic";

const OAUTH_ERRORS: Record<string, string> = {
  state_invalide: "La vérification de sécurité (state) a échoué. Réessayez.",
  echange_refuse: "Google a refusé l'échange du code d'autorisation.",
  pas_de_refresh_token:
    "Google n'a pas renvoyé de refresh token. Retirez l'accès de l'app sur myaccount.google.com/permissions puis réessayez.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ oauth_error?: string }>;
}) {
  const { oauth_error } = await searchParams;
  const cookieStore = await cookies();
  const oneTimeToken = cookieStore.get(ONE_TIME_TOKEN_COOKIE)?.value ?? null;

  const configured = isDriveConfigured();
  let driveOk = false;
  let driveMessage: string | null = null;
  let folderFound = false;
  let budget = { monthlyEuros: null as number | null, weeklyEuros: null as number | null };
  let productCount = 0;

  if (configured) {
    try {
      const folderId = await resolveDataFolderId();
      driveOk = true;
      folderFound = folderId !== null;
      if (folderFound) {
        const [settings, productsFile] = await Promise.all([getSettings(), getProducts()]);
        productCount = productsFile.products.length;
        budget = {
          monthlyEuros:
            settings.budget.monthly !== null ? centsToEuros(settings.budget.monthly) : null,
          weeklyEuros:
            settings.budget.weekly !== null ? centsToEuros(settings.budget.weekly) : null,
        };
      }
    } catch (err) {
      if (err instanceof DriveError) driveMessage = err.message;
      else throw err;
    }
  }

  return (
    <Stack gap="lg">
      <AdminPanel
        configured={configured}
        driveOk={driveOk}
        driveMessage={driveMessage}
        folderPath={driveFolderPath()}
        folderFound={folderFound}
        oneTimeToken={oneTimeToken}
        oauthError={
          oauth_error ? (OAUTH_ERRORS[oauth_error] ?? `Erreur : ${oauth_error}`) : null
        }
        budget={budget}
      />
      {folderFound && (
        <LinkCard href="/admin/produits">
          <Group justify="space-between" wrap="nowrap">
            <div>
              <Text fw={600}>Catalogue produits</Text>
              <Text size="xs" c="dimmed">
                Rechercher et renommer les produits
              </Text>
            </div>
            <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
              {productCount} produit{productCount > 1 ? "s" : ""} ›
            </Text>
          </Group>
        </LinkCard>
      )}
    </Stack>
  );
}
