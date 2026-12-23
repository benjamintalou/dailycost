"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActionIcon,
  Alert,
  Autocomplete,
  Button,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconPlus, IconTrash } from "@/components/icons";
import { centsToEuros, eurosToCents, formatCents, todayIso } from "@/lib/format";
import { monthOf } from "@/lib/dates";
import type { Catalog } from "@/lib/types";

type DraftItem = {
  key: string;
  name: string;
  quantity: number | string;
  priceEuros: number | string;
};

function newItem(): DraftItem {
  return { key: crypto.randomUUID(), name: "", quantity: 1, priceEuros: "" };
}

export function NewEntry({ catalog, initialMode }: { catalog: Catalog; initialMode: string }) {
  const [mode, setMode] = useState(initialMode === "depense" ? "depense" : "course");

  return (
    <Stack gap="lg">
      <Title order={2}>Nouveau</Title>
      <SegmentedControl
        fullWidth
        value={mode}
        onChange={setMode}
        data={[
          { value: "course", label: "Course" },
          { value: "depense", label: "Dépense rapide" },
        ]}
      />
      {mode === "course" ? <CourseForm catalog={catalog} /> : <DepenseForm catalog={catalog} />}
    </Stack>
  );
}

function CourseForm({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const [store, setStore] = useState("");
  const [buyer, setBuyer] = useState("");
  const [date, setDate] = useState(() => todayIso());
  const [items, setItems] = useState<DraftItem[]>([newItem()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productNames = useMemo(() => catalog.products.map((p) => p.name), [catalog]);
  const productByName = useMemo(
    () => new Map(catalog.products.map((p) => [p.name.toLowerCase(), p])),
    [catalog],
  );

  function update(key: string, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  }

  function onProductPicked(key: string, name: string) {
    const product = productByName.get(name.toLowerCase());
    if (!product) {
      update(key, { name });
      return;
    }
    const cents = (store && product.byStore[store]) || product.lastPrice;
    update(key, { name, priceEuros: centsToEuros(cents), quantity: 1 });
  }

  function removeItem(key: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.key !== key) : prev));
  }

  const validItems = items.filter((it) => it.name.trim() !== "");
  const total = validItems.reduce(
    (sum, it) => sum + eurosToCents(Number(it.priceEuros) || 0) * (Number(it.quantity) || 0),
    0,
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!store.trim()) return setError("Indiquez le magasin.");
    if (validItems.length === 0) return setError("Ajoutez au moins un article.");
    setSubmitting(true);
    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "course",
          store: store.trim(),
          buyer: buyer.trim() || null,
          date,
          items: validItems.map((it) => ({
            name: it.name.trim(),
            quantity: Number(it.quantity) || 1,
            estimatedPrice: eurosToCents(Number(it.priceEuros) || 0),
            checked: false,
            actualPrice: null,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error);
      }
      const { entry } = await res.json();
      router.push(`/courses/${entry.id}?m=${monthOf(entry.date)}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Erreur lors de l'enregistrement.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        {error && (
          <Alert color="red" variant="light">
            {error}
          </Alert>
        )}
        <Group grow>
          <Autocomplete
            label="Magasin"
            placeholder="ex. Leclerc"
            data={catalog.stores}
            value={store}
            onChange={setStore}
            required
          />
          <TextInput
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.currentTarget.value)}
            required
          />
        </Group>
        <Autocomplete
          label="Courses faites par"
          placeholder="ex. Benjamin"
          data={catalog.buyers}
          value={buyer}
          onChange={setBuyer}
        />

        <Stack gap="xs">
          <Text fw={600}>Articles</Text>
          {items.map((item) => (
            <Paper key={item.key} withBorder p="xs" radius="md">
              <Stack gap={6}>
                <Autocomplete
                  placeholder="Dénomination"
                  data={productNames}
                  value={item.name}
                  onChange={(v) => update(item.key, { name: v })}
                  onOptionSubmit={(v) => onProductPicked(item.key, v)}
                  limit={8}
                />
                <Group gap="xs" wrap="nowrap">
                  <NumberInput
                    placeholder="Qté"
                    aria-label="Quantité"
                    min={0.1}
                    step={1}
                    decimalScale={2}
                    decimalSeparator=","
                    value={item.quantity}
                    onChange={(v) => update(item.key, { quantity: v })}
                    style={{ width: 90 }}
                  />
                  <NumberInput
                    placeholder="Prix (€)"
                    aria-label="Prix unitaire en euros"
                    min={0}
                    decimalScale={2}
                    decimalSeparator=","
                    value={item.priceEuros}
                    onChange={(v) => update(item.key, { priceEuros: v })}
                    style={{ flex: 1 }}
                  />
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    onClick={() => removeItem(item.key)}
                    aria-label="Supprimer l'article"
                  >
                    <IconTrash size={18} />
                  </ActionIcon>
                </Group>
              </Stack>
            </Paper>
          ))}
          <Button
            variant="light"
            leftSection={<IconPlus size={18} />}
            onClick={() => setItems((prev) => [...prev, newItem()])}
          >
            Ajouter un article
          </Button>
        </Stack>

        <Paper withBorder p="md" radius="md">
          <Group justify="space-between">
            <Text fw={600}>Estimation du coût global</Text>
            <Text fw={700} size="lg">
              {formatCents(total)}
            </Text>
          </Group>
        </Paper>

        <Button type="submit" size="lg" loading={submitting}>
          Enregistrer la course prévue
        </Button>
      </Stack>
    </form>
  );
}

function DepenseForm({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const [store, setStore] = useState("");
  const [buyer, setBuyer] = useState("");
  const [date, setDate] = useState(() => todayIso());
  const [amount, setAmount] = useState<number | string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!store.trim()) return setError("Indiquez le magasin.");
    if (!amount || Number(amount) <= 0) return setError("Indiquez le montant dépensé.");
    setSubmitting(true);
    try {
      const res = await fetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "depense",
          store: store.trim(),
          buyer: buyer.trim() || null,
          date,
          amount: eurosToCents(Number(amount)),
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
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        {error && (
          <Alert color="red" variant="light">
            {error}
          </Alert>
        )}
        <Autocomplete
          label="Magasin"
          placeholder="ex. Boulangerie"
          data={catalog.stores}
          value={store}
          onChange={setStore}
          required
        />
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
          required
        />
        <NumberInput
          label="Montant dépensé (€)"
          placeholder="ex. 23,40"
          min={0}
          decimalScale={2}
          decimalSeparator=","
          value={amount}
          onChange={setAmount}
          required
        />
        <Button type="submit" size="lg" loading={submitting}>
          Enregistrer la dépense
        </Button>
      </Stack>
    </form>
  );
}
