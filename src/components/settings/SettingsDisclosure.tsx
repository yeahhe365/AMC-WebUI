import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

interface SettingsDisclosureProps {
  itemId: string;
  label: string;
  value: string;
  children: ReactNode;
}

export function SettingsDisclosure({ itemId, label, value, children }: SettingsDisclosureProps) {
  return (
    <details data-settings-item={itemId} className="group/settings-row min-w-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 py-3 text-sm text-[var(--theme-text-primary)] transition-colors hover:text-[var(--theme-text-link)] focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 font-medium wrap-anywhere">{label}</span>
        <span className="min-w-0 max-w-[55%] text-right text-[var(--theme-text-secondary)] wrap-anywhere">{value}</span>
        <ChevronRight
          size={16}
          aria-hidden
          className="-ml-1 shrink-0 text-[var(--theme-text-tertiary)] transition-transform group-open/settings-row:rotate-90"
        />
      </summary>
      <div className="divide-y divide-[var(--theme-border-secondary)]/40 pb-2 ps-3">{children}</div>
    </details>
  );
}
