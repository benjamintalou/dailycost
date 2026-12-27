"use client";

// Vue d'une course : mode « en course » (statut prévue) avec tolérance
// hors-ligne, clôture avec total réel ajustable, et fiche/édition une fois
// la course effectuée.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ActionIcon,
  Alert,
  Autocomplete,
  Badge,
  Button,
  Checkbox,
  Group,
  Menu,
  Modal,
  NumberInput,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { IconCart, IconDots, IconPlus, IconTrash } from "@/components/icons";
import { centsToEuros, eurosToCents, formatCents, formatDate } from "@/lib/format";
import {
  checkedTotal,
  estimatedTotal,
  type Catalog,
  type CourseEntry,
  type CourseItem,
} from "@/lib/types";

type Props = { entry: CourseEntry; month: string; catalog: Catalog };

const draftKey = (id: string) => `dc-draft-${id}`;

export function CourseView({ entry, month, catalog }: Props) {
  const router = useRouter();
  const [course, setCourse] = useState<CourseEntry>(entry);
  const [pendingSync, setPendingSync] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeTotal, setCloseTotal] = useState<number | string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const courseRef = useRef(course);
  useEffect(() => {
    courseRef.current = course;
  }, [course]);

  const live = course.status === "prevue";

  // Adopte la version serveur quand elle est plus récente que l'état local
  // (router.refresh, retour de navigation) et qu'aucune édition locale n'attend.
  const [prevEntry, setPrevEntry] = useState(entry);
  if (entry !== prevEntry) {
    setPrevEntry(entry);
    if (!pendingSync && entry.updatedAt > course.updatedAt) {
      setCourse(entry);
    }
  }

  // Restaure un brouillon local plus récent que la version serveur (hors-ligne).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey(entry.id));
      if (!raw) return;
      const draft = JSON.parse(raw) as CourseEntry;
      if (draft.updatedAt > entry.updatedAt) {
        setCourse(draft);
        setPendingSync(true);
      } else {
        localStorage.removeItem(draftKey(entry.id));
      }
    } catch {
      // brouillon illisible : on l'ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.id]);

  const sync = useCallback(async () => {
    const current = courseRef.current;
    try {
      const res = await fetch(`/api/entries/${current.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          entry: {
            store: current.store,
            buyer: current.buyer ?? null,
            date: current.date,
            items: current.items,
            actualTotal: current.actualTotal,
          },
        }),
      });
      if (!res.ok) throw new Error();
      // Ne solde le brouillon que si aucune édition n'est survenue entre-temps.
      if (courseRef.current.updatedAt === current.updatedAt) {
        localStorage.removeItem(draftKey(current.id));
        setPendingSync(false);
      }
    } catch {
      setPendingSync(true);
    }
  }, [month]);

  // Re-synchronise au retour du réseau.
  useEffect(() => {
    const onOnline = () => void sync();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [sync]);

  function mutate(patch: Partial<CourseEntry>) {
    const next = { ...courseRef.current, ...patch, updatedAt: new Date().toISOString() };
    courseRef.current = next;
    setCourse(next);
    try {
      localStorage.setItem(draftKey(next.id), JSON.stringify(next));
    } catch {
      // stockage local plein : tant pis pour le brouillon
    }
    setPendingSync(true);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => void sync(), 1200);
  }

  function mutateItem(id: string, patch: Partial<CourseItem>) {
    mutate({
      items: courseRef.current.items.map((it) =>
        it.id === id ? { ...it, ...patch } : it,
      ),
    });
  }

  const productNames = useMemo(() => catalog.products.map((p) => p.name), [catalog]);
  const productByName = useMemo(
    () => new Map(catalog.products.map((p) => [p.name.toLowerCase(), p])),
    [catalog],
  );
  const [newName, setNewName] = useState("");

  // Changer de magasin ré-estime les articles au prix connu pour ce magasin
  // (uniquement tant que la course n'est pas effectuée : ensuite l'estimation
  // est un historique qu'on ne réécrit pas).
  function changeStore(store: string) {
    const items = live
      ? courseRef.current.items.map((it) => {
          const product = productByName.get(it.name.trim().toLowerCase());
          const price = product?.byStore[store];
          return price !== undefined && price > 0
            ? { ...it, estimatedPrice: price }
            : it;
        })
      : courseRef.current.items;
    mutate({ store, items });
  }

  function addItem(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const product = productByName.get(trimmed.toLowerCase());
    const price = product
      ? (product.byStore[courseRef.current.store] ?? product.lastPrice)
      : 0;
    mutate({
      items: [
        ...courseRef.current.items,
        {
          id: crypto.randomUUID(),
          name: trimmed,
          quantity: 1,
          estimatedPrice: price,
          checked: false,
          actualPrice: null,
        },
      ],
    });
    setNewName("");
  }

  function removeItem(id: string) {
    mutate({ items: courseRef.current.items.filter((it) => it.id !== id) });
  }

  async function doClose() {
    const total = Number(closeTotal);
    if (!Number.isFinite(total) || total < 0) return;
    setBusy(true);
    setError(null);
    // Annule la synchro différée : partie après la clôture, elle écraserait
    // le statut et le total réel avec l'état d'avant clôture.
    if (syncTimer.current) clearTimeout(syncTimer.current);
    try {
      const res = await fetch(`/api/entries/${course.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month,
          close: true,
          entry: {
            store: course.store,
            buyer: course.buyer ?? null,
            date: course.date,
            items: course.items,
            actualTotal: eurosToCents(total),
          },
        }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      localStorage.removeItem(draftKey(course.id));
      setPendingSync(false);
      if (data?.entry) setCourse(data.entry as CourseEntry);
      setCloseOpen(false);
      router.refresh();
    } catch {
      setError("Impossible de clôturer : vérifiez la connexion et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function doReopen() {
    setBusy(true);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    try {
      const res = await fetch(`/api/entries/${course.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, reopen: true, entry: {} }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data?.entry) setCourse(data.entry as CourseEntry);
      router.refresh();
    } catch {
      setError("Impossible de rouvrir : vérifiez la connexion et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  async function doDelete() {
    if (!window.confirm("Supprimer définitivement cette course ?")) return;
    setBusy(true);
    if (syncTimer.current) clearTimeout(syncTimer.current);
    try {
      const res = await fetch(`/api/entries/${course.id}?month=${month}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      localStorage.removeItem(draftKey(course.id));
      router.push("/history");
      router.refresh();
    } catch {
      setError("Impossible de supprimer : vérifiez la connexion et réessayez.");
    } finally {
      setBusy(false);
    }
  }

  const estimation = estimatedTotal(course);
  const currentTotal = checkedTotal(course);
  const checkedCount = course.items.filter((it) => it.checked).length;

  return (
    <Stack gap="md" pb={live ? 200 : 0}>
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={2}>{course.store}</Title>
          <Text c="dimmed" size="sm">
            {formatDate(course.date)}
            {course.buyer ? ` · par ${course.buyer}` : ""}
          </Text>
        </div>
        <Group gap={4} align="center">
          <Badge size="lg" color={live ? "blue" : "green"} variant="light">
            {live ? "Prévue" : "Effectuée"}
          </Badge>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon
                variant="subtle"
                color="gray"
                size={38}
                aria-label="Plus d'actions"
              >
                <IconDots size={20} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {!live && (
                <Menu.Item
                  leftSection={<IconCart size={16} />}
                  onClick={doReopen}
                  disabled={busy}
                >
                  Rouvrir la course
                </Menu.Item>
              )}
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={doDelete}
                disabled={busy}
              >
                Supprimer la course
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      {pendingSync && (
        <Alert color="yellow" variant="light" py={6}>
          Modifications en attente de synchronisation…
        </Alert>
      )}
      {error && (
        <Alert color="red" variant="light">
          {error}
        </Alert>
      )}

      {!live && (
        <Paper withBorder p="md" radius="md">
          <Group justify="space-between">
            <div>
              <Text size="sm" c="dimmed">
                Estimation
              </Text>
              <Text fw={600}>{formatCents(estimation)}</Text>
            </div>
            <div>
              <Text size="sm" c="dimmed">
                Payé
              </Text>
              <Text fw={700} size="lg">
                {formatCents(course.actualTotal ?? 0)}
              </Text>
            </div>
            <div>
              <Text size="sm" c="dimmed">
                Écart
              </Text>
              <EcartText estimation={estimation} reel={course.actualTotal ?? 0} />
            </div>
          </Group>
        </Paper>
      )}

      <Group grow>
        <Autocomplete
          label="Magasin"
          data={catalog.stores}
          value={course.store}
          onChange={changeStore}
        />
        <TextInput
          label="Date"
          type="date"
          value={course.date}
          onChange={(e) => e.currentTarget.value && mutate({ date: e.currentTarget.value })}
        />
      </Group>
      <Autocomplete
        label="Courses faites par"
        placeholder="ex. Benjamin"
        data={catalog.buyers}
        value={course.buyer ?? ""}
        onChange={(v) => mutate({ buyer: v || null })}
      />

      <Stack gap="xs">
        {course.items.map((item) => (
          <Paper
            key={item.id}
            withBorder
            p="xs"
            radius="md"
            style={{ opacity: live && item.checked ? 0.75 : 1 }}
          >
            <Group gap="xs" wrap="nowrap" align="center">
              <Checkbox
                size="md"
                checked={item.checked}
                onChange={(e) => mutateItem(item.id, { checked: e.currentTarget.checked })}
                aria-label={`${item.name} pris`}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Text
                  fw={500}
                  td={live && item.checked ? "line-through" : undefined}
                  truncate
                >
                  {item.name}
                </Text>
                <Text size="xs" c="dimmed">
                  estimé {formatCents(item.actualPrice ?? item.estimatedPrice)} / u
                </Text>
              </div>
              <NumberInput
                aria-label="Quantité"
                size="xs"
                min={0.1}
                decimalScale={2}
                decimalSeparator=","
                value={item.quantity}
                onChange={(v) => mutateItem(item.id, { quantity: Number(v) || 1 })}
                style={{ width: 64 }}
              />
              <NumberInput
                aria-label="Prix réel en euros"
                size="xs"
                min={0}
                decimalScale={2}
                decimalSeparator=","
                placeholder={String(centsToEuros(item.estimatedPrice))}
                value={item.actualPrice !== null ? centsToEuros(item.actualPrice) : ""}
                onChange={(v) =>
                  mutateItem(item.id, {
                    actualPrice: v === "" || v === null ? null : eurosToCents(Number(v)),
                  })
                }
                style={{ width: 84 }}
              />
              <ActionIcon
                variant="subtle"
                color="red"
                onClick={() => removeItem(item.id)}
                aria-label="Supprimer l'article"
              >
                <IconTrash size={18} />
              </ActionIcon>
            </Group>
          </Paper>
        ))}

        <Group gap="xs">
          <Autocomplete
            placeholder="Ajouter un article…"
            data={productNames}
            value={newName}
            onChange={setNewName}
            onOptionSubmit={(v) => addItem(v)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem(newName);
              }
            }}
            limit={8}
            style={{ flex: 1 }}
          />
          <Button
            variant="light"
            leftSection={<IconPlus size={18} />}
            onClick={() => addItem(newName)}
          >
            Ajouter
          </Button>
        </Group>
      </Stack>

      {live ? (
        <Paper
          withBorder
          p="md"
          radius="md"
          style={{
            position: "fixed",
            bottom: "calc(64px + env(safe-area-inset-bottom))",
            left: 8,
            right: 8,
            zIndex: 99,
            background: "var(--mantine-color-body)",
          }}
        >
          <Group justify="space-between" mb="xs">
            <Text size="sm">
              {checkedCount}/{course.items.length} pris
            </Text>
            <Text size="sm">
              Estimation <b>{formatCents(estimation)}</b> · En cours{" "}
              <b>{formatCents(currentTotal)}</b>
            </Text>
          </Group>
          <Button
            size="md"
            fullWidth
            onClick={() => {
              setCloseTotal(centsToEuros(currentTotal));
              setCloseOpen(true);
            }}
          >
            Clôturer la course
          </Button>
        </Paper>
      ) : null}

      <Modal
        opened={closeOpen}
        onClose={() => setCloseOpen(false)}
        title="Clôturer la course"
        centered
      >
        <Stack>
          <Text size="sm" c="dimmed">
            Total pré-calculé à partir des articles cochés. Ajustez-le au montant du
            ticket de caisse si besoin.
          </Text>
          <NumberInput
            label="Total réellement payé (€)"
            min={0}
            decimalScale={2}
            decimalSeparator=","
            value={closeTotal}
            onChange={setCloseTotal}
            autoFocus
          />
          <Text size="sm">Estimation initiale : {formatCents(estimation)}</Text>
          <Button onClick={doClose} loading={busy}>
            Confirmer la clôture
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}

function EcartText({ estimation, reel }: { estimation: number; reel: number }) {
  const diff = reel - estimation;
  const pct = estimation > 0 ? Math.round((diff / estimation) * 100) : null;
  const sign = diff > 0 ? "+" : "";
  return (
    <Text fw={600} c={diff > 0 ? "red.7" : "green.7"}>
      {sign}
      {formatCents(diff)}
      {pct !== null ? ` (${sign}${pct} %)` : ""}
    </Text>
  );
}
