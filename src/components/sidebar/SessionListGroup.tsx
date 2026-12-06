import React from 'react';
import type { SavedChatSession } from '@/types';
import type { SessionItemPassedProps } from './sidebarTypes';
import { LimitedSessionList } from './LimitedSessionList';

interface SessionListGroupProps {
  title?: string;
  sessions: SavedChatSession[];
  sessionItemProps?: SessionItemPassedProps;
  isDragging?: boolean;
}

export const SessionListGroup: React.FC<SessionListGroupProps> = ({
  title,
  sessions,
  sessionItemProps,
  isDragging,
}) => {
  return (
    <div>
      {title && <div className="px-2.5 pt-3 pb-1 text-xs font-medium text-[var(--theme-text-secondary)]">{title}</div>}
      <LimitedSessionList sessions={sessions} sessionItemProps={sessionItemProps} isDragging={isDragging} />
    </div>
  );
};
