import { translations } from '@/i18n/coreTranslations';
import type { ChatApiError, ChatMessage } from '@/types';
import { isFilesApiPermissionDeniedError } from './geminiFilesApi';

const matchesTranslation = (text: string, key: string) => Object.values(translations[key] ?? {}).includes(text);

const getErrorKind = (text: string, status?: number): ChatApiError['kind'] => {
  if (isFilesApiPermissionDeniedError(text)) return 'file';
  if (/server access password|too many failed password attempts/i.test(text)) return 'password';
  if (
    status === 401 ||
    /unauthenticated|unauthorized|authentication_error|invalid[_ ]api[_ ]key|api[_ ]key[_ ](?:is )?(?:invalid|not valid|expired|missing|not configured)|incorrect api key|密钥无效|无效的.*密钥/i.test(
      text,
    )
  )
    return 'key';
  if (
    status === 429 ||
    /resource_exhausted|rate[_ -]?limit|quota|too many requests|insufficient balance|限流|配额|余额不足|请求过于频繁/i.test(
      text,
    )
  )
    return 'rate-limit';
  if (status === 403 || /permission[_ ]denied|forbidden|access denied|权限不足/i.test(text)) return 'permission';
  if (
    status === 404 ||
    /model.{0,100}(?:not[_ ]found|does not exist|not supported|unavailable)|unsupported model|unknown model|third-party connection is (?:disabled|unavailable)|模型.{0,10}(?:不存在|不可用|不支持)/i.test(
      text,
    )
  )
    return 'model';
  if (
    status === 408 ||
    /failed to fetch|fetch failed|network.?error|load failed|timeout|timed? out|econnreset|cors|网络错误|连接超时/i.test(
      text,
    )
  )
    return 'network';
  if (
    (status && status >= 500) ||
    /overloaded|service unavailable|internal server error|bad gateway|服务暂不可用/i.test(text)
  )
    return 'server';
  if (matchesTranslation(text, 'messageSenderNoModelSelected')) return 'model';
  if (
    ['messageSenderApiKeyNotConfigured', 'apiRuntimeKeyNotConfigured', 'apiRuntimeNoValidKeysFound'].some((key) =>
      matchesTranslation(text, key),
    )
  )
    return 'key';
  return 'unknown';
};

export const classifyChatApiError = (error: unknown, text: string): ChatApiError => {
  if (error instanceof Error && error.name === 'SilentError') return { kind: 'key' };
  const structuredStatus = error && typeof error === 'object' && 'status' in error ? Number(error.status) : NaN;
  const status =
    Number.isInteger(structuredStatus) && structuredStatus >= 400 && structuredStatus < 600
      ? structuredStatus
      : Number(text.match(/(?:^|[:：]|\b(?:http|status|upstream|error)\b)\s*(40[1348]|429|5\d\d)\b/i)?.[1]) ||
        undefined;
  return { kind: getErrorKind(text, status), status };
};

export const getChatApiErrorDetails = (message: ChatMessage) => {
  const { content, apiError } = message;
  // Older sessions stored the provider notice in brackets after the generated response.
  const split = apiError?.partialLength ?? (content.endsWith(']') ? content.lastIndexOf('\n\n[') : 0);
  const offset = split > 0 && split < content.length ? split : 0;
  const detail = content
    .slice(offset)
    .trim()
    .replace(/^\[([\s\S]*)\]$/, '$1');
  return {
    partial: content.slice(0, offset).trimEnd(),
    detail,
    error: apiError ?? classifyChatApiError(undefined, detail),
  };
};
