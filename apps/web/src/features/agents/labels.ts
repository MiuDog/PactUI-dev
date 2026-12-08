/* Shared labels and name lookups for runs, decisions, agent sources and environments. */
import { BUILTIN_HARNESSES, type Actor, type HarnessRef, type RunStatus } from "@pactui/protocol";
import type { TFunction } from "i18next";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../../app/session";
import { useAgentSources, useEnvironments, useRunners } from "../../data/agentQueries";
import { shortId } from "../../data/directory";
import { useDirectory } from "../../data/queries";

export const FOCUS_HARNESS: HarnessRef = { id: BUILTIN_HARNESSES[0].id, version: BUILTIN_HARNESSES[0].version };

const HARNESS_KEYS: Record<string, string> = { "builtin.focus": "agent.harnessFocus" };

export function harnessLabel(t: TFunction, h: HarnessRef | null): string {
  if (!h) return t("agent.passthrough");
  const key = HARNESS_KEYS[h.id];
  return key ? t(key) : `${h.id} v${h.version}`;
}

/** Reason codes from the server (stopReason, availability reasons) → readable text. */
export function reasonLabel(t: TFunction, reason: string | null | undefined): string {
  if (!reason) return "";
  return t(`agent.reason.${reason}`, { defaultValue: reason });
}

export const ACTIVE_RUN: readonly RunStatus[] = ["pending", "running", "waiting_decision"];

export function useRelativeTime() {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const rtf = new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" });
    return (iso: string) => {
      const diff = (new Date(iso).getTime() - Date.now()) / 1000;
      const abs = Math.abs(diff);
      if (abs < 45) return rtf.format(0, "second");
      if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
      if (abs < 86_400) return rtf.format(Math.round(diff / 3600), "hour");
      if (abs < 86_400 * 30) return rtf.format(Math.round(diff / 86_400), "day");
      return new Date(iso).toLocaleDateString(i18n.language);
    };
  }, [i18n.language]);
}

export function useClockTime() {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const f = new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit" });
    return (iso: string) => f.format(new Date(iso));
  }, [i18n.language]);
}

export function formatDuration(t: TFunction, ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return t("agent.durationS", { s });
  const m = Math.floor(s / 60);
  if (m < 60) return t("agent.durationMS", { m, s: s % 60 });
  return t("agent.durationHM", { h: Math.floor(m / 60), m: m % 60 });
}

/** Names for actors, agent sources, environments and runners of the current team. */
export function useAgentNames() {
  const { t } = useTranslation();
  const { team } = useSession();
  const dir = useDirectory();
  const sources = useAgentSources(team?.id);
  const envs = useEnvironments(team?.id);
  const runners = useRunners(team?.id);
  return useMemo(() => {
    const sourceName = (id: string | null | undefined) => (id ? (sources.data?.find((s) => s.source.id === id)?.source.name ?? `${t("agent.source")} ${shortId(id)}`) : t("agent.noSource"));
    const envName = (id: string | null | undefined) => (id ? (envs.data?.find((e) => e.id === id)?.name ?? shortId(id)) : t("agent.autoEnvironment"));
    const runnerName = (id: string | null | undefined) => (id ? (runners.data?.find((r) => r.id === id)?.name ?? shortId(id)) : "—");
    const actorName = (a: Actor): string => {
      switch (a.kind) {
        case "user":
        case "worker":
          return dir.nameOf({ kind: a.kind, id: a.id }, { user: t("task.member"), worker: t("task.worker") }) ?? a.id;
        case "agent":
          return sourceName(a.id);
        case "external_session":
          return a.id;
        case "harness":
          return t("agent.harness");
        default:
          return "PactUI";
      }
    };
    return { sourceName, envName, runnerName, actorName, meId: dir.meId };
  }, [sources.data, envs.data, runners.data, dir, t]);
}
