import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GroupItem, type GroupItemProps } from './GroupItem';

export type SortableGroupItemProps = GroupItemProps;

export const SortableGroupItem: React.FC<SortableGroupItemProps> = (props) => {
  const { group } = props;
  const sortableId = `group:${group.id}`;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: sortableId,
    data: { type: 'group', group },
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : undefined,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <GroupItem
        {...props}
        dragHandleProps={{ ...attributes, ...listeners, ref: setActivatorNodeRef }}
        isSortableDragging={isDragging}
      />
    </div>
  );
};
