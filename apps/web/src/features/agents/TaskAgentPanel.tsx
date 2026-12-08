import type { Task } from "@pactui/protocol";
import { Button, Card, ListItem, RunStatus } from "@pactui/ui";
import { Bot } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLink } from "../../app/links";
import { useSession } from "../../app/session";
import { openDecisions } from "../../data/agentCache";
import { useDecisions, useRunnerHealth, useRuns } from "../../data/agentQueries";
import { DecisionView } from "./DecisionView";
import { FOCUS_HARNESS, useAgentNames, useRelativeTime } from "./labels";
import { NewRunDrawer } from "./NewRunDrawer";

/** The task as context for an agent: title, description, acceptance criteria. */
export function taskPrompt(task: Task, labels: { criteria: string; ask: string }): string {
  const parts = [`#${task.number} ${task.title}`];
  if (task.description.trim()) parts.push(task.description.trim());
  if (task.acceptanceCriteria.length) parts.push(`${labels.criteria}\n${task.acceptanceCriteria.map((c) => `- [${c.met ? "x" : " "}] ${c.text}`).join("\n")}`);
  parts.push(labels.ask);
  return parts.join("\n\n");
}

/** Task inspector: hand the task to an agent, its runs with live status, and its open decisions. */
export function TaskAgentPanel({ task, readOnly }: { task: Task; readOnly: boolean }) {
  const { t } = useTranslation();
  const link = useLink();
  const { team } = useSession();
  const names = useAgentNames();
  const rel = useRelativeTime();
  const runs = useRuns(task.projectId);
  const decisions = useDecisions(task.projectId);
  const { health } = useRunnerHealth(team?.id);
  const [open, setOpen] = useState(false);

  const taskRuns = (runs.data ?? []).filter((r) => r.taskId === task.id);
  const runIds = new Set(taskRuns.map((r) => r.id));
  const open_ = openDecisions((decisions.data ?? []).filter((d) => d.taskId === task.id || (d.runId && runIds.has(d.runId))));

  return (
    <>
      {open_.length > 0 && (
        <Card title={t("runs.waitingForYou")} subtitle={String(open_.length)}>
          <div className="web-stack">
            {open_.map((d) => (
              <DecisionView key={d.id} decision={d} compact showSource={false} />
            ))}
          </div>
        </Card>
      )}
      <Card
        title={t("agent.taskCard")}
        actions={
          !readOnly && (
            <Button size="sm" variant="primary" icon={<Bot />} onClick={() => setOpen(true)} disabled={health !== "online"} title={health === "online" ? undefined : t("runners.offlineBanner")}>
              {t("agent.handOff")}
            </Button>
          )
        }
      >
        {taskRuns.length ? (
          <div className="web-attention">
            {taskRuns.map((r) => (
              <ListItem key={r.id} icon={<RunStatus status={r.status} variant="dot" />} label={r.title} description={`${names.sourceName(r.agentSourceId)} · ${rel(r.createdAt)}`} meta={<RunStatus status={r.status} />} {...link(`/projects/${task.projectId}/runs/${r.id}`)} />
            ))}
          </div>
        ) : (
          <p className="web-muted">{health === "online" ? t("agent.noRunsForTask") : health === "loading" ? "" : t("runners.offlineBanner")}</p>
        )}
      </Card>
      <NewRunDrawer
        projectId={task.projectId}
        open={open}
        onOpenChange={setOpen}
        taskId={task.id}
        defaultHarness={FOCUS_HARNESS}
        initialPrompt={taskPrompt(task, { criteria: t("task.criteria"), ask: t("agent.handOffAsk") })}
      />
    </>
  );
}
