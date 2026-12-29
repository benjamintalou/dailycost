"use client";

import { useMemo, useState } from "react";
import {
  Button,
  Group,
  Loader,
  Pagination,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
} from "@mantine/core";
import { formatCents } from "@/lib/format";
import { IconSearch } from "@/components/icons";

export type ProductRow = {
  id: string;
  name: string;
  lastPrice: number;
};

const PAGE_SIZE = 20;

type Status = "idle" | "saving" | "saved" | "error";

type Row = ProductRow & {
  draft: string;
  status: Status;
  error: string | null;
};

/** Minuscules sans accents, pour une recherche tolérante. */
function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function ProductsTable({ products }: { products: ProductRow[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    products
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((p) => ({ ...p, draft: p.name, status: "idle", error: null })),
  );
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = fold(query.trim());
    return q ? rows.filter((r) => fold(r.name).includes(q)) : rows;
  }, [rows, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function patchRow(id: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  async function save(row: Row) {
    const name = row.draft.trim();
    // Vide ou inchangé : on remet simplement le nom enregistré.
    if (!name || name === row.name) {
      patchRow(row.id, { draft: row.name, status: "idle", error: null });
      return;
    }
    patchRow(row.id, { status: "saving", error: null });
    try {
      const res = await fetch(`/api/products/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        patchRow(row.id, { name, draft: name, status: "saved", error: null });
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      patchRow(row.id, { status: "error", error: data?.error ?? "Erreur d'enregistrement" });
    } catch {
      patchRow(row.id, { status: "error", error: "Erreur réseau" });
    }
  }

  return (
    <Stack gap="sm">
      <TextInput
        placeholder="Rechercher un produit…"
        aria-label="Rechercher un produit"
        leftSection={<IconSearch size={16} />}
        value={query}
        onChange={(e) => {
          setQuery(e.currentTarget.value);
          setPage(1);
        }}
      />

      <Text size="xs" c="dimmed">
        {query.trim()
          ? `${filtered.length} résultat${filtered.length > 1 ? "s" : ""} sur ${rows.length} produits`
          : `${rows.length} produit${rows.length > 1 ? "s" : ""}. Modifiez un nom puis
             validez avec Entrée (ou en quittant le champ).`}
      </Text>

      {filtered.length === 0 ? (
        <Paper withBorder p="lg" radius="md">
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              Aucun produit ne correspond à « {query.trim()} ».
            </Text>
            <Button size="xs" variant="light" onClick={() => setQuery("")}>
              Effacer la recherche
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Paper withBorder p="xs" radius="md">
          <Table verticalSpacing={4} horizontalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Produit</Table.Th>
                <Table.Th style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  Dernier prix
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {visible.map((row) => (
                <Table.Tr key={row.id}>
                  <Table.Td>
                    <TextInput
                      size="sm"
                      variant="filled"
                      aria-label={`Nom du produit ${row.name}`}
                      value={row.draft}
                      onChange={(e) =>
                        patchRow(row.id, {
                          draft: e.currentTarget.value,
                          status: "idle",
                          error: null,
                        })
                      }
                      onBlur={() => save(row)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                        if (e.key === "Escape") {
                          patchRow(row.id, { draft: row.name, status: "idle", error: null });
                        }
                      }}
                      rightSection={
                        row.status === "saving" ? (
                          <Loader size={14} />
                        ) : row.status === "saved" ? (
                          <Text c="green.7" size="sm" aria-label="Enregistré">
                            ✓
                          </Text>
                        ) : null
                      }
                      error={row.error}
                    />
                  </Table.Td>
                  <Table.Td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <Text size="sm" c="dimmed">
                      {formatCents(row.lastPrice)}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Paper>
      )}

      {pageCount > 1 && (
        <Group justify="center">
          <Pagination value={safePage} onChange={setPage} total={pageCount} size="sm" />
        </Group>
      )}
    </Stack>
  );
}
