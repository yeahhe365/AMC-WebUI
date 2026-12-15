import { CHAT_INPUT_TEXTAREA_SELECTOR, HISTORY_SIDEBAR_ROOT_SELECTOR } from '@/constants/layout';
import { isEditableElement } from '@/hooks/text-selection/selectionDomUtils';

export { isEditableElement };

export type FocusChatInputOptions = {
  /** Place the caret at the end of the current input value after focusing. */
  caret?: 'end';
  /**
   * Number of retry attempts to reinforce focus against browser focus stealing
   * (e.g. mouseup completion, Radix tooltips, layout shifts, or panel slide animations).
   */
  retries?: number;
};

export const placeCaretAtEnd = (textarea: HTMLTextAreaElement) => {
  const textLength = textarea.value.length;
  textarea.setSelectionRange(textLength, textLength);
  textarea.scrollTop = textarea.scrollHeight;
};

export const focusChatInput = (delayMs = 50, options?: FocusChatInputOptions) => {
  const originalFocus = typeof document !== 'undefined' ? document.activeElement : null;
  const doFocus = () => {
    if (typeof document === 'undefined') {
      return;
    }

    // 延迟聚焦和重试期间，用户可能已经开始搜索模型或在侧栏重命名会话。
    const active = document.activeElement;
    const textarea = document.querySelector<HTMLTextAreaElement>(CHAT_INPUT_TEXTAREA_SELECTOR);
    if (!textarea) {
      return;
    }
    if (
      active !== textarea &&
      isEditableElement(active) &&
      (active !== originalFocus || active?.closest(HISTORY_SIDEBAR_ROOT_SELECTOR))
    ) {
      return;
    }

    try {
      textarea.focus({ preventScroll: true });
    } catch {
      textarea.focus();
    }

    if (options?.caret === 'end') {
      placeCaretAtEnd(textarea);
    }
  };

  setTimeout(() => {
    doFocus();

    const retries = options?.retries ?? 0;
    if (retries > 0) {
      for (let attempt = 1; attempt <= retries; attempt++) {
        setTimeout(doFocus, attempt * 60);
      }
    }
  }, delayMs);
};
