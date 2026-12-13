/**
 * Safely extracts a displayable error message from an unknown thrown value or rejection.
 * Handles Error instances, strings, nullish values, and custom error shapes.
 *
 * @param error - The caught value (Error, string, or unknown)
 * @param fallbackMessage - Default message if extracted error is empty
 * @returns Human-readable error string
 */
export const getErrorMessage = (error: unknown, fallbackMessage?: string): string => {
  if (error instanceof Error) {
    return error.message || fallbackMessage || '';
  }
  if (error === undefined || error === null) {
    return fallbackMessage ?? '';
  }
  const errorString = String(error);
  return errorString || (fallbackMessage ?? '');
};
