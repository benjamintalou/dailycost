import { Container } from "@mantine/core";
import { AppHeader, BottomNav } from "@/components/AppNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <Container
        size="sm"
        px="md"
        py="md"
        style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}
      >
        {children}
      </Container>
      <BottomNav />
    </>
  );
}
