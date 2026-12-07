import { PactApiError } from "@pactui/sdk";
import { ErrorState } from "@pactui/ui";
import { useTranslation } from "react-i18next";

export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof PactApiError) return e.message;
  if (e instanceof TypeError) return fallback; // fetch failed
  return e instanceof Error ? e.message : fallback;
}

export function errorDetails(e: unknown): string | undefined {
  if (e instanceof PactApiError) return [`${e.status} ${e.code}`, e.requestId && `request ${e.requestId}`].filter(Boolean).join(" · ");
  return e instanceof Error ? e.message : undefined;
}

export function FullPageError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="web-splash">
      <ErrorState title={t("errors.generic")} description={errorMessage(error, t("errors.network"))} details={errorDetails(error)} onRetry={onRetry} />
    </div>
  );
}
