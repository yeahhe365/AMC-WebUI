import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

const SIDEBAR_ICON_CONTROL_CLASS = `grid shrink-0 place-items-center text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] ${FOCUS_VISIBLE_RING_INSET_CLASS}`;

export const SIDEBAR_ICON_BUTTON_CLASS = `${SIDEBAR_ICON_CONTROL_CLASS} size-9 rounded-lg`;

export const SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS = `${SIDEBAR_ICON_BUTTON_CLASS} cursor-pointer`;

export const SIDEBAR_ICON_LINK_BUTTON_CLASS = `${SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS} no-underline`;

export const SIDEBAR_TOOL_BUTTON_CLASS = `${SIDEBAR_ICON_CONTROL_CLASS} size-9 cursor-pointer rounded-md [@media(hover:none)]:size-11`;

export const SIDEBAR_MENU_CLASS =
  'custom-scrollbar max-h-[var(--radix-popper-available-height)] overflow-y-auto overscroll-contain [@media(hover:none)]:[&_[role=menuitem]]:min-h-10';

export const SIDEBAR_DRAFT_LABEL_CLASS =
  'ml-2 shrink-0 rounded-md border border-[var(--theme-border-secondary)] px-1.5 text-nano leading-4 font-medium text-[var(--theme-text-secondary)]';

const SIDEBAR_ACTION_ROW_CLASS = `flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-sm leading-snug transition-colors ${FOCUS_VISIBLE_RING_INSET_CLASS}`;

export const SIDEBAR_NAV_ACTION_CLASS = `${SIDEBAR_ACTION_ROW_CLASS} min-h-9 no-underline hover:bg-[var(--theme-bg-tertiary)]/70 active:bg-[var(--theme-bg-tertiary)] [@media(hover:none)]:min-h-11`;

export const SIDEBAR_SECONDARY_ACTION_CLASS = `${SIDEBAR_ACTION_ROW_CLASS} min-h-9 text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] [@media(hover:none)]:min-h-11`;
