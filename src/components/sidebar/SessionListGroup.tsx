import React from 'react';
import type { SavedChatSession } from '@/types';
import type { SessionItemPassedProps } from './sidebarTypes';
import { LimitedSessionList } from './LimitedSessionList';

interface SessionListGroupProps {
  title?: string;
  label?: string;
  variant?: 'default' | 'pinned';
  sessions: SavedChatSession[];
  sessionItemProps?: SessionItemPassedProps;
  isDragging?: boolean;
  animateExits?: boolean;
  listKey?: string;
}

export const SessionListGroup: React.FC<SessionListGroupProps> = ({
  title,
  label,
  variant = 'default',
  sessions,
  sessionItemProps,
  isDragging,
  animateExits = true,
  listKey,
}) => {
  return (
    <section className={variant === 'pinned' ? 'mb-2' : undefined}>
      {title && (
        <div
          className={`px-2.5 pb-1 text-xs font-medium [@media(max-height:480px)]:pt-0 ${
            variant === 'pinned'
              ? 'mb-1 flex items-center gap-2 pt-3 text-[var(--theme-text-primary)]'
              : 'pt-3 text-[var(--theme-text-secondary)]'
          }`}
        >
          {variant === 'pinned' && (
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--theme-text-secondary)]" aria-hidden="true" />
          )}
          {title}
        </div>
      )}
      <LimitedSessionList
        sessions={sessions}
        sessionItemProps={sessionItemProps}
        isDragging={isDragging}
        label={label ?? title}
        animateExits={animateExits}
        listKey={listKey}
      />
    </section>
  );
};
