"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Text,
  Title,
} from "@mantine/core";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) throw new Error();
      router.replace("/");
      router.refresh();
    } catch {
      setError(true);
      setLoading(false);
    }
  }

  return (
    <Container size={420} pt={80}>
      <Stack align="center" gap="xs" mb="lg">
        <Title order={1}>Les Courses !</Title>
        <Text c="dimmed">Suivi des courses quotidiennes</Text>
      </Stack>
      <Paper withBorder shadow="sm" p="lg" radius="md">
        <form onSubmit={submit}>
          <Stack>
            {error && (
              <Alert color="red" variant="light">
                Connexion refusée.
              </Alert>
            )}
            <PasswordInput
              label="Mot de passe"
              placeholder="Mot de passe de l'application"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoFocus
              required
            />
            <Button type="submit" loading={loading} fullWidth>
              Se connecter
            </Button>
          </Stack>
        </form>
      </Paper>
    </Container>
  );
}
