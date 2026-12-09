import { stripLegacyLayoutDirective } from '@/utils/live-ui/stripLegacyLayoutDirective';
import { type ChatMessage, type ContentPart, type UploadedFile, type ChatHistoryItem, MediaResolution } from '@/types';
import type { PartMediaResolutionLevel } from '@google/genai';
import { logService } from '@/services/logService';
import {
  isGemini3ImageModel,
  isGemini3Model,
  supportsGeminiImageVideoReferences,
} from '@/utils/model/modelCapabilities';
import { blobToBase64, fileToString } from '@/utils/file/fileEncoding';
import { buildAttachmentTextCacheKey, withAttachmentTextCache } from '@/utils/file/attachmentTextCache';
import {
  getFileKindFlags,
  isImageMimeType,
  isTextFile,
  isVideoMimeType,
  normalizeMimeType,
} from '@/utils/file/fileTypeClassification';
import { getGeminiDocumentKind } from '@/utils/file/geminiDocumentTypes';
import { EXTENSION_TO_MIME } from '@/constants/fileTypeSupport';
import { normalizeYoutubeUrl } from '@/utils/file/youtubeUrl';

import { usesRemoteFileReference } from './fileTransferStrategy';
import { formatHistoryFileApiUnavailablePartText } from './geminiFilesApi';
import { stripReasoningMarkup } from './reasoning';

export const GEMINI_IMAGE_HISTORY_REHYDRATION_ERROR =
  'A previously generated image is missing from this image edit history. Please reattach the image or start a new image edit turn.';

const isGeminiImageHistoryTarget = (modelId?: string): boolean => Boolean(modelId && isGemini3ImageModel(modelId));

// Maps the local MediaResolution enum to @google/genai's PartMediaResolutionLevel enum.
const MEDIA_RESOLUTION_MAP: Record<MediaResolution, PartMediaResolutionLevel> = {
  [MediaResolution.MEDIA_RESOLUTION_LOW]: 'MEDIA_RESOLUTION_LOW' as PartMediaResolutionLevel,
  [MediaResolution.MEDIA_RESOLUTION_MEDIUM]: 'MEDIA_RESOLUTION_MEDIUM' as PartMediaResolutionLevel,
  [MediaResolution.MEDIA_RESOLUTION_HIGH]: 'MEDIA_RESOLUTION_HIGH' as PartMediaResolutionLevel,
  [MediaResolution.MEDIA_RESOLUTION_ULTRA_HIGH]: 'MEDIA_RESOLUTION_ULTRA_HIGH' as PartMediaResolutionLevel,
  [MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED]: 'MEDIA_RESOLUTION_UNSPECIFIED' as PartMediaResolutionLevel,
};

const toPartMediaResolutionLevel = (resolution: MediaResolution): PartMediaResolutionLevel =>
  MEDIA_RESOLUTION_MAP[resolution] ?? ('MEDIA_RESOLUTION_UNSPECIFIED' as PartMediaResolutionLevel);

const normalizePartMediaResolution = (resolution: MediaResolution, isImage: boolean): MediaResolution => {
  if (resolution === MediaResolution.MEDIA_RESOLUTION_ULTRA_HIGH && !isImage) {
    return MediaResolution.MEDIA_RESOLUTION_HIGH;
  }

  return resolution;
};

interface FilePartBuildContext {
  modelId?: string;
  mediaResolution?: MediaResolution;
  preferCodeExecutionFileInputs: boolean;
}

