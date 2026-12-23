"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Autocomplete,
  Badge,
  Button,
  Group,
  NumberInput,
  Stack,
  TextInput,
  Title,
} from "@mantine/core";
import { centsToEuros, eurosToCents } from "@/lib/format";
import type { Catalog, DepenseEntry } from "@/lib/types";

type Props = { entry: DepenseEntry; month: string; catalog: Catalog };

export function DepenseView({ entry, month, catalog }: Props) {
  const router = useRouter();
  const [store, setStore] = useState(entry.store);
  const [buyer, setBuyer] = useState(entry.buyer ?? "");
  const [date, setDate] = useState(entry.date);
  const [amount, setAmount] = useState<number | string>(centsToEuros(entry.amount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/entries/${entry.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          entry: {
            store,
            buyer: buyer.trim() || null,
            date,
            amount: eurosToCents(Number(amount) || 0),
          },
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error);
      }
      router.push("/history");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Erreur lors de l'enregistrement.");
    } finally {
      setBusy(false);
    }
  }

  async function doDelete() {
    if (!window.confirm("Supprimer définitivement cette dépense ?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/entries/${entry.id}?month=${month}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      router.push("/history");
      router.refresh();
    } catch {
      setError("Impossible de supprimer : vérifiez la connexion et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={2}>Dépense rapide</Title>
          <Badge size="lg" variant="light" color="grape">
            Dépense
          </Badge>
        </Group>
        {error && (
          <Alert color="red" variant="light">
            {error}
          </Alert>
        )}
        <Autocomplete label="Magasin" data={catalog.stores} value={store} onChange={setStore} />
        <Autocomplete
          label="Dépense faite par"
          placeholder="ex. Benjamin"
          data={catalog.buyers}
          value={buyer}
          onChange={setBuyer}
        />
        <TextInput
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.currentTarget.value)}
        />
        <NumberInput
          label="Montant (€)"
          min={0}
          decimalScale={2}
          decimalSeparator=","
          value={amount}
          onChange={setAmount}
        />
        <Group grow>
          <Button type="submit" loading={busy}>
            Enregistrer
          </Button>
          <Button variant="subtle" color="red" onClick={doDelete} loading={busy}>
            Supprimer
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
