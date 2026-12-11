import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Virtuoso, type VirtuosoHandle } from 'react-virtuoso';
import { type SavedChatSession } from '@/types';
import { SessionItem } from './SessionItem';
import { type SessionItemPassedProps } from './sidebarTypes';
import { useSidebarItemContext } from './SidebarItemContext';
import { AnimatedRows } from './AnimatedRows';

const VIRTUALIZATION_THRESHOLD = 50;
const ESTIMATED_ITEM_HEIGHT = 38;

interface LimitedSessionListProps {
  sessions: SavedChatSession[];
  sessionItemProps?: SessionItemPassedProps;
  className?: string;
  isDragging?: boolean;
  scrollParent?: HTMLElement | null;
  label?: string;
  animateExits?: boolean;
  /** Remounts the row container when switching between filtered and full lists. */
  listKey?: string;
}

export const LimitedSessionList: React.FC<LimitedSessionListProps> = ({
  sessions,
  sessionItemProps,
  className,
  isDragging,
  scrollParent: propScrollParent,
  label,
  animateExits = true,
  listKey,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const context = useSidebarItemContext();
  const [internalScrollParent, setInternalScrollParent] = useState<HTMLElement | undefined>(undefined);

  const scrollParent = propScrollParent ?? context?.scrollContainerRef?.current ?? internalScrollParent;

  const isLargeList = sessions.length > VIRTUALIZATION_THRESHOLD;

  useLayoutEffect(() => {
    if (scrollParent) return;
    if (containerRef.current) {
      const parent = containerRef.current.closest<HTMLElement>('.overflow-y-auto');
      if (parent) {
        setInternalScrollParent(parent);
      }
    }
  }, [scrollParent]);

  const activeSessionId = sessionItemProps?.activeSessionId ?? context?.activeSessionId ?? null;
  const privacyEnabled = sessionItemProps?.privacyEnabled ?? context?.privacyEnabled;
  const isSearchResult = Boolean(context?.searchQuery?.trim());
  const activeIndex =
    isLargeList && !isSearchResult ? sessions.findIndex((session) => session.id === activeSessionId) : -1;

  useEffect(() => {
    if (activeIndex >= 0) {
      virtuosoRef.current?.scrollIntoView({ index: activeIndex, behavior: 'auto', align: 'center' });
    }
  }, [activeIndex, activeSessionId, scrollParent]);

  const VirtuosoList = useMemo(() => {
    return React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
      ({ style, children, ...props }, ref) => (
        <div ref={ref} role="list" aria-label={label} style={style} className={className} {...props}>
          {children}
        </div>
      ),
    );
  }, [className, label]);

  const virtuosoComponents = useMemo(
    () => ({
      List: VirtuosoList,
    }),
    [VirtuosoList],
  );

  if (!isLargeList) {
    return (
      <AnimatedRows
        key={listKey}
        className={className}
        rowKeys={sessions.map((session) => `session:${session.id}`)}
        ready={!isDragging}
        label={label}
        animateExits={animateExits && !privacyEnabled}
      >
        {sessions.map((session) => (
          <SessionItem key={session.id} session={session} {...sessionItemProps} />
        ))}
      </AnimatedRows>
    );
  }

  return (
    <div ref={containerRef} className="w-full">
      {scrollParent ? (
        <Virtuoso
          ref={virtuosoRef}
          customScrollParent={scrollParent}
          data={sessions}
          computeItemKey={(_index, session) => session.id}
          itemContent={(_index, session) => <SessionItem key={session.id} session={session} {...sessionItemProps} />}
          components={virtuosoComponents}
          defaultItemHeight={ESTIMATED_ITEM_HEIGHT}
          initialTopMostItemIndex={activeIndex > 0 ? { index: activeIndex, align: 'center' } : 0}
          initialItemCount={activeIndex > 0 ? 0 : VIRTUALIZATION_THRESHOLD}
          increaseViewportBy={{ top: 200, bottom: 200 }}
        />
      ) : (
        <ul className={className} aria-label={label}>
          {sessions.slice(0, VIRTUALIZATION_THRESHOLD).map((session) => (
            <SessionItem key={session.id} session={session} {...sessionItemProps} />
          ))}
        </ul>
      )}
    </div>
  );
};
