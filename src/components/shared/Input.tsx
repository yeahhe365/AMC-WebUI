import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { SETTINGS_INPUT_CLASS } from '@/constants/formClasses';

export type InputSize = 'default' | 'compact';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: ReactNode;
  hint?: ReactNode;
  size?: InputSize;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, hint, size = 'default', wrapperClassName = '', className = '', ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const sizeClassName = size === 'compact' ? 'px-1.5 py-1.5 font-mono text-xs' : 'w-full px-2.5 py-2 text-sm';
    const inputElement = (
      <input
        ref={ref}
        id={inputId}
        className={`rounded-lg border ${SETTINGS_INPUT_CLASS} ${sizeClassName} focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
      />
    );

    if (!label && !hint) {
      return inputElement;
    }

    return (
      <div className={`space-y-1.5 ${wrapperClassName}`}>
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-[var(--theme-text-secondary)]">
            {label}
          </label>
        )}
        {inputElement}
        {hint && <p className="text-xs text-[var(--theme-text-tertiary)]">{hint}</p>}
      </div>
    );
  },
);
Input.displayName = 'Input';
