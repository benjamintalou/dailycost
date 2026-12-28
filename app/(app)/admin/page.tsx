import { cookies } from "next/headers";
import { Stack } from "@mantine/core";
import { AdminPanel } from "@/components/AdminPanel";
import { ProductsTable, type ProductRow } from "@/components/ProductsTable";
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
  let products: ProductRow[] = [];

  if (configured) {
    try {
      const folderId = await resolveDataFolderId();
      driveOk = true;
      folderFound = folderId !== null;
      if (folderFound) {
        const [settings, productsFile] = await Promise.all([getSettings(), getProducts()]);
        products = productsFile.products.map((p) => ({
          id: p.id,
          name: p.name,
          lastPrice: p.lastPrice,
        }));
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
      {products.length > 0 && <ProductsTable products={products} />}
    </Stack>
  );
}
