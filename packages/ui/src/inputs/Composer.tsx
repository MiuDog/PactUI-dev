import { ArrowUp, AtSign, Bot, Paperclip, SquareSlash, User, X } from "lucide-react";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import "./Composer.css";

export interface ComposerSuggestion {
  id: string;
  label: string;
  description?: string;
  kind?: "user" | "worker" | "command";
}

export interface ComposerAttachment {
  id: string;
  name: string;
  status?: "uploading" | "done" | "error";
}

export interface ComposerProps {
  /** Controlled text. Omit for uncontrolled use (defaultValue). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Called on Enter (without Shift) or the send button. Clears the text when uncontrolled. */
  onSend: (text: string) => void | Promise<void>;
  placeholder?: string;
  /** Accessible name of the text area (defaults to placeholder). */
  label?: string;
  /** People and Workers offered after typing "@". */
  mentions?: ComposerSuggestion[];
  /** Commands offered after typing "/" at the start. */
  commands?: ComposerSuggestion[];
  /** Middle row: context chips (harness, agent source, environment…). */
  chips?: ReactNode;
  /** Right side, before the send button (e.g. an "as task" checkbox). */
  extra?: ReactNode;
  attachments?: ComposerAttachment[];
  onRemoveAttachment?: (id: string) => void;
  /** Shows the attach button when provided. */
  onAttach?: () => void;
  disabled?: boolean;
  /** Send in flight: disables the send button and shows a spinner. */
  sending?: boolean;
  maxRows?: number;
  className?: string;
}

interface Trigger {
  kind: "mention" | "command";
  query: string;
  start: number;
  end: number;
}

function findTrigger(text: string, caret: number): Trigger | null {
  const before = text.slice(0, caret);
  const cmd = /^\/(\S*)$/.exec(before);
  if (cmd) return { kind: "command", query: cmd[1]!, start: 0, end: caret };
  const m = /(^|\s)@([^\s@]*)$/.exec(before);
  if (m) return { kind: "mention", query: m[2]!, start: caret - m[2]!.length - 1, end: caret };
  return null;
}

export function Composer({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSend,
  placeholder,
  label,
  mentions = [],
  commands = [],
  chips,
  extra,
  attachments = [],
  onRemoveAttachment,
  onAttach,
  disabled = false,
  sending = false,
  maxRows = 8,
  className,
}: ComposerProps) {
  const s = useUiStrings();
  const listId = useId();
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [active, setActive] = useState(0);

  const setValue = useCallback(
    (v: string) => {
      if (valueProp === undefined) setInner(v);
      onValueChange?.(v);
    },
    [valueProp, onValueChange],
  );

  const suggestions = useMemo(() => {
    if (!trigger) return [];
    const pool = trigger.kind === "mention" ? mentions : commands;
    const q = trigger.query.toLowerCase();
    return pool.filter((p) => p.label.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)).slice(0, 8);
  }, [trigger, mentions, commands]);

  const open = trigger !== null && suggestions.length > 0;

  // Auto-grow up to maxRows.
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 21;
    ta.style.height = `${Math.min(ta.scrollHeight, lh * maxRows)}px`;
  }, [value, maxRows]);

  const refreshTrigger = (text: string, caret: number) => {
    const t = findTrigger(text, caret);
    setTrigger(t);
    setActive(0);
  };

  const pick = (sug: ComposerSuggestion) => {
    if (!trigger) return;
    const prefix = trigger.kind === "mention" ? "@" : "/";
    const next = `${value.slice(0, trigger.start)}${prefix}${sug.label} ${value.slice(trigger.end)}`;
    setValue(next);
    setTrigger(null);
    const caret = trigger.start + prefix.length + sug.label.length + 1;
    requestAnimationFrame(() => {
      taRef.current?.focus();
      taRef.current?.setSelectionRange(caret, caret);
    });
  };

  const canSend =
    !disabled && !sending && (value.trim().length > 0 || attachments.length > 0) && attachments.every((a) => a.status !== "uploading");

  const send = async () => {
    if (!canSend) return;
    const text = value.trim();
    await onSend(text);
    if (valueProp === undefined) setInner("");
    setTrigger(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (open) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(suggestions[active]!);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setTrigger(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const activeId = open ? `${listId}-${suggestions[active]?.id}` : undefined;

  return (
    <div className={cx("pui-composer", className)} data-disabled={disabled ? "" : undefined}>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="pui-composer__suggest"
          aria-label={trigger!.kind === "mention" ? s.mentionSuggestions : s.commandSuggestions}
        >
          {suggestions.map((sug, i) => (
            <li
              key={sug.id}
              id={`${listId}-${sug.id}`}
              role="option"
              aria-selected={i === active}
              className="pui-composer__option"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(sug);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="pui-composer__option-icon" data-kind={sug.kind ?? (trigger!.kind === "command" ? "command" : "user")}>
                {sug.kind === "worker" ? <Bot /> : trigger!.kind === "command" ? <SquareSlash /> : <User />}
              </span>
              <span className="pui-composer__option-label">
                {trigger!.kind === "mention" ? "@" : "/"}
                {sug.label}
              </span>
              {sug.description && <span className="pui-composer__option-desc">{sug.description}</span>}
            </li>
          ))}
        </ul>
      )}
      {attachments.length > 0 && (
        <ul className="pui-composer__atts">
          {attachments.map((a) => (
            <li key={a.id} className="pui-composer__att" data-status={a.status ?? "done"}>
              {a.status === "uploading" ? <span className="pui-spinner" aria-hidden="true" /> : <Paperclip aria-hidden="true" />}
              <span className="pui-composer__att-name">{a.name}</span>
              {onRemoveAttachment && (
                <button type="button" aria-label={`${s.removeAttachment}：${a.name}`} onClick={() => onRemoveAttachment(a.id)}>
                  <X aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={taRef}
        className="pui-composer__input"
        rows={1}
        value={value}
        placeholder={placeholder ?? s.composerPlaceholder}
        aria-label={label ?? placeholder ?? s.composerPlaceholder}
        disabled={disabled}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={activeId}
        onChange={(e) => {
          setValue(e.target.value);
          refreshTrigger(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onKeyDown={onKeyDown}
        onClick={(e) => refreshTrigger(value, e.currentTarget.selectionStart ?? value.length)}
        onBlur={() => setTrigger(null)}
      />
      <div className="pui-composer__bar">
        {onAttach && (
          <button type="button" className="pui-composer__tool" aria-label={s.attach} onClick={onAttach} disabled={disabled}>
            <Paperclip aria-hidden="true" />
          </button>
        )}
        {mentions.length > 0 && (
          <button
            type="button"
            className="pui-composer__tool"
            aria-label={s.mention}
            disabled={disabled}
            onClick={() => {
              const ta = taRef.current;
              const caret = ta?.selectionStart ?? value.length;
              const needsSpace = caret > 0 && !/\s/.test(value[caret - 1]!);
              const next = `${value.slice(0, caret)}${needsSpace ? " " : ""}@${value.slice(caret)}`;
              setValue(next);
              const pos = caret + (needsSpace ? 2 : 1);
              requestAnimationFrame(() => {
                ta?.focus();
                ta?.setSelectionRange(pos, pos);
                refreshTrigger(next, pos);
              });
            }}
          >
            <AtSign aria-hidden="true" />
          </button>
        )}
        {chips && <div className="pui-composer__chips">{chips}</div>}
        <span className="pui-composer__grow" />
        {extra}
        <button type="button" className="pui-composer__send" aria-label={s.send} disabled={!canSend} onClick={() => void send()}>
          {sending ? <span className="pui-spinner" aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
