import { forwardRef, type ButtonHTMLAttributes } from 'react';
import {
  ICON_BUTTON_CLASS,
  SETTINGS_DANGER_OUTLINE_BUTTON_CLASS,
  SETTINGS_DANGER_SOLID_BUTTON_CLASS,
  SETTINGS_OUTLINE_BUTTON_CLASS,
  SETTINGS_PRIMARY_ACTION_BUTTON_CLASS,
  SETTINGS_SECONDARY_ACTION_BUTTON_CLASS,
  SETTINGS_TOUCH_ICON_TARGET_CLASS,
  SMALL_ICON_BUTTON_CLASS,
} from '@/constants/buttonClasses';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'dangerSolid' | 'ghost' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  ariaLabel: string;
  size?: 'sm' | 'icon';
}

const PRIMARY_SM_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--theme-bg-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--theme-text-accent)] shadow-sm transition-colors hover:bg-[var(--theme-bg-accent-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY_SM_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--theme-text-primary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50';
const OUTLINE_MD_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-border-secondary)] bg-transparent px-3.5 py-2 text-sm font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] disabled:cursor-not-allowed disabled:opacity-50';
const DANGER_MD_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-text-danger)]/30 bg-transparent px-3.5 py-2 text-sm font-medium text-[var(--theme-text-danger)] transition-colors hover:bg-[var(--theme-bg-danger)]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] disabled:cursor-not-allowed disabled:opacity-50';
const DANGER_SOLID_MD_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-transparent bg-[var(--theme-bg-danger)] px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--theme-bg-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--theme-bg-primary)] disabled:cursor-not-allowed disabled:opacity-50';
const GHOST_SM_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-transparent px-3 py-1.5 text-xs font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50';
const GHOST_MD_CLASS =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-transparent px-3.5 py-2 text-sm font-medium text-[var(--theme-text-secondary)] transition-colors hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-border-focus)] disabled:cursor-not-allowed disabled:opacity-50';
const ICON_CLASS = `${ICON_BUTTON_CLASS} inline-flex items-center justify-center`;

const getButtonClassName = (variant: ButtonVariant, size: ButtonSize): string => {
  if (size === 'icon' || variant === 'icon') {
    return ICON_CLASS;
  }

  if (size === 'sm') {
    switch (variant) {
      case 'secondary':
        return SECONDARY_SM_CLASS;
      case 'outline':
        return SETTINGS_OUTLINE_BUTTON_CLASS;
      case 'danger':
        return SETTINGS_DANGER_OUTLINE_BUTTON_CLASS;
      case 'dangerSolid':
        return SETTINGS_DANGER_SOLID_BUTTON_CLASS;
      case 'ghost':
        return GHOST_SM_CLASS;
      case 'primary':
      default:
        return PRIMARY_SM_CLASS;
    }
  }

  switch (variant) {
    case 'secondary':
      return SETTINGS_SECONDARY_ACTION_BUTTON_CLASS;
    case 'outline':
      return OUTLINE_MD_CLASS;
    case 'danger':
      return DANGER_MD_CLASS;
    case 'dangerSolid':
      return DANGER_SOLID_MD_CLASS;
    case 'ghost':
      return GHOST_MD_CLASS;
    case 'primary':
    default:
      return SETTINGS_PRIMARY_ACTION_BUTTON_CLASS;
  }
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', type = 'button', className = '', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={`${getButtonClassName(variant, size)} ${SETTINGS_TOUCH_ICON_TARGET_CLASS} ${className}`}
      {...props}
    />
  ),
);
Button.displayName = 'Button';

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ ariaLabel, size = 'icon', type = 'button', className = '', ...props }, ref) => {
    const baseClassName = size === 'sm' ? SMALL_ICON_BUTTON_CLASS : ICON_BUTTON_CLASS;

    return (
      <button
        ref={ref}
        type={type}
        className={`${baseClassName} inline-flex items-center justify-center ${SETTINGS_TOUCH_ICON_TARGET_CLASS} ${className}`}
        {...props}
        aria-label={ariaLabel}
      />
    );
  },
);
IconButton.displayName = 'IconButton';
