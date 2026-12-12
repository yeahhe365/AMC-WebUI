import { forwardRef, type InputHTMLAttributes } from 'react';

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(({ className = '', ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={`size-4 shrink-0 cursor-pointer rounded border-[var(--theme-border-secondary)] accent-[var(--theme-bg-accent)] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    {...props}
  />
));
Checkbox.displayName = 'Checkbox';
