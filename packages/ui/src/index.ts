import "./styles/base.css";

// strings
export { DEFAULT_UI_STRINGS, UiStringsProvider, useUiStrings, type UiStrings } from "./internal/strings";
export { cx } from "./internal/cx";

// shell
export { Shell, SIDEBAR_WIDTH, INSPECTOR_WIDTH, type ShellProps } from "./shell/Shell";
export { SHELL_BREAKPOINTS, layoutForWidth, useShell, useOptionalShell, type ShellApi, type ShellLayout } from "./shell/context";
export { Rail, RailItem, type RailProps, type RailItemProps } from "./shell/Rail";
export { Sidebar, type SidebarProps } from "./shell/Sidebar";
export { StageHeader, type StageHeaderProps } from "./shell/StageHeader";
export { Inspector, type InspectorProps, type InspectorTab } from "./shell/Inspector";
export { Drawer, type DrawerProps } from "./shell/Drawer";
export { Modal, type ModalProps } from "./shell/Modal";

// actions
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize } from "./actions/Button";
export { IconButton, type IconButtonProps } from "./actions/IconButton";
export { Menu, type MenuProps, type MenuEntry } from "./actions/Menu";

// inputs
export { TextField, type TextFieldProps } from "./inputs/TextField";
export { SearchField, type SearchFieldProps } from "./inputs/SearchField";
export { Select, type SelectProps, type SelectOption } from "./inputs/Select";
export { Checkbox, type CheckboxProps } from "./inputs/Checkbox";
export { Composer, type ComposerProps, type ComposerSuggestion, type ComposerAttachment } from "./inputs/Composer";
export { CopyField, type CopyFieldProps } from "./inputs/CopyField";

// navigation
export { ListItem, type ListItemProps } from "./navigation/ListItem";
export { SectionHeader, type SectionHeaderProps } from "./navigation/SectionHeader";
export { Tabs, type TabsProps, type TabItem } from "./navigation/Tabs";
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from "./navigation/Breadcrumb";
export { CommandPalette, type CommandPaletteProps, type CommandItem } from "./navigation/CommandPalette";

// data display
export { Card, type CardProps } from "./data-display/Card";
export { Badge, type BadgeProps, type BadgeTone } from "./data-display/Badge";
export { Avatar, initials, type AvatarProps, type AvatarKind, type AvatarSize } from "./data-display/Avatar";
export { Chip, type ChipProps } from "./data-display/Chip";
export { Progress, type ProgressProps } from "./data-display/Progress";
export { KanbanColumn, type KanbanColumnProps, type KanbanStatus } from "./data-display/KanbanColumn";
export { TaskCard, type TaskCardProps } from "./data-display/TaskCard";
export { Table, type TableProps, type TableColumn } from "./data-display/Table";
export { CodeDiff, diffLines, type CodeDiffProps, type DiffLine, type DiffOp } from "./data-display/CodeDiff";

// feedback
export { Tooltip, type TooltipProps } from "./feedback/Tooltip";
export { EmptyState, type EmptyStateProps } from "./feedback/EmptyState";
export { ErrorState, type ErrorStateProps } from "./feedback/ErrorState";
export { Skeleton, type SkeletonProps } from "./feedback/Skeleton";
export { Toast, ToastProvider, useToast, type ToastProps, type ToastTone, type ToastOptions } from "./feedback/Toast";
export { OfflineBanner, type OfflineBannerProps } from "./feedback/OfflineBanner";
export { Countdown, formatRemaining, type CountdownProps } from "./feedback/Countdown";

// collaboration
export { RunStatus, RUN_TONE, type RunStatusProps, type RunState } from "./collaboration/RunStatus";
export { PresenceDots, type PresenceDotsProps, type PresenceUser } from "./collaboration/PresenceDots";
export { DecisionCard, type DecisionCardProps, type DecisionOption } from "./collaboration/DecisionCard";
export { TranscriptItem, type TranscriptItemProps, type TranscriptActor } from "./collaboration/TranscriptItem";
export { Markdown, type MarkdownProps } from "./collaboration/Markdown";

// meta
export type { ComponentMeta, CategoryId, CategoryMeta, Zone, PropSchema, PropsSchema } from "./meta/schema";
