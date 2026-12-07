import { ToastProvider, UiStringsProvider } from "@pactui/ui";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useUiStringsFor } from "../i18n";

export function Providers({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  const strings = useUiStringsFor();
  return (
    <QueryClientProvider client={queryClient}>
      <UiStringsProvider strings={strings}>
        <ToastProvider>{children}</ToastProvider>
      </UiStringsProvider>
    </QueryClientProvider>
  );
}
