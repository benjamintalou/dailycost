"use client";

import { useState } from "react";
import { Loader, Paper, Stack, Table, Text, TextInput } from "@mantine/core";
import { formatCents } from "@/lib/format";

export type ProductRow = {
  id: string;
  name: string;
  lastPrice: number;
};

type Status = "idle" | "saving" | "saved" | "error";

type Row = ProductRow & {
  draft: string;
  status: Status;
  error: string | null;
};

export function ProductsTable({ products }: { products: ProductRow[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    products
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "fr"))
      .map((p) => ({ ...p, draft: p.name, status: "idle", error: null })),
  );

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
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Text fw={600}>Catalogue produits</Text>
        <Text size="sm" c="dimmed">
          Modifiez un nom puis validez avec Entrée (ou en quittant le champ).{" "}
          {rows.length} produit(s).
        </Text>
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
            {rows.map((row) => (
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
      </Stack>
    </Paper>
  );
}
