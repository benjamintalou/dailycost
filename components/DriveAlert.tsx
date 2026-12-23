"use client";

import Link from "next/link";
import { Alert, Anchor } from "@mantine/core";

export function DriveAlert({ message }: { message: string }) {
  return (
    <Alert color="orange" variant="light" title="Google Drive indisponible">
      {message}{" "}
      <Anchor component={Link} href="/admin">
        Vérifier la configuration sur la page Admin
      </Anchor>
      .
    </Alert>
  );
}
