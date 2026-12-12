import type { ElementType } from 'react';
import {
  AlertTriangle,
  FileArchive,
  FileAudio,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileVideo,
  ImageIcon,
  Presentation,
  Youtube,
} from 'lucide-react';
import { PdfFileIcon, DocFileIcon } from '@/components/icons/FileFormatIcons';
import { MediaResolution } from '@/types';
import { resolveFileCategory, type FileCategory } from './fileTypeClassification';

/**
 * File-type category palette.
 *
 * Category colors carry meaning (image vs audio vs video, ...) so they are not
 * collapsed onto the semantic status tokens — but they live in this single
 * table instead of being spelled out at every call site. Lightness follows the
 * Tailwind `dark:` variant declared here; Sepia overrides per category are
 * declared in `src/styles/main.css` under the `.theme-sepia` utility override
 * block (warm approximations, acceptable as category tints on parchment).
 * Class names are written out in full so Tailwind's scanner can extract them.
 */
const CATEGORY_PALETTE: Record<
  FileCategory,
  { Icon: ElementType; colorClass: string; bgClass: string; sepiaIconClass?: string; sepiaBgClass?: string }
> = {
  image: {
    Icon: ImageIcon,
    colorClass: 'text-blue-500 dark:text-blue-400',
    bgClass: 'bg-blue-500/10 dark:bg-blue-400/10',
    sepiaIconClass: 'sepia-file-image',
    sepiaBgClass: 'sepia-file-image-bg',
  },
  audio: {
    Icon: FileAudio,
    colorClass: 'text-purple-500 dark:text-purple-400',
    bgClass: 'bg-purple-500/10 dark:bg-purple-400/10',
    sepiaIconClass: 'sepia-file-audio',
    sepiaBgClass: 'sepia-file-audio-bg',
  },
  video: {
    Icon: FileVideo,
    colorClass: 'text-pink-500 dark:text-pink-400',
    bgClass: 'bg-pink-500/10 dark:bg-pink-400/10',
    sepiaIconClass: 'sepia-file-video',
    sepiaBgClass: 'sepia-file-video-bg',
  },
  youtube: {
    Icon: Youtube,
    colorClass: 'text-red-600 dark:text-red-500',
    bgClass: 'bg-red-600/10 dark:bg-red-500/10',
    sepiaIconClass: 'sepia-file-youtube',
    sepiaBgClass: 'sepia-file-youtube-bg',
  },
  pdf: {
    Icon: PdfFileIcon,
    colorClass: 'text-red-500 dark:text-red-400',
    bgClass: 'bg-red-500/10 dark:bg-red-400/10',
    sepiaIconClass: 'sepia-file-pdf',
    sepiaBgClass: 'sepia-file-pdf-bg',
  },
  doc: {
    Icon: DocFileIcon,
    colorClass: 'text-blue-600 dark:text-blue-500',
    bgClass: 'bg-blue-600/10 dark:bg-blue-500/10',
    sepiaIconClass: 'sepia-file-doc',
    sepiaBgClass: 'sepia-file-doc-bg',
  },
  presentation: {
    Icon: Presentation,
    colorClass: 'text-orange-600 dark:text-orange-500',
    bgClass: 'bg-orange-600/10 dark:bg-orange-500/10',
    sepiaIconClass: 'sepia-file-presentation',
    sepiaBgClass: 'sepia-file-presentation-bg',
  },
  spreadsheet: {
    Icon: FileSpreadsheet,
    colorClass: 'text-emerald-600 dark:text-emerald-500',
    bgClass: 'bg-emerald-600/10 dark:bg-emerald-500/10',
    sepiaIconClass: 'sepia-file-spreadsheet',
    sepiaBgClass: 'sepia-file-spreadsheet-bg',
  },
  archive: {
    Icon: FileArchive,
    colorClass: 'text-amber-500 dark:text-amber-400',
    bgClass: 'bg-amber-500/10 dark:bg-amber-400/10',
    sepiaIconClass: 'sepia-file-archive',
    sepiaBgClass: 'sepia-file-archive-bg',
  },
  code: {
    Icon: FileCode2,
    colorClass: 'text-cyan-600 dark:text-cyan-400',
    bgClass: 'bg-cyan-500/10 dark:bg-cyan-400/10',
    sepiaIconClass: 'sepia-file-code',
    sepiaBgClass: 'sepia-file-code-bg',
  },
  text: {
    Icon: FileText,
    colorClass: 'text-slate-500 dark:text-slate-400',
    bgClass: 'bg-slate-500/10 dark:bg-slate-400/10',
    sepiaIconClass: 'sepia-file-text',
    sepiaBgClass: 'sepia-file-text-bg',
  },
  error: {
    Icon: AlertTriangle,
    colorClass: 'text-[var(--theme-text-danger)]',
    bgClass: 'bg-[var(--theme-bg-danger)]/10',
  },
};

export const CATEGORY_STYLES: Record<FileCategory, { Icon: ElementType; colorClass: string; bgClass: string }> =
  Object.fromEntries(
    Object.entries(CATEGORY_PALETTE).map(([category, { Icon, colorClass, bgClass, sepiaIconClass, sepiaBgClass }]) => [
      category,
      {
        Icon,
        colorClass: sepiaIconClass ? `${colorClass} ${sepiaIconClass}` : colorClass,
        bgClass: sepiaBgClass ? `${bgClass} ${sepiaBgClass}` : bgClass,
      },
    ]),
  ) as Record<FileCategory, { Icon: ElementType; colorClass: string; bgClass: string }>;

export const getFileDisplayMeta = (file: { name?: string; type?: string; error?: string | null }) => {
  const category = resolveFileCategory(file);
  const styles = CATEGORY_STYLES[category] || CATEGORY_STYLES.text;
  return {
    category,
    ...styles,
  };
};

export const getResolutionColor = (resolution?: MediaResolution): string => {
  switch (resolution) {
    case MediaResolution.MEDIA_RESOLUTION_LOW:
      return 'text-[var(--theme-text-success)] hover:text-[var(--theme-text-success)]';
    case MediaResolution.MEDIA_RESOLUTION_MEDIUM:
      return 'text-[var(--theme-text-info)] hover:text-[var(--theme-text-info)]';
    case MediaResolution.MEDIA_RESOLUTION_HIGH:
      return 'text-[var(--theme-text-link)] hover:text-[var(--theme-text-link)]';
    case MediaResolution.MEDIA_RESOLUTION_ULTRA_HIGH:
      return 'text-[var(--theme-text-warning)] hover:text-[var(--theme-text-warning)]';
    default:
      return 'text-white/80 hover:text-white';
  }
};
