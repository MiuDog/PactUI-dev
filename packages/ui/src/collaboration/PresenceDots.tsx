import { cx } from "../internal/cx";
import { useUiStrings } from "../internal/strings";
import { Avatar, type AvatarKind } from "../data-display/Avatar";
import "./PresenceDots.css";

export interface PresenceUser {
  id: string;
  name: string;
  kind?: AvatarKind;
  src?: string;
  /** Idle users are dimmed. */
  idle?: boolean;
}

export interface PresenceDotsProps {
  users: PresenceUser[];
  /** Avatars shown before "+N". */
  max?: number;
  size?: "xs" | "sm";
  className?: string;
}

/** Who else is looking at this right now (realtime presence). */
export function PresenceDots({ users, max = 3, size = "xs", className }: PresenceDotsProps) {
  const s = useUiStrings();
  const shown = users.slice(0, max);
  const rest = users.length - shown.length;
  const label = `${s.presence(users.length)}：${users.map((u) => u.name).join("、")}`;
  return (
    <span className={cx("pui-presence", className)} role="img" aria-label={label} title={label}>
      {shown.map((u) => (
        <span key={u.id} className="pui-presence__item" data-idle={u.idle ? "" : undefined}>
          <Avatar name={u.name} kind={u.kind} src={u.src} size={size} decorative />
          <span className="pui-presence__dot" aria-hidden="true" />
        </span>
      ))}
      {rest > 0 && (
        <span className="pui-presence__more" data-size={size} aria-hidden="true">
          +{rest}
        </span>
      )}
    </span>
  );
}
