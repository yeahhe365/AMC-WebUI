import { safeJsonParse } from './safeJsonParse';

export { getErrorMessage } from '../../shared/errorMessage';

export const redactApiErrorMessage = (message: string, keys: string[], accessPassword?: string | null): string => {
  const secrets = [...keys, accessPassword?.trim()].filter((secret): secret is string => Boolean(secret));
  secrets.sort((a, b) => b.length - a.length);
  return secrets.reduce((text, secret) => text.replaceAll(secret, '•••'), message);
};

/**
 * Normalizes an unknown thrown value into a standard JavaScript Error instance.
 *
 * @param error - Caught value
 * @param fallbackMessage - Fallback message if error has no readable string representation
 */
export const toError = (error: unknown, fallbackMessage?: string): Error => {
  if (error instanceof Error) return error;
  const errorString = error === undefined || error === null ? '' : String(error);
  return new Error(errorString || fallbackMessage || 'Unknown error');
};

/**
 * Reads an error message from an HTTP response body. Tries `{ error: { message } }`
 * (Anthropic / OpenAI-compatible shape), then `{ error: string }` (MCP shape),
 * falling back to the raw body, then to a status-only summary. Used by every
 * provider API client + the MCP client — keep the fallback ladder intact.
 */
export const extractApiErrorMessage = (text: string): string => {
  const parsed = safeJsonParse<{ error?: { message?: string } | string } | null>(text, null);
  if (parsed && typeof parsed === 'object') {
    const error = parsed.error;
    if (typeof error === 'string') return error || text;
    if (error && typeof error.message === 'string') return error.message;
  }
  return text;
};

export const readResponseErrorMessage = async (response: Response, fallbackLabel: string): Promise<string> => {
  const text = await response.text();
  return text ? extractApiErrorMessage(text) : `${fallbackLabel} failed with status ${response.status}`;
};

export const readResponseError = async (response: Response, fallbackLabel: string) => {
  const message = await readResponseErrorMessage(response, fallbackLabel);
  return Object.assign(new Error(message), { status: response.status });
};
