import { CheckCircle2, ChevronRight, Circle, FileDiff, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "../data-display/Avatar";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { Markdown } from "./Markdown";
import "./TranscriptItem.css";

export interface TranscriptActor {
  kind: "user" | "worker" | "agent" | "system";
  name: string;
  /** Secondary line next to the name: role, agent source. */
  meta?: string;
}

interface Base {
  actor?: TranscriptActor;
  time?: string;
  className?: string;
}

export type TranscriptItemProps = Base &
  (
    | { kind: "message"; text: string }
    | { kind: "thought"; text: string; defaultOpen?: boolean }
    | {
        kind: "tool";
        tool: string;
        target?: string;
        status: "running" | "done" | "failed" | "waiting";
        /** Tool parameters (raw input), shown collapsed under the header. */
        input?: string;
        output?: string;
        /** Inline content under the tool header, e.g. a DecisionCard for a permission request. */
        children?: ReactNode;
      }
    | { kind: "diff"; file: string; diff: string; additions?: number; deletions?: number }
    | { kind: "plan"; steps: { text: string; done: boolean }[] }
    | { kind: "system"; text: string }
  );

const TOOL_TONE = { running: "info", done: "ok", failed: "danger", waiting: "warn" } as const;

function ActorAvatar({ actor }: { actor?: TranscriptActor }) {
  if (!actor) return <span className="pui-tx__gutter" />;
  return (
    <span className="pui-tx__gutter">
      <Avatar kind={actor.kind === "worker" || actor.kind === "agent" ? "worker" : "person"} name={actor.name} size="sm" decorative />
    </span>
  );
}

function Meta({ actor, time }: { actor?: TranscriptActor; time?: string }) {
  if (!actor && !time) return null;
  return (
    <div className="pui-tx__meta">
      {actor && <b data-actor={actor.kind}>{actor.name}</b>}
      {(actor?.meta || time) && <span>{[actor?.meta, time].filter(Boolean).join(" · ")}</span>}
    </div>
  );
}

/** One entry of a Run transcript or chat: message, collapsed thought, tool card, diff, plan, system line. */
export function TranscriptItem(props: TranscriptItemProps) {
  const s = useUiStrings();
  const { actor, time, className } = props;

  if (props.kind === "system")
    return (
      <div className={cx("pui-tx", "pui-tx--system", className)} role="note">
        {props.text}
        {time && <span className="pui-tx__time"> · {time}</span>}
      </div>
    );

  if (props.kind === "tool" || props.kind === "diff") {
    const isTool = props.kind === "tool";
    return (
      <div className={cx("pui-tx", "pui-tx--card", className)} data-kind={props.kind}>
        <ActorAvatar />
        <div className="pui-tx__card">
          <div className="pui-tx__card-head">
            {isTool ? <Wrench aria-hidden="true" /> : <FileDiff aria-hidden="true" />}
            <span className="pui-tx__card-title">
              {isTool ? (
                <>
                  {props.tool}
                  {props.target && <span className="pui-tx__target"> · {props.target}</span>}
                </>
              ) : (
                props.file
              )}
            </span>
            {isTool ? (
              <span className="pui-tx__status" data-tone={TOOL_TONE[props.status]}>
                {props.status === "running" && <span className="pui-spinner" aria-hidden="true" />}
                {s.tool[props.status]}
              </span>
            ) : (
              <span className="pui-tx__stat">
                {props.additions !== undefined && <span data-tone="ok">+{props.additions}</span>}
                {props.deletions !== undefined && <span data-tone="danger">−{props.deletions}</span>}
              </span>
            )}
          </div>
          {isTool && props.input && (
            <details className="pui-tx__io">
              <summary>
                <ChevronRight aria-hidden="true" className="pui-tx__chev" />
                {s.toolInput}
              </summary>
              <pre className="pui-tx__output">{props.input}</pre>
            </details>
          )}
          {isTool && props.output && (
            <details className="pui-tx__io" open={!props.input}>
              <summary>
                <ChevronRight aria-hidden="true" className="pui-tx__chev" />
                {s.toolOutput}
              </summary>
              <pre className="pui-tx__output">{props.output}</pre>
            </details>
          )}
          {isTool && props.children && <div className="pui-tx__card-body">{props.children}</div>}
          {!isTool && (
            <pre className="pui-tx__diff" aria-label={props.file}>
              {props.diff.split("\n").map((line, i) => (
                <span
                  key={i}
                  className="pui-tx__diff-line"
                  data-op={line.startsWith("+") ? "add" : line.startsWith("-") ? "del" : line.startsWith("@@") ? "hunk" : undefined}
                >
                  {line || " "}
                  {"\n"}
                </span>
              ))}
            </pre>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cx("pui-tx", className)} data-kind={props.kind}>
      <ActorAvatar actor={actor} />
      <div className="pui-tx__main">
        <Meta actor={actor} time={time} />
        {props.kind === "message" && (
          <div className="pui-tx__bubble">
            <Markdown>{props.text}</Markdown>
          </div>
        )}
        {props.kind === "thought" && (
          <details className="pui-tx__thought" open={props.defaultOpen}>
            <summary>
              <ChevronRight aria-hidden="true" className="pui-tx__chev" />
              {s.thoughtCollapsed}
            </summary>
            <div className="pui-tx__thought-body">
              <Markdown>{props.text}</Markdown>
            </div>
          </details>
        )}
        {props.kind === "plan" && (
          <div className="pui-tx__plan">
            <div className="pui-tx__plan-title">{s.plan}</div>
            <ol>
              {props.steps.map((st, i) => (
                <li key={i} data-done={st.done ? "" : undefined}>
                  {st.done ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}
                  <span>{st.text}</span>
                  <span className="pui-visually-hidden">{st.done ? "（完成）" : "（未完成）"}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
