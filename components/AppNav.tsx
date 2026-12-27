"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ActionIcon, Group, Stack, Text, UnstyledButton } from "@mantine/core";
import {
  IconCalendar,
  IconCart,
  IconExit,
  IconGear,
  IconHome,
  IconPlus,
} from "@/components/icons";

const tabs = [
  { href: "/", label: "Accueil", Icon: IconHome },
  { href: "/new", label: "Nouveau", Icon: IconPlus },
  { href: "/history", label: "Historique", Icon: IconCalendar },
  { href: "/admin", label: "Admin", Icon: IconGear },
];

export function AppHeader() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  async function clearAppCache() {
    try {
      if ("serviceWorker" in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((r) => r.unregister()));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      localStorage.clear();
      sessionStorage.clear();
    } finally {
      // Rechargement complet : vide aussi le cache du routeur Next
      window.location.replace("/");
    }
  }

  return (
    <Group
      justify="space-between"
      px="md"
      py="xs"
      style={{
        borderBottom: "1px solid var(--mantine-color-gray-3)",
        position: "sticky",
        top: 0,
        background: "var(--mantine-color-body)",
        zIndex: 100,
      }}
    >
      <UnstyledButton
        onClick={clearAppCache}
        aria-label="Vider le cache et recharger l'application"
        title="Vider le cache et recharger l'application"
      >
        <Group gap={8}>
          <span style={{ color: "var(--mantine-color-green-8)", display: "flex" }}>
            <IconCart size={22} />
          </span>
          <Text fw={700} size="lg" c="green.8">
            Les Courses !
          </Text>
        </Group>
      </UnstyledButton>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="lg"
        onClick={logout}
        aria-label="Se déconnecter"
        title="Se déconnecter"
      >
        <IconExit size={20} />
      </ActionIcon>
    </Group>
  );
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <Group
      component="nav"
      grow
      gap={0}
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        borderTop: "1px solid var(--mantine-color-gray-3)",
        background: "var(--mantine-color-body)",
        paddingBottom: "env(safe-area-inset-bottom)",
        zIndex: 100,
      }}
    >
      {tabs.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        const color = active
          ? "var(--mantine-color-green-8)"
          : "var(--mantine-color-gray-6)";
        return (
          <UnstyledButton key={href} component={Link} href={href} py={8}>
            <Stack gap={2} align="center">
              <span style={{ color }}>
                <Icon size={22} />
              </span>
              <Text size="xs" fw={active ? 700 : 400} style={{ color }}>
                {label}
              </Text>
            </Stack>
          </UnstyledButton>
        );
      })}
    </Group>
  );
}