/** Builds a single ContentPart for one uploaded file (or null if it contributes nothing). */
const buildFilePart = async (
  file: UploadedFile,
  context: FilePartBuildContext,
): Promise<{ file: UploadedFile; part: ContentPart | null }> => {
  const enrichedFile = { ...file };
  let part: ContentPart | null = null;

  if (file.omittedFromApiHistory) {
    return { file: enrichedFile, part: { text: formatHistoryFileApiUnavailablePartText(file.name) } };
  }

  if (file.isProcessing || file.error || file.uploadState !== 'active') {
    return { file: enrichedFile, part };
  }

  const fileKindFlags = getFileKindFlags(file);
  const { isImage, isVideo, isYoutube, isPdf, isAudio } = fileKindFlags;
  const isTextLike = isTextFile(file);
  const supportsPartMediaResolution = !!context.modelId && isGemini3Model(context.modelId);

  const documentKind = supportsPartMediaResolution ? getGeminiDocumentKind(file) : undefined;
  const nativeDocument = !!documentKind && !isPdf;
  const nativeMime = nativeDocument
    ? (EXTENSION_TO_MIME[file.name.match(/\.[^.]+$/)?.[0].toLowerCase() ?? ''] ?? file.type)
    : file.type;

  if (usesRemoteFileReference(file) && file.fileUri) {
    // Remote file references are already available to Gemini by URI.
    if (isYoutube) {
      // YouTube URLs should be sent without a mimeType and normalized to canonical format.
      const canonicalUri = normalizeYoutubeUrl(file.fileUri) ?? file.fileUri;
      part = { fileData: { fileUri: canonicalUri } };
    } else {
      part = { fileData: { mimeType: nativeMime, fileUri: file.fileUri } };
    }
  } else {
    // Local files are sent as text or inline data.
    const fileSource = file.rawFile;
    const urlSource = file.dataUrl;

    if (nativeDocument && fileSource instanceof Blob) {
      part = { inlineData: { mimeType: nativeMime, data: await blobToBase64(fileSource) } };
    } else if (nativeDocument && urlSource) {
      const response = await fetch(urlSource);
      if (!response.ok) throw new Error(`Could not read attachment: ${file.name}`);
      const blob = await response.blob();
      enrichedFile.rawFile = blob;
      part = { inlineData: { mimeType: nativeMime, data: await blobToBase64(blob) } };
    } else if (isTextLike) {
      if (context.preferCodeExecutionFileInputs) {
        let base64DataForApi: string | undefined;

        if (fileSource && fileSource instanceof Blob) {
          try {
            base64DataForApi = await blobToBase64(fileSource);
          } catch (base64ConversionError) {
            logService.error(`Failed to convert text file to base64 for ${file.name}`, {
              error: base64ConversionError,
            });
          }
        } else if (urlSource) {
          try {
            const response = await fetch(urlSource);
            const blob = await response.blob();
            base64DataForApi = await blobToBase64(blob);

            if (!enrichedFile.rawFile) {
              enrichedFile.rawFile = new File([blob], file.name, { type: file.type || 'text/plain' });
            }
          } catch (fetchBlobError) {
            logService.error(`Failed to fetch text blob and convert to base64 for ${file.name}`, {
              error: fetchBlobError,
            });
          }
        }

        if (base64DataForApi) {
          part = {
            inlineData: {
              mimeType: file.type || 'text/plain',
              data: base64DataForApi,
            },
          };
        }
      }

      if (!part) {
        // 文本附件此前每条消息都重读一遍 rawFile / dataUrl（CTX-2）；这里按文件身份
        // 走一层进程内缓存，并优先复用已抽好的 `textContent`。
        let textContent = file.textContent ?? '';
        if (!textContent) {
          textContent = await withAttachmentTextCache(
            buildAttachmentTextCacheKey('text', file.id, file.size, file.name),
            async () => {
              if (fileSource && (fileSource instanceof File || fileSource instanceof Blob)) {
                return fileToString(fileSource as File);
              }
              if (urlSource) {
                // Fetch from URL when rawFile is missing.
                const response = await fetch(urlSource);
                return response.text();
              }
              return '';
            },
          );
          if (textContent) {
            enrichedFile.textContent = textContent;
          }
        }
        if (textContent) {
          part = { text: textContent };
        }
      }
    } else {
      // Only allow known inline media types to prevent API 400 errors.
      if (fileKindFlags.isInlineData) {
        let base64DataForApi: string | undefined;

        if (fileSource && fileSource instanceof Blob) {
          try {
            base64DataForApi = await blobToBase64(fileSource);
          } catch (base64ConversionError) {
            logService.error(`Failed to convert rawFile to base64 for ${file.name}`, { error: base64ConversionError });
          }
        } else if (urlSource) {
          try {
            const response = await fetch(urlSource);
            const blob = await response.blob();
            base64DataForApi = await blobToBase64(blob);

            // Recreate rawFile when persistence kept only a blob/data URL.
            if (!enrichedFile.rawFile) {
              enrichedFile.rawFile = new File([blob], file.name, { type: file.type });
            }
          } catch (fetchBlobError) {
            logService.error(`Failed to fetch blob and convert to base64 for ${file.name}`, { error: fetchBlobError });
          }
        }

        if (base64DataForApi) {
          part = { inlineData: { mimeType: file.type, data: base64DataForApi } };
        }
      } else if (file.textContent) {
        part = { text: `[Document: ${file.name}]\n${file.textContent}` };
      } else if (file.name.toLowerCase().endsWith('.docx')) {
        try {
          const { extractDocxText } = await import('@/utils/document/docxPreview');
          if (fileSource && fileSource instanceof Blob) {
            const text = await withAttachmentTextCache(
              buildAttachmentTextCacheKey('docx', file.id, file.size, file.name),
              async () => (await extractDocxText(fileSource as File)).text,
            );
            enrichedFile.textContent = text;
            part = { text: `[Document: ${file.name}]\n${text}` };
          }
        } catch (docxExtractionError) {
          logService.error(`Failed to extract text from docx for chat: ${file.name}`, { error: docxExtractionError });
          part = { text: `[Attachment: ${file.name}]` };
        }
      } else if (file.name.toLowerCase().endsWith('.zip')) {
        try {
          const { generateZipContext } = await import('@/utils/import-context/loaders');
          if (fileSource) {
            const text = await withAttachmentTextCache(
              buildAttachmentTextCacheKey('zip', file.id, file.size, file.name),
              async () => {
                const fileObj =
                  fileSource instanceof File
                    ? fileSource
                    : new File([fileSource], file.name, { type: file.type || 'application/zip' });
                const contextFile = await generateZipContext(fileObj);
                return fileToString(contextFile);
              },
            );
            enrichedFile.textContent = text;
            part = { text: `[Archive Context: ${file.name}]\n${text}` };
          }
        } catch (zipContextError) {
          logService.error(`Failed to generate zip context for chat: ${file.name}`, { error: zipContextError });
          part = { text: `[Attachment: ${file.name}]` };
        }
      } else {
        part = { text: `[Attachment: ${file.name} (Binary content not supported for direct reading)]` };
      }
    }
  }

  // Video metadata works for both inline and fileUri video/youtube parts.
  if (part && (isVideo || isYoutube) && file.videoMetadata) {
    part.videoMetadata = {
      ...part.videoMetadata,
      ...(file.videoMetadata.startOffset ? { startOffset: file.videoMetadata.startOffset } : {}),
      ...(file.videoMetadata.endOffset ? { endOffset: file.videoMetadata.endOffset } : {}),
      ...(file.videoMetadata.fps ? { fps: file.videoMetadata.fps } : {}),
    };
  }

  if (part && (part.fileData || part.inlineData) && supportsPartMediaResolution) {
    if (file.documentSlice && documentKind === 'pages') {
      const { startPage, endPage } = file.documentSlice;
      part.documentMetadata = { startPage, endPage };
    }
    if (file.documentSlice && documentKind === 'spreadsheet') {
      const { sheetIndex, visibleCells } = file.documentSlice;
      part.spreadsheetMetadata = { sheetIndex, visibleCells };
    }
    if (isAudio && file.videoMetadata) {
      const { startOffset, endOffset } = file.videoMetadata;
      if (startOffset || endOffset) part.audioMetadata = { startOffset, endOffset };
    }
  }

  // File-level media resolution overrides the global setting.
  const effectiveResolution = file.mediaResolution || context.mediaResolution;

  if (
    part &&
    supportsPartMediaResolution &&
    effectiveResolution &&
    effectiveResolution !== MediaResolution.MEDIA_RESOLUTION_UNSPECIFIED
  ) {
    const isResolutionEligibleMedia = isImage || isVideo || isYoutube || isPdf || !!documentKind;
    const shouldAttachMediaResolution = isResolutionEligibleMedia && Boolean(part.fileData || part.inlineData);
    if (shouldAttachMediaResolution) {
      part.mediaResolution = {
        level: toPartMediaResolutionLevel(normalizePartMediaResolution(effectiveResolution, isImage)),
      };
    }
  }

  return { file: enrichedFile, part };
};

