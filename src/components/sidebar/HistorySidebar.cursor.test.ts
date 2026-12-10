import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS, SIDEBAR_ICON_LINK_BUTTON_CLASS } from './sidebarStyles';

const historySidebarPath = path.resolve(__dirname, './HistorySidebar.tsx');

describe('HistorySidebar cursor affordances', () => {
  it('uses the horizontal resize cursor on blank sidebar toggle areas', () => {
    const source = fs.readFileSync(historySidebarPath, 'utf8');

    expect(source).toContain('cursor-ew-resize overflow-y-auto');
    expect(source).toContain('flex cursor-auto flex-col items-center');
    expect(source).toContain('transition-colors min-h-[50px] cursor-auto');
    expect(source).toContain('w-full min-w-14 cursor-ew-resize');
    expect(SIDEBAR_CLICKABLE_ICON_BUTTON_CLASS).toContain('cursor-pointer');
    expect(SIDEBAR_ICON_LINK_BUTTON_CLASS).toContain('no-underline');
    expect(SIDEBAR_ICON_LINK_BUTTON_CLASS).toContain('focus-visible:ring-[var(--theme-border-focus)]');
  });
});
