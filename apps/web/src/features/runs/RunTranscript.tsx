import type { Decision, Run, TranscriptEntry } from "@pactui/protocol";
import { CodeDiff, TranscriptItem, type TranscriptActor } from "@pactui/ui";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { isStreaming, textOf } from "../../data/agentCache";
import { DecisionView } from "../agents/DecisionView";
import { reasonLabel, useAgentNames, useClockTime } from "../agents/labels";

type ToolEntry = Extract<TranscriptEntry, { kind: "tool_call" }>;

function stringify(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === "string") return v;
  return JSON.stringify(v, null, 2);
}

function toolStatus(e: ToolEntry, waiting: boolean): "running" | "done" | "failed" | "waiting" {
  if (e.status === "completed") return "done";
  if (e.status === "failed") return "failed";
  if (waiting) return "waiting";
  return "running";
}

/**
 * A run's transcript: messages, thoughts (collapsed), tool calls with input/result/diffs, plans and
 * status lines. Live (streaming) entries render as they grow and are replaced by the merged message.
 * A tool call waiting for permission shows its DecisionCard inline.
 */
export function RunTranscript({ run, entries, decisions }: { run: Run; entries: TranscriptEntry[]; decisions: Decision[] }) {
  const { t } = useTranslation();
  const names = useAgentNames();
  const clock = useClockTime();
  const endRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const stick = useRef(true);

  // Follow the bottom while new output arrives, unless the reader scrolled up.
  useLayoutEffect(() => {
    const el = endRef.current?.closest<HTMLElement>(".web-scroll") ?? null;
    scrollerRef.current = el;
    if (!el) return;
    const onScroll = () => (stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80);
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);
  const last = entries.at(-1);
  const lastSize = last ? (last.kind === "message" ? textOf(last.content).length : last.kind === "thought" ? last.text.length : 0) : 0;
  useEffect(() => {
    const el = scrollerRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [entries.length, lastSize]);
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [run.id]);

  const byToolCall = new Map<string, Decision>();
  for (const d of decisions) {
    const id = (d.context as { toolCallId?: unknown }).toolCallId;
    if (typeof id === "string" && (d.status === "open" || !byToolCall.has(id))) byToolCall.set(id, d);
  }
  const agentActor = (meta?: string): TranscriptActor => ({
    kind: "agent",
    name: run.origin === "external_session" ? (run.externalName ?? t("agent.origin.external_session")) : names.sourceName(run.agentSourceId),
    meta,
  });

  return (
    <div className="web-transcript" role="log" aria-live="polite" aria-relevant="additions" aria-label={t("runs.transcript")}>
      {entries.map((e) => {
        const time = clock(e.at);
        switch (e.kind) {
          case "message": {
            const live = isStreaming(e);
            const actor: TranscriptActor =
              e.role === "user"
                ? { kind: "user", name: names.actorName(e.author), meta: e.author.id === names.meId ? t("runs.you") : undefined }
                : e.role === "system"
                  ? { kind: "system", name: "PactUI" }
                  : e.author.kind === "external_session"
                    ? { kind: "agent", name: e.author.id }
                    : agentActor(live ? t("runs.typing") : undefined);
            return (
              <div key={e.id} className="web-transcript__entry" data-live={live ? "" : undefined}>
                <TranscriptItem kind="message" actor={actor} time={live ? undefined : time} text={textOf(e.content) || "…"} />
              </div>
            );
          }
          case "thought":
            return (
              <div key={e.id} className="web-transcript__entry" data-live={isStreaming(e) ? "" : undefined}>
                <TranscriptItem kind="thought" actor={agentActor(isStreaming(e) ? t("runs.thinking") : undefined)} text={e.text} defaultOpen={isStreaming(e)} />
              </div>
            );
          case "tool_call": {
            const d = byToolCall.get(e.toolCallId);
            const waiting = d?.status === "open";
            const target = e.locations[0] ? `${e.locations[0].path}${e.locations[0].line ? `:${e.locations[0].line}` : ""}` : undefined;
            const showTarget = target && !e.title.includes(e.locations[0]!.path);
            return (
              <div key={e.id} className="web-transcript__entry">
                <TranscriptItem
                  kind="tool"
                  tool={e.title}
                  target={showTarget ? target : t(`agent.toolKind.${e.toolKind}`)}
                  status={toolStatus(e, waiting)}
                  input={e.toolKind === "read" || e.toolKind === "edit" ? undefined : stringify(e.rawInput)}
                  output={stringify(e.rawOutput)}
                >
                  {e.diffs.length > 0 || d ? (
                    <>
                      {e.diffs.map((df) => (
                        <CodeDiff key={df.path} path={df.path} oldText={df.oldText} newText={df.newText} />
                      ))}
                      {d && <DecisionView decision={d} compact showSource={false} hideRun />}
                    </>
                  ) : undefined}
                </TranscriptItem>
              </div>
            );
          }
          case "plan":
            return (
              <div key={e.id} className="web-transcript__entry">
                <TranscriptItem kind="plan" steps={e.entries.map((p) => ({ text: p.status === "in_progress" ? `${p.content}（${t("runs.inProgress")}）` : p.content, done: p.status === "completed" }))} />
              </div>
            );
          case "status":
            return (
              <div key={e.id} className="web-transcript__entry">
                <TranscriptItem
                  kind="system"
                  time={time}
                  text={`${t("runs.statusLine", { status: t(`runStatus.${e.status}`) })}${e.stopReason && e.stopReason !== "end_turn" ? ` · ${reasonLabel(t, e.stopReason)}` : ""}`}
                />
              </div>
            );
          default:
            return null;
        }
      })}
      <div ref={endRef} />
    </div>
  );
}
