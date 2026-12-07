import { Dialog } from "radix-ui";
import { Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useUiStrings } from "../internal/strings";
import "./CommandPalette.css";

export interface CommandItem {
  id: string;
  label: string;
  /** Group heading (e.g. "Project", "任務", "指令"). */
  group?: string;
  icon?: ReactNode;
  /** Right-aligned hint: shortcut or context. */
  hint?: string;
  /** Extra search terms. */
  keywords?: string[];
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  commands: CommandItem[];
  placeholder?: string;
  /** Listen for ⌘K / Ctrl+K globally and toggle the palette. */
  enableShortcut?: boolean;
  /** Portal container (defaults to document.body). */
  container?: HTMLElement | null;
}

function score(c: CommandItem, q: string): number {
  if (!q) return 1;
  const hay = [c.label, ...(c.keywords ?? []), c.group ?? ""].join(" ").toLowerCase();
  const label = c.label.toLowerCase();
  if (label.startsWith(q)) return 3;
  if (label.includes(q)) return 2;
  return hay.includes(q) ? 1 : 0;
}

/** Global search & command palette (⌘K). Owned by the shell; packages contribute `commands`. */
export function CommandPalette({ open, onOpenChange, commands, placeholder, enableShortcut = true, container }: CommandPaletteProps) {
  const s = useUiStrings();
  const listId = useId();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enableShortcut) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enableShortcut, open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
    }
  }, [open]);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    return commands
      .map((c, i) => ({ c, i, s: score(c, query) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.c);
  }, [commands, q]);

  const groups = useMemo(() => {
    const out: { name: string; items: { item: CommandItem; index: number }[] }[] = [];
    results.forEach((item, index) => {
      const name = item.group ?? "";
      let g = out.find((x) => x.name === name);
      if (!g) out.push((g = { name, items: [] }));
      g.items.push({ item, index });
    });
    return out;
  }, [results]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const run = (c: CommandItem | undefined) => {
    if (!c) return;
    onOpenChange(false);
    c.onSelect();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(results[active]);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container ?? undefined}>
        <Dialog.Overlay className="pui-cmdk__overlay" />
        <Dialog.Content className="pui-cmdk" aria-describedby={undefined}>
          <Dialog.Title className="pui-visually-hidden">{s.commandPalette}</Dialog.Title>
          <div className="pui-cmdk__search">
            <Search aria-hidden="true" />
            <input
              autoFocus
              className="pui-cmdk__input"
              placeholder={placeholder ?? s.commandPalettePlaceholder}
              aria-label={placeholder ?? s.commandPalettePlaceholder}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${results[active]!.id}` : undefined}
            />
            <kbd className="pui-kbd">Esc</kbd>
          </div>
          <div ref={listRef} id={listId} role="listbox" className="pui-cmdk__list" aria-label={s.commandPalette}>
            {results.length === 0 && <div className="pui-cmdk__empty">{s.noResults}</div>}
            {groups.map((g) => (
              <div key={g.name} role="group" aria-label={g.name || undefined} className="pui-cmdk__group">
                {g.name && <div className="pui-cmdk__group-label" aria-hidden="true">{g.name}</div>}
                {g.items.map(({ item, index }) => (
                  <div
                    key={item.id}
                    id={`${listId}-${item.id}`}
                    role="option"
                    aria-selected={index === active}
                    data-index={index}
                    className="pui-cmdk__item"
                    onMouseMove={() => setActive(index)}
                    onClick={() => run(item)}
                  >
                    {item.icon && <span className="pui-cmdk__icon">{item.icon}</span>}
                    <span className="pui-cmdk__label">{item.label}</span>
                    {item.hint && <span className="pui-cmdk__hint">{item.hint}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
