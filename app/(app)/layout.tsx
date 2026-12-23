import { Container } from "@mantine/core";
import { AppHeader, BottomNav } from "@/components/AppNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <Container size="sm" px="md" py="md" style={{ paddingBottom: 96 }}>
        {children}
      </Container>
      <BottomNav />
    </>
  );
}
