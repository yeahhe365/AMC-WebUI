import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';

interface SettingsRowProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
  label: string;
  value?: ReactNode;
  icon?: LucideIcon;
}

export const SettingsRow = forwardRef<HTMLButtonElement, SettingsRowProps>(function SettingsRow(
  { label, value, icon: Icon, className = '', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      className={`group flex min-h-14 w-full items-center gap-3 py-3 text-left text-sm text-[var(--theme-text-primary)] transition-colors hover:text-[var(--theme-text-link)] focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] max-[360px]:gap-2 ${className}`}
    >
      {Icon && (
        <Icon size={18} strokeWidth={1.75} className="shrink-0 text-[var(--theme-text-secondary)]" aria-hidden />
      )}
      <span className="min-w-0 flex-1 font-medium wrap-anywhere">{label}</span>
      {value && (
        <span className="min-w-0 max-w-[55%] text-right text-[var(--theme-text-secondary)] wrap-anywhere">{value}</span>
      )}
      <ChevronRight
        size={16}
        aria-hidden
        className="-ml-1 shrink-0 text-[var(--theme-text-tertiary)] group-hover:text-[var(--theme-text-link)]"
      />
    </button>
  );
});
