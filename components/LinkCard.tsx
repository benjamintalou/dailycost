"use client";

import Link from "next/link";
import { Card } from "@mantine/core";

export function LinkCard({
  href,
  children,
  padding = "md",
}: {
  href: string;
  children: React.ReactNode;
  padding?: string;
}) {
  return (
    <Card withBorder radius="md" padding={padding} component={Link} href={href}>
      {children}
    </Card>
  );
}
