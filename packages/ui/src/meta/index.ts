/**
 * Registry of every component meta. Imports only `*.meta.ts` files (which import component
 * props as types only), so this entry has no React or CSS side effects and runs in Node.
 * src/meta/meta.test.ts fails when an exported component has no meta here.
 */
import { meta as Button } from "../actions/Button.meta";
import { meta as IconButton } from "../actions/IconButton.meta";
import { meta as Menu } from "../actions/Menu.meta";
import { meta as DecisionCard } from "../collaboration/DecisionCard.meta";
import { meta as Markdown } from "../collaboration/Markdown.meta";
import { meta as PresenceDots } from "../collaboration/PresenceDots.meta";
import { meta as RunStatus } from "../collaboration/RunStatus.meta";
import { meta as TranscriptItem } from "../collaboration/TranscriptItem.meta";
import { meta as Avatar } from "../data-display/Avatar.meta";
import { meta as Badge } from "../data-display/Badge.meta";
import { meta as Card } from "../data-display/Card.meta";
import { meta as CodeDiff } from "../data-display/CodeDiff.meta";
import { meta as Chip } from "../data-display/Chip.meta";
import { meta as KanbanColumn } from "../data-display/KanbanColumn.meta";
import { meta as Progress } from "../data-display/Progress.meta";
import { meta as Table } from "../data-display/Table.meta";
import { meta as TaskCard } from "../data-display/TaskCard.meta";
import { meta as EmptyState } from "../feedback/EmptyState.meta";
import { meta as Countdown } from "../feedback/Countdown.meta";
import { meta as ErrorState } from "../feedback/ErrorState.meta";
import { meta as OfflineBanner } from "../feedback/OfflineBanner.meta";
import { meta as Skeleton } from "../feedback/Skeleton.meta";
import { meta as Toast } from "../feedback/Toast.meta";
import { meta as Tooltip } from "../feedback/Tooltip.meta";
import { meta as Checkbox } from "../inputs/Checkbox.meta";
import { meta as Composer } from "../inputs/Composer.meta";
import { meta as CopyField } from "../inputs/CopyField.meta";
import { meta as SearchField } from "../inputs/SearchField.meta";
import { meta as Select } from "../inputs/Select.meta";
import { meta as TextField } from "../inputs/TextField.meta";
import { meta as Breadcrumb } from "../navigation/Breadcrumb.meta";
import { meta as CommandPalette } from "../navigation/CommandPalette.meta";
import { meta as ListItem } from "../navigation/ListItem.meta";
import { meta as SectionHeader } from "../navigation/SectionHeader.meta";
import { meta as Tabs } from "../navigation/Tabs.meta";
import { meta as Drawer } from "../shell/Drawer.meta";
import { meta as Modal } from "../shell/Modal.meta";
import { meta as Inspector } from "../shell/Inspector.meta";
import { meta as Rail } from "../shell/Rail.meta";
import { meta as RailItem } from "../shell/RailItem.meta";
import { meta as Shell } from "../shell/Shell.meta";
import { meta as Sidebar } from "../shell/Sidebar.meta";
import { meta as StageHeader } from "../shell/StageHeader.meta";
import { CATEGORY_IDS, type CategoryId, type ComponentMeta } from "./schema";

export { ComponentMetaSchema, CATEGORIES, CATEGORY_IDS, ZONES, defineProps } from "./schema";
export type { ComponentMeta, CategoryId, CategoryMeta, Zone, PropSchema, PropsSchema } from "./schema";

const SHELL_ORDER = ["Shell", "Rail", "RailItem", "Sidebar", "StageHeader", "Inspector", "Modal", "Drawer"];

/** Every component meta, ordered by category (CATEGORY_IDS), shell in layout order, others by name. */
export const allMetas: readonly ComponentMeta[] = [
  Shell, Rail, RailItem, Sidebar, StageHeader, Inspector, Modal, Drawer,
  Button, IconButton, Menu,
  TextField, SearchField, Select, Checkbox, Composer, CopyField,
  ListItem, SectionHeader, Tabs, Breadcrumb, CommandPalette,
  Card, Badge, Avatar, Chip, Progress, KanbanColumn, TaskCard, Table, CodeDiff,
  Tooltip, EmptyState, ErrorState, Skeleton, Toast, OfflineBanner, Countdown,
  DecisionCard, TranscriptItem, PresenceDots, RunStatus, Markdown,
].sort(
  (a, b) =>
    CATEGORY_IDS.indexOf(a.category) - CATEGORY_IDS.indexOf(b.category) ||
    (a.category === "shell" ? SHELL_ORDER.indexOf(a.name) - SHELL_ORDER.indexOf(b.name) : a.name.localeCompare(b.name)),
);

export function getMeta(idOrName: string): ComponentMeta | undefined {
  return allMetas.find((m) => m.id === idOrName || m.name === idOrName);
}

export function metasByCategory(category: CategoryId): ComponentMeta[] {
  return allMetas.filter((m) => m.category === category);
}
