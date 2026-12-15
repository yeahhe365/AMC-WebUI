import React, { type RefObject } from 'react';

interface InlineRenameInputProps {
  editInputRef: RefObject<HTMLInputElement | null>;
  label: string;
  title: string;
  onTitleChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const InlineRenameInput: React.FC<InlineRenameInputProps> = ({
  editInputRef,
  label,
  title,
  onTitleChange,
  onBlur,
  onKeyDown,
}) => (
  <input
    ref={editInputRef}
    type="text"
    aria-label={label}
    enterKeyHint="done"
    value={title}
    onChange={onTitleChange}
    onFocus={(event) => {
      event.currentTarget.select();
      event.currentTarget.scrollLeft = 0;
    }}
    onBlur={onBlur}
    onKeyDown={(event) => {
      event.stopPropagation();
      onKeyDown(event);
    }}
    onClick={(event) => event.stopPropagation()}
    onDoubleClick={(event) => event.stopPropagation()}
    className="h-7 w-full min-w-0 rounded-md border border-[var(--theme-border-focus)] bg-[var(--theme-bg-input)] px-2 text-sm text-[var(--theme-text-primary)] outline-none [@media(hover:none)]:h-10 [@media(hover:none)]:text-base"
  />
);
