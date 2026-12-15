import * as React from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import { Search, X } from 'lucide-react';
import type * as DialogPrimitive from '@radix-ui/react-dialog';
import { Dialog, DialogContent, DialogClose, DialogTitle } from './Dialog';

export const Command = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive>
>(({ className = '', ...props }, ref) => (
  <CommandPrimitive
    ref={ref}
    className={`flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl bg-[var(--theme-bg-primary)] text-[var(--theme-text-primary)] ${className}`}
    {...props}
  />
));

export type CommandDialogProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root> & {
  children?: React.ReactNode;
  className?: string;
  commandProps?: React.ComponentPropsWithoutRef<typeof CommandPrimitive>;
  closeLabel: string;
  label: string;
};

export const CommandDialog: React.FC<CommandDialogProps> = ({
  children,
  className = '',
  commandProps,
  closeLabel,
  label,
  ...props
}) => {
  const previousFocus = React.useRef<HTMLElement | null>(null);
  return (
    <Dialog {...props}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onEscapeKeyDown={(event) => {
          if (event.isComposing || event.keyCode === 229) event.preventDefault();
        }}
        onOpenAutoFocus={(event) => {
          const active = (event.target as HTMLElement).ownerDocument.activeElement;
          previousFocus.current = active as HTMLElement | null;
        }}
        onCloseAutoFocus={(event) => {
          // A keyboard-opened dialog has no Radix trigger to restore focus to.
          const target = previousFocus.current;
          if (target?.isConnected && target.ownerDocument.activeElement === target.ownerDocument.body) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
        closeLabel={closeLabel}
        className={`flex self-start mt-[clamp(0px,calc(50dvh-13.25rem),20dvh)] max-h-[calc(100dvh-2rem)] max-w-xl flex-col overflow-hidden border-[var(--theme-border-secondary)] bg-[var(--theme-bg-primary)] p-0! shadow-premium sm:rounded-2xl ${className}`}
      >
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <Command
          label={label}
          className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-micro [&_[cmdk-group-heading]]:text-[var(--theme-text-tertiary)] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-1.5 [&_[cmdk-input-wrapper]_svg]:h-4 [&_[cmdk-input-wrapper]_svg]:w-4 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-3 [&_[cmdk-item]]:py-2.5 [&_[cmdk-item]_svg]:h-4 [&_[cmdk-item]_svg]:w-4"
          {...commandProps}
        >
          {children}
        </Command>
      </DialogContent>
    </Dialog>
  );
};

export const CommandInput = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Input>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Input> & { closeLabel?: string }
>(({ className = '', closeLabel, ...props }, ref) => (
  <div
    className="flex shrink-0 items-center border-b border-[var(--theme-border-secondary)] pl-3.5 pr-1"
    cmdk-input-wrapper=""
  >
    <Search className="mr-2.5 h-4 w-4 shrink-0 text-[var(--theme-text-tertiary)]" />
    <CommandPrimitive.Input
      ref={ref}
      className={`flex h-12 flex-1 min-w-0 rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-[var(--theme-text-tertiary)] text-[var(--theme-text-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
    {closeLabel && (
      <DialogClose
        aria-label={closeLabel}
        className="grid size-9 shrink-0 place-items-center rounded-xl text-[var(--theme-text-secondary)] hover:bg-[var(--theme-bg-tertiary)] focus-visible:outline-2 focus-visible:outline-[var(--theme-border-focus)] pointer-coarse:size-11"
      >
        <X size={16} aria-hidden />
      </DialogClose>
    )}
  </div>
));
CommandInput.displayName = CommandPrimitive.Input.displayName;

export const CommandList = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.List>
>(({ className = '', ...props }, ref) => (
  <CommandPrimitive.List
    ref={ref}
    className={`min-h-0 max-h-[340px] overflow-y-auto overflow-x-hidden overscroll-contain p-1.5 custom-scrollbar ${className}`}
    {...props}
  />
));
CommandList.displayName = CommandPrimitive.List.displayName;

export const CommandEmpty = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Empty>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Empty>
>((props, ref) => (
  <CommandPrimitive.Empty
    ref={ref}
    className="py-8 text-center text-xs text-[var(--theme-text-tertiary)] font-medium"
    {...props}
  />
));
CommandEmpty.displayName = CommandPrimitive.Empty.displayName;

export const CommandGroup = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Group>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Group>
>(({ className = '', ...props }, ref) => (
  <CommandPrimitive.Group
    ref={ref}
    className={`overflow-hidden p-1 text-[var(--theme-text-primary)] [&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-micro [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-[var(--theme-text-tertiary)] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider ${className}`}
    {...props}
  />
));
CommandGroup.displayName = CommandPrimitive.Group.displayName;

export const CommandSeparator = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Separator>
>(({ className = '', ...props }, ref) => (
  <CommandPrimitive.Separator
    ref={ref}
    className={`-mx-1 my-1.5 h-px bg-[var(--theme-border-secondary)] ${className}`}
    {...props}
  />
));
CommandSeparator.displayName = CommandPrimitive.Separator.displayName;

export const CommandItem = React.forwardRef<
  React.ElementRef<typeof CommandPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof CommandPrimitive.Item>
>(({ className = '', ...props }, ref) => (
  <CommandPrimitive.Item
    ref={ref}
    className={`relative flex cursor-pointer pointer-coarse:min-h-11 select-none items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium outline-none transition-colors data-[disabled=true]:pointer-events-none data-[selected=true]:bg-[var(--theme-bg-tertiary)] data-[selected=true]:text-[var(--theme-text-primary)] data-[disabled=true]:opacity-50 text-[var(--theme-text-secondary)] hover:text-[var(--theme-text-primary)] ${className}`}
    {...props}
  />
));
CommandItem.displayName = CommandPrimitive.Item.displayName;

export const CommandShortcut = ({ className = '', ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
  return (
    <span
      className={`ml-auto shrink-0 text-micro font-mono text-[var(--theme-text-tertiary)] bg-[var(--theme-bg-secondary)] border border-[var(--theme-border-secondary)] px-1.5 py-0.5 rounded shadow-2xs ${className}`}
      {...props}
    />
  );
};
CommandShortcut.displayName = 'CommandShortcut';
