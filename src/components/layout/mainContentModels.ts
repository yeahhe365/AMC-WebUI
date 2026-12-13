import type { SideViewContent } from '@/types';

export const buildSidePanelKey = (content: SideViewContent | null) =>
  content ? `${content.type}:${content.title}:${content.content.slice(0, 64)}` : 'side-panel-empty';
