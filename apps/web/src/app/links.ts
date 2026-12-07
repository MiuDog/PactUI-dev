import type { MouseEvent } from "react";
import { useNavigate } from "react-router";

/**
 * Props for ui components that render <a href> (RailItem, ListItem, Breadcrumb): keeps real links
 * (middle-click, copy link) but navigates client-side on a plain click.
 */
export function useLink() {
  const navigate = useNavigate();
  return (href: string, after?: () => void) => ({
    href,
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(href);
      after?.();
    },
  });
}

const LAST_PROJECT = "pactui.lastProject";

export function getLastProjectId(): string | null {
  try {
    return localStorage.getItem(LAST_PROJECT);
  } catch {
    return null;
  }
}

export function setLastProjectId(id: string) {
  try {
    localStorage.setItem(LAST_PROJECT, id);
  } catch {
    /* ignore */
  }
}
