import { Blocks, Database, Info, LayoutGrid, MessagesSquare, Palette, PanelsTopLeft } from 'lucide-react';
import type { SettingsCategory } from '@/constants/settingsTabs';

export const SETTINGS_CATEGORY_ICONS = {
  general: LayoutGrid,
  gemini: PanelsTopLeft,
  models: MessagesSquare,
  interface: Palette,
  tools: Blocks,
  data: Database,
  about: Info,
} satisfies Record<SettingsCategory, typeof LayoutGrid>;
