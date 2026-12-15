import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { FOCUS_VISIBLE_RING_INSET_CLASS } from '@/constants/focusClasses';

interface ConnectionDisclosureProps {
  itemId: string;
  label: string;
  value?: string;
  children: ReactNode;
}

export const ConnectionDisclosure = ({ itemId, label, value, children }: ConnectionDisclosureProps) => (
  <details className="group/connection" data-settings-item={itemId}>
    <summary
      className={`flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-lg py-2 text-sm text-[var(--theme-text-primary)] hover:text-[var(--theme-text-link)] [&::-webkit-details-marker]:hidden ${FOCUS_VISIBLE_RING_INSET_CLASS}`}
    >
      <span className="min-w-0 flex-1 font-medium wrap-anywhere">{label}</span>
      {value && (
        <span className="max-w-[58%] text-right text-[var(--theme-text-secondary)] wrap-anywhere">{value}</span>
      )}
      <ChevronRight
        size={16}
        className="shrink-0 text-[var(--theme-text-tertiary)] group-open/connection:rotate-90"
        aria-hidden
      />
    </summary>
    <div className="space-y-4 pb-4 pt-1">{children}</div>
  </details>
);
