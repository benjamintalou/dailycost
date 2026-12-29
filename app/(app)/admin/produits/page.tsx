import { Stack, Text, Title } from "@mantine/core";
import { DriveAlert } from "@/components/DriveAlert";
import { ProductsTable } from "@/components/ProductsTable";
import { DriveError } from "@/lib/drive";
import { getProducts } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function ProduitsPage() {
  let products: { id: string; name: string; lastPrice: number }[] = [];

  try {
    const file = await getProducts();
    products = file.products.map((p) => ({
      id: p.id,
      name: p.name,
      lastPrice: p.lastPrice,
    }));
  } catch (err) {
    if (err instanceof DriveError) return <DriveAlert message={err.message} />;
    throw err;
  }

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Catalogue produits</Title>
        <Text size="xs" c="dimmed">
          Les noms alimentent l&apos;autocomplétion et l&apos;historique des prix
          par magasin.
        </Text>
      </div>
      {products.length === 0 ? (
        <Text c="dimmed">
          Aucun produit pour le moment : le catalogue se remplit à la clôture des
          courses.
        </Text>
      ) : (
        <ProductsTable products={products} />
      )}
    </Stack>
  );
}
