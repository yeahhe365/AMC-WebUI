import React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { Info } from 'lucide-react';
import { useI18n } from '@/contexts/I18nContext';
import { interpolate } from '@/i18n/interpolate';
import { useWindowContext } from '@/contexts/WindowContext';

export interface TooltipProps {
  text: React.ReactNode;
  children: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  className?: string;
  delayDuration?: number;
  asChild?: boolean;
  variant?: 'default' | 'dark';
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export const Tooltip: React.FC<TooltipProps> = ({
  text,
  children,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  className = '',
  delayDuration = 200,
  asChild = false,
  variant = 'default',
  open,
  onOpenChange,
}) => {
  const { document: targetDocument } = useWindowContext();
  if (!text) {
    return <>{children}</>;
  }

  const isDarkVariant = variant === 'dark';
  const contentStyle = isDarkVariant
    ? 'border-white/20 bg-zinc-900/95 text-zinc-100 shadow-2xl backdrop-blur-md'
    : 'border-[var(--theme-border-secondary)] bg-[var(--theme-bg-tertiary)] text-[var(--theme-text-primary)] shadow-lg backdrop-blur-md';

  const arrowStyle = isDarkVariant
    ? 'fill-zinc-900 stroke-white/20 stroke-1'
    : 'fill-[var(--theme-bg-tertiary)] stroke-[var(--theme-border-secondary)] stroke-1';

  return (
    <TooltipPrimitive.Provider delayDuration={delayDuration}>
      <TooltipPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <TooltipPrimitive.Trigger asChild>
          {asChild && React.isValidElement(children) ? (
            children
          ) : (
            <span className="ml-1.5 inline-flex items-center cursor-help">{children}</span>
          )}
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal container={targetDocument.body}>
          <TooltipPrimitive.Content
            side={side}
            align={align}
            sideOffset={sideOffset}
            collisionPadding={8}
            className={`z-[9999] max-w-[min(20rem,calc(100vw-1rem))] wrap-anywhere rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-opacity duration-150 leading-relaxed select-none ${contentStyle} ${className}`}
          >
            {text}
            <TooltipPrimitive.Arrow className={arrowStyle} width={8} height={4} />
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
};

export function InfoTooltip({ label, text }: { label: string; text: string }) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const openOnPress = React.useRef(false);
  return (
    <Tooltip asChild open={open} onOpenChange={setOpen} text={text}>
      <button
        type="button"
        aria-label={interpolate(t('fieldHelp'), { label })}
        className="-my-1 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-[var(--theme-text-tertiary)] hover:bg-[var(--theme-bg-tertiary)] hover:text-[var(--theme-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] [@media(pointer:coarse)]:-my-3 [@media(pointer:coarse)]:[label+&]:-my-1.5 [@media(pointer:coarse)]:size-11"
        onFocus={(event) => {
          const trigger = event.currentTarget;
          if (!trigger.matches(':focus-visible')) return;
          // Radix dismisses on scroll, including the browser's scroll to a newly focused button.
          event.preventDefault();
          trigger.ownerDocument.defaultView?.requestAnimationFrame(() => {
            if (trigger === trigger.ownerDocument.activeElement) setOpen(true);
          });
        }}
        onPointerDown={() => {
          // On touch, focus may open the tooltip between pointerdown and click.
          openOnPress.current = open;
        }}
        onClick={(event) => {
          // Radix closes on click by default. Touch users need a tap to toggle the hint.
          event.preventDefault();
          setOpen(event.detail === 0 || !openOnPress.current);
        }}
      >
        <Info size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}
