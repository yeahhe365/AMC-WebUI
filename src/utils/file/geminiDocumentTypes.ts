import {
  EXTENSION_TO_MIME,
  SUPPORTED_DOC_MIME_TYPES,
  SUPPORTED_PRESENTATION_MIME_TYPES,
  SUPPORTED_SPREADSHEET_MIME_TYPES,
} from '@/constants/fileTypeSupport';

export function getGeminiDocumentKind(file: { name: string; type: string }): 'pages' | 'spreadsheet' | undefined {
  const extension = file.name.match(/\.[^.]+$/)?.[0].toLowerCase() ?? '';
  const mime = EXTENSION_TO_MIME[extension] ?? file.type;
  if (mime !== 'text/csv' && SUPPORTED_SPREADSHEET_MIME_TYPES.includes(mime)) return 'spreadsheet';
  if (
    mime === 'application/pdf' ||
    SUPPORTED_DOC_MIME_TYPES.includes(mime) ||
    SUPPORTED_PRESENTATION_MIME_TYPES.includes(mime)
  )
    return 'pages';
  return undefined;
}
