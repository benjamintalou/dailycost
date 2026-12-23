import { Center, Loader } from "@mantine/core";

// Affiché instantanément pendant que la page (lecture Drive) se charge.
export default function Loading() {
  return (
    <Center mih="50vh">
      <Loader color="green" size="lg" />
    </Center>
  );
}