export const buildContentParts = async (
  text: string,
  files?: UploadedFile[],
  modelId?: string,
  mediaResolution?: MediaResolution,
  preferCodeExecutionFileInputs: boolean = false,
): Promise<{
  contentParts: ContentPart[];
  enrichedFiles: UploadedFile[];
}> => {
  const context: FilePartBuildContext = { modelId, mediaResolution, preferCodeExecutionFileInputs };

  const processedResults = await Promise.all((files || []).map((file) => buildFilePart(file, context)));

  const enrichedFiles = processedResults.map((result) => result.file);
  const dataParts = processedResults.flatMap((result): ContentPart[] => {
    if (!result.part) return [];

    const isTextLike = isTextFile(result.file);
    if (isTextLike && result.part.text) {
      return [
        { text: 'Attached text file:' },
        { text: result.file.name },
        { text: 'Text file content:' },
        result.part,
        { text: 'End of attached text file.' },
      ];
    }

    return [result.part];
  });

  const userTypedText = text.trim();
  const contentPartsResult: ContentPart[] = [];

  // Place media parts first as recommended by Gemini documentation for better multimodal performance.
  contentPartsResult.push(...dataParts);

  if (userTypedText) {
    contentPartsResult.push({ text: userTypedText });
  }

  return { contentParts: contentPartsResult, enrichedFiles };
};

