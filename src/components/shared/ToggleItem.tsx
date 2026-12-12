import React, { useId } from 'react';
import { Info } from 'lucide-react';
import { Tooltip } from './Tooltip';
import { Toggle } from './Toggle';

interface ToggleItemProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  tooltip?: string;
  small?: boolean;
  disabled?: boolean;
  /** Optional inline control rendered after the label (e.g. a preview icon). */
  labelTrailing?: React.ReactNode;
}

export const ToggleItem: React.FC<ToggleItemProps> = ({
  label,
  checked,
  onChange,
  tooltip,
  small = false,
  disabled = false,
  labelTrailing,
}) => {
  const descriptionId = useId();
  const rowPaddingClass = small ? 'py-2' : 'py-3';
  const labelSizeClass = small ? 'text-xs' : 'text-sm font-medium';
  const labelColorClass = small || disabled ? 'text-[var(--theme-text-secondary)]' : 'text-[var(--theme-text-primary)]';

  return (
    <div className={`group relative flex select-none items-center justify-between rounded-lg ${rowPaddingClass}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={tooltip ? descriptionId : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="absolute inset-0 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed"
      />
      <div className="pointer-events-none relative flex min-w-0 flex-1 items-center gap-1.5 pr-4">
        <span
          aria-hidden="true"
          className={`${labelSizeClass} ${labelColorClass} ${disabled ? '' : 'group-hover:text-[var(--theme-text-primary)]'} transition-colors`}
        >
          {label}
        </span>
        {tooltip && (
          <div className="pointer-events-auto flex shrink-0 items-center">
            <span id={descriptionId} className="sr-only">
              {tooltip}
            </span>
            <Tooltip text={tooltip}>
              <Info
                size={14}
                aria-hidden="true"
                className="text-[var(--theme-text-tertiary)] hover:text-[var(--theme-text-secondary)] cursor-help transition-colors"
                strokeWidth={1.5}
              />
            </Tooltip>
          </div>
        )}
        {labelTrailing && <div className="pointer-events-auto flex shrink-0 items-center">{labelTrailing}</div>}
      </div>
      <div className={`pointer-events-none relative shrink-0 ${disabled ? 'opacity-45' : ''}`}>
        <Toggle checked={checked} onChange={onChange} disabled={disabled} interactive={false} ariaLabel={label} />
      </div>
    </div>
  );
};
