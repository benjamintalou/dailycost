import { Container } from "@mantine/core";
import { AppHeader, BottomNav } from "@/components/AppNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      {/* pas de py : les props Mantine écrasent le style inline, le paddingBottom sauterait */}
      <Container
        size="sm"
        px="md"
        pt="md"
        style={{ paddingBottom: "calc(96px + env(safe-area-inset-bottom))" }}
      >
        {children}
      </Container>
      <BottomNav />
    </>
  );
}