export const createChatHistoryForApi = async (
  messages: ChatMessage[],
  stripThinking: boolean = false,
  modelId?: string,
  preferCodeExecutionFileInputs: boolean = false,
  alwaysKeepThinkingInContext: boolean = false,
): Promise<ChatHistoryItem[]> => {
  const historyItems: ChatHistoryItem[] = [];
  const imageHistoryTarget = isGeminiImageHistoryTarget(modelId);
  const preserveVideoReferences = Boolean(modelId && supportsGeminiImageVideoReferences(modelId));
  const keepHistoryMedia = (part: ContentPart) =>
    !imageHistoryTarget || normalizeMimeType(part.inlineData?.mimeType ?? part.fileData?.mimeType) !== 'image/svg+xml';

  for (const message of messages) {
    if (message.excludeFromContext) continue;
    if (message.role !== 'user' && message.role !== 'model') continue;

    const apiParts = message.apiParts;
    const hasApiParts = !!apiParts && apiParts.length > 0;
    const parts: ContentPart[] = hasApiParts
      ? await (async () => {
          const generatedFiles = [...(message.files || [])];
          const hasCodeExecutionArtifacts = apiParts.some((part) =>
            Boolean(part.executableCode || part.codeExecutionResult),
          );

          const takeGeneratedFile = (mimeType?: string) => {
            if (generatedFiles.length === 0) return undefined;
            if (!mimeType) return generatedFiles.shift();

            const matchingIndex = generatedFiles.findIndex((file) => file.type === mimeType);
            if (matchingIndex === -1) return generatedFiles.shift();
            const [file] = generatedFiles.splice(matchingIndex, 1);
            return file;
          };

          return Promise.all(
            apiParts
              .filter(keepHistoryMedia)
              .filter((apiPart) => !(stripThinking && apiPart.thought))
              .map(async (apiPart) => {
                const partCopy = structuredClone(apiPart);

                if (message.role === 'user' && typeof partCopy.text === 'string') {
                  partCopy.text = stripLegacyLayoutDirective(partCopy.text);
                }

                if (stripThinking && message.role === 'model' && typeof partCopy.text === 'string') {
                  const strippedText = stripReasoningMarkup(partCopy.text);
                  if (strippedText) {
                    partCopy.text = strippedText;
                  } else {
                    delete partCopy.text;
                    delete partCopy.thoughtSignature;
                  }
                }

                if (partCopy.inlineData) {
                  const mimeType = partCopy.inlineData.mimeType || 'unknown';
                  if (
                    message.role === 'user' &&
                    partCopy.inlineData.data &&
                    ((preserveVideoReferences && isVideoMimeType(mimeType)) ||
                      (modelId &&
                        isGemini3Model(modelId) &&
                        (partCopy.documentMetadata ||
                          partCopy.spreadsheetMetadata ||
                          partCopy.audioMetadata ||
                          getGeminiDocumentKind({ name: '', type: mimeType }))))
                  ) {
                    return partCopy;
                  }
                  const isGeminiImageHistoryPart = isImageMimeType(mimeType) && imageHistoryTarget;
                  const canRehydrateGeneratedMedia =
                    isImageMimeType(mimeType) && (hasCodeExecutionArtifacts || isGeminiImageHistoryPart);
                  if (partCopy.inlineData.data && canRehydrateGeneratedMedia) {
                    return partCopy;
                  }

                  const generatedFile = canRehydrateGeneratedMedia ? takeGeneratedFile(mimeType) : undefined;

                  if (generatedFile?.rawFile instanceof Blob) {
                    try {
                      return {
                        ...partCopy,
                        inlineData: {
                          ...partCopy.inlineData,
                          data: await blobToBase64(generatedFile.rawFile),
                        },
                      };
                    } catch (rehydrationError) {
                      logService.error(`Failed to rehydrate generated media for history: ${generatedFile.name}`, {
                        error: rehydrationError,
                      });
                    }
                  }

                  if (isGeminiImageHistoryPart) {
                    throw new Error(GEMINI_IMAGE_HISTORY_REHYDRATION_ERROR);
                  }

                  return {
                    text: `[System Note: The model previously generated a media file of type '${mimeType}'. Content omitted from history to preserve memory and context window.]`,
                  };
                }
                return partCopy;
              }),
          ).then((candidateParts) => candidateParts.filter((part) => Object.keys(part).length > 0));
        })()
      : await (async () => {
          let contentToUse = message.role === 'user' ? stripLegacyLayoutDirective(message.content) : message.content;
          if (stripThinking) {
            contentToUse = stripReasoningMarkup(contentToUse);
          }
          const { contentParts } = await buildContentParts(
            contentToUse,
            message.files,
            modelId,
            undefined,
            preferCodeExecutionFileInputs,
          );
          return contentParts.filter(keepHistoryMedia);
        })();

    // Fallback for older sessions that only stored a flat list of signatures.
    if (
      !hasApiParts &&
      message.role === 'model' &&
      message.thoughtSignatures &&
      message.thoughtSignatures.length > 0 &&
      parts.length > 0
    ) {
      parts[parts.length - 1].thoughtSignature = message.thoughtSignatures[message.thoughtSignatures.length - 1];
    }

    // "Always keep thinking in context": inject the full reasoning text as a
    // leading text part on model messages so it is replayed in future context.
    // Runs after the signature fallback so any thoughtSignature stays last.
    // Plain text part — downstream converters map it to each protocol's text
    // content, and since shouldStripThinkingFromContext is forced false when
    // this switch is on, the pipeline will not strip it back out.
    if (alwaysKeepThinkingInContext && message.role === 'model' && message.thoughts && message.thoughts.trim()) {
      parts.unshift({ text: `<thinking>\n${message.thoughts.trim()}\n</thinking>` });
    }

    const role = message.role as 'user' | 'model';

    // Merge consecutive messages of the same role to prevent API 400 errors.
    const lastHistoryItem = historyItems[historyItems.length - 1];
    if (lastHistoryItem && lastHistoryItem.role === role) {
      lastHistoryItem.parts = lastHistoryItem.parts.concat(parts);
    } else {
      historyItems.push({ role, parts });
    }
  }

  return sanitizeChatHistoryForApi(historyItems);
};

