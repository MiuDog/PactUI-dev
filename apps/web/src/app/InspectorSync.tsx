import { useShell } from "@pactui/ui";
import { useEffect, useRef } from "react";

/** Opens the inspector when something is selected, and clears the selection when it is closed (inside the Shell). */
export function InspectorSync({ selectedId, onClosed }: { selectedId: string | null; onClosed: () => void }) {
  const shell = useShell();
  const prev = useRef({ visible: shell.inspectorVisible, layout: shell.layout });
  // Show the inspector for a selection, also after the layout changes (docked <-> overlay).
  useEffect(() => {
    if (selectedId) shell.showInspector();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, shell.layout]);
  // The user closed the inspector: drop the selection. A layout switch is not a close.
  useEffect(() => {
    const before = prev.current;
    if (before.layout === shell.layout && before.visible && !shell.inspectorVisible && selectedId) onClosed();
    prev.current = { visible: shell.inspectorVisible, layout: shell.layout };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shell.inspectorVisible, shell.layout]);
  return null;
}
