import type { Decision } from "@pactui/protocol";
import { Button, DecisionCard, TextField, useToast } from "@pactui/ui";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "../../app/FullPageError";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { useResolveDecision, useRuns } from "../../data/agentQueries";
import { useProjects } from "../../data/queries";
import { useAgentNames, useClockTime } from "./labels";

/** Tool details carried by permission decisions (spec/02 §4.8). */
interface PermissionContext {
  title?: string;
  kind?: string;
  rawInput?: unknown;
  locations?: { path: string; line?: number }[];
}

function inputPreview(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "string") return raw;
  if (typeof raw === "object" && raw && "command" in raw && typeof (raw as { command: unknown }).command === "string") {
    const r = raw as { command: string; cwd?: string };
    return r.cwd ? `$ ${r.command}\n# cwd: ${r.cwd}` : `$ ${r.command}`;
  }
  return JSON.stringify(raw, null, 2);
}

export function hasDecisionContext(d: Decision): boolean {
  return d.kind === "permission" || d.options.some((o) => o.description) || typeof d.context.summary === "string";
}

export function DecisionContext({ decision }: { decision: Decision }) {
  const { t } = useTranslation();
  if (decision.kind === "permission") {
    const c = decision.context as PermissionContext;
    const preview = inputPreview(c.rawInput);
    return (
      <div className="web-decctx">
        <div className="web-decctx__head">
          <b>{c.title ?? t("decisions.tool")}</b>
          {c.kind && <span className="web-decctx__kind">{t(`agent.toolKind.${c.kind}`, { defaultValue: c.kind })}</span>}
        </div>
        {preview && <pre className="web-decctx__input">{preview}</pre>}
        {c.locations?.map((l) => (
          <div key={`${l.path}:${l.line ?? ""}`} className="web-decctx__loc">
            {l.path}
            {l.line ? `:${l.line}` : ""}
          </div>
        ))}
      </div>
    );
  }
  const described = decision.options.filter((o) => o.description);
  const summary = typeof decision.context.summary === "string" ? decision.context.summary : null;
  if (!described.length && !summary) return null;
  return (
    <div className="web-decctx web-decctx--plain">
      {summary && <div>{summary}</div>}
      {described.map((o) => (
        <div key={o.id}>
          <b>{o.label}</b>：{o.description}
        </div>
      ))}
    </div>
  );
}

export interface DecisionViewProps {
  decision: Decision;
  compact?: boolean;
  /** Show "project · run" as the source line (lists across projects). */
  showSource?: boolean;
  /** Hide the run part of the source (inside the run itself). */
  hideRun?: boolean;
}

/**
 * A Decision rendered with the shared DecisionCard. Answering goes through the shared query cache,
 * so the same decision shown elsewhere (run transcript, run inspector, task inspector, decisions page)
 * updates everywhere. A 409 (answered elsewhere first) shows the actual resolution with a note.
 */
export function DecisionView({ decision, compact = false, showSource = true, hideRun = false }: DecisionViewProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const link = useLink();
  const { team } = useSession();
  const names = useAgentNames();
  const clock = useClockTime();
  const projects = useProjects(team?.id);
  const runs = useRuns(showSource && !hideRun && decision.runId ? decision.projectId : undefined);
  const resolve = useResolveDecision();
  const [notice, setNotice] = useState<string | null>(null);
  const [text, setText] = useState("");

  const answer = (optionId?: string, freeText?: string) =>
    resolve.mutate(
      { decision, ...(optionId ? { optionId } : {}), ...(freeText ? { text: freeText } : {}) },
      {
        onSuccess: ({ decision: d, conflict }) => {
          if (conflict) setNotice(t("decisions.answeredElsewhere", { name: d.resolution ? names.actorName(d.resolution.by) : "—" }));
        },
        onError: (e) => toast.show({ title: t("decisions.answerFailed"), description: errorMessage(e, t("errors.network")), tone: "danger" }),
      },
    );

  const project = projects.data?.find((p) => p.id === decision.projectId);
  const run = runs.data?.find((r) => r.id === decision.runId);
  const sourceParts = [showSource ? project?.name : null, !hideRun && decision.runId ? (run?.title ?? t("decisions.run")) : null].filter(Boolean);
  const source = sourceParts.length ? (
    run && !hideRun ? (
      <a className="web-link" {...link(`/projects/${decision.projectId}/runs/${run.id}`)}>
        {sourceParts.join(" · ")}
      </a>
    ) : (
      sourceParts.join(" · ")
    )
  ) : undefined;

  const options = decision.options.map((o) => ({ id: o.id, label: o.permissionKind ? t(`decisions.option.${o.permissionKind}`) : o.label }));
  const status = decision.status === "open" ? "open" : decision.status === "resolved" ? "answered" : "expired";
  const r = decision.resolution;
  const resultLabel =
    decision.status === "cancelled"
      ? t("decisions.cancelledResult")
      : decision.status === "expired"
        ? t("decisions.expiredResult")
        : r && !r.optionId && r.text
          ? `${t("decisions.answered")}：${r.text}`
          : undefined;
  const pendingOptionId = resolve.isPending ? (resolve.variables?.optionId ?? "__text") : undefined;

  const submitText = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) answer(undefined, text.trim());
  };

  return (
    <div className="web-decision">
      <DecisionCard
        kindLabel={t(`decisions.kind.${decision.kind}`)}
        source={source}
        question={decision.question}
        context={hasDecisionContext(decision) ? <DecisionContext decision={decision} /> : undefined}
        options={decision.kind === "input" && !options.length ? [] : options}
        onAnswer={(id) => answer(id)}
        status={status}
        answeredOptionId={r?.optionId ?? undefined}
        answeredBy={r ? `${names.actorName(r.by)} · ${clock(r.at)}` : undefined}
        resultLabel={resultLabel}
        notice={notice ?? undefined}
        pendingOptionId={pendingOptionId}
        compact={compact}
      />
      {decision.status === "open" && decision.kind === "input" && (
        <form className="web-decision__input" onSubmit={submitText}>
          <TextField hideLabel label={t("decisions.reply")} placeholder={t("decisions.replyPlaceholder")} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" size="sm" variant="primary" loading={pendingOptionId === "__text"} disabled={!text.trim()}>
            {t("decisions.send")}
          </Button>
        </form>
      )}
    </div>
  );
}