/**
 * Sanitizes chat history items to enforce LLM protocol invariants before sending to the API:
 * 1. Prunes empty messages and drops leading 'model' messages when user messages exist.
 * 2. Enforces pairing between functionCall (model) and functionResponse (user):
 *    - Unanswered functionCalls (e.g. from aborted runs or round caps) are stripped.
 *    - Orphaned functionResponses (without preceding matching call) are stripped.
 * 3. Prunes incomplete trailing tool turns (unclosed calls/responses at the end of history).
 * 4. Merges consecutive messages of the same role to guarantee strict user/model alternation.
 */
export const sanitizeChatHistoryForApi = (items: ChatHistoryItem[]): ChatHistoryItem[] => {
  if (!items || items.length === 0) return [];

  // Pass 1: Prune empty parts and drop leading 'model' messages if any user messages exist
  const candidateItems = items
    .map((item) => ({
      ...item,
      parts: item.parts.filter((part) => Object.keys(part).length > 0),
    }))
    .filter((item) => item.parts.length > 0);

  const hasAnyUserMessage = candidateItems.some((item) => item.role === 'user');
  if (hasAnyUserMessage) {
    while (candidateItems.length > 0 && candidateItems[0].role === 'model') {
      candidateItems.shift();
    }
  }

  if (candidateItems.length === 0) return [];

  // Pass 2: Enforce pairing between functionCall (model) and functionResponse (user)
  // when adjacent turns follow each other.
  const sanitized: ChatHistoryItem[] = [];

  for (let candidateIndex = 0; candidateIndex < candidateItems.length; candidateIndex++) {
    const current = candidateItems[candidateIndex];
    const next = candidateItems[candidateIndex + 1];
    const previous = sanitized[sanitized.length - 1];

    if (current.role === 'model') {
      const callParts = current.parts.filter((part) => Boolean(part.functionCall));

      // If followed by a user turn, the user turn MUST supply matching functionResponses
      if (callParts.length > 0 && next && next.role === 'user') {
        const nextUserResponses = next.parts.filter((part) => Boolean(part.functionResponse));
        const availableResponseNames = new Set(
          nextUserResponses.map((part) => part.functionResponse?.name).filter(Boolean),
        );
        const validCallParts = callParts.filter((part) => availableResponseNames.has(part.functionCall?.name));

        if (validCallParts.length === 0) {
          // User turn had no matching responses (e.g. user typed a regular prompt instead)
          const validParts = current.parts.filter((part) => !part.functionCall);
          if (validParts.length > 0) {
            sanitized.push({ ...current, parts: validParts });
          }
          continue;
        }

        const validCallNames = new Set(validCallParts.map((part) => part.functionCall?.name).filter(Boolean));
        const finalParts = current.parts.filter(
          (part) => !part.functionCall || validCallNames.has(part.functionCall.name),
        );
        if (finalParts.length > 0) {
          sanitized.push({ ...current, parts: finalParts });
        }
        continue;
      }

      sanitized.push(current);
    } else {
      // Role is 'user'
      const responseParts = current.parts.filter((part) => Boolean(part.functionResponse));

      // If preceded by a model turn, the model turn MUST have supplied matching functionCalls
      if (responseParts.length > 0 && previous && previous.role === 'model') {
        const previousModelCalls = previous.parts.filter((part) => Boolean(part.functionCall));
        const availableCallNames = new Set(previousModelCalls.map((part) => part.functionCall?.name).filter(Boolean));
        const validResponseParts = responseParts.filter((part) => availableCallNames.has(part.functionResponse?.name));

        if (validResponseParts.length === 0) {
          const validParts = current.parts.filter((part) => !part.functionResponse);
          if (validParts.length > 0) {
            sanitized.push({ ...current, parts: validParts });
          }
          continue;
        }

        const validResponseNames = new Set(
          validResponseParts.map((part) => part.functionResponse?.name).filter(Boolean),
        );
        const finalParts = current.parts.filter(
          (part) => !part.functionResponse || validResponseNames.has(part.functionResponse.name),
        );
        if (finalParts.length > 0) {
          sanitized.push({ ...current, parts: finalParts });
        }
        continue;
      }

      sanitized.push(current);
    }
  }

  // Pass 3: Drop leading model messages if prior pruning created one at index 0
  if (hasAnyUserMessage) {
    while (sanitized.length > 0 && sanitized[0].role === 'model') {
      sanitized.shift();
    }
  }

  // Pass 4: Merge consecutive same-role items to ensure strict alternation
  const merged: ChatHistoryItem[] = [];
  for (const item of sanitized) {
    const last = merged[merged.length - 1];
    if (last && last.role === item.role) {
      last.parts = last.parts.concat(item.parts);
    } else {
      merged.push({ role: item.role, parts: [...item.parts] });
    }
  }

  return merged;
};

/**
 * Safely appends a new turn to chat history, merging if the last history item
 * matches the incoming role and sanitizing against LLM protocol violations.
 */
export const appendTurnToHistory = (
  history: ChatHistoryItem[],
  role: 'user' | 'model',
  parts: ContentPart[],
): ChatHistoryItem[] => {
  const combined = [...(history || []), { role, parts }];
  return sanitizeChatHistoryForApi(combined);
};
