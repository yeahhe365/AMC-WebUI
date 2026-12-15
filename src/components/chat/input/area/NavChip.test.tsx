import { act } from 'react';
import { setupProviderTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import * as focusModule from '@/utils/chat-input/focus';

import { NavChip } from './NavChip';

describe('NavChip', () => {
  const renderer = setupProviderTestRenderer({ providers: { language: 'en' } });

  const renderChip = (props: {
    labelKey: string;
    missingHintKey: string;
    hasMedia: boolean;
    testId: string;
    isEnabled: boolean;
    onToggle?: () => void;
  }) => {
    act(() => {
      renderer.root.render(
        <NavChip
          iconName="BookOpenText"
          labelKey={props.labelKey}
          missingHintKey={props.missingHintKey}
          hasMedia={props.hasMedia}
          isEnabled={props.isEnabled}
          onToggle={props.onToggle ?? vi.fn()}
          testId={props.testId}
        />,
      );
    });
    return renderer.container.querySelector<HTMLButtonElement>(`[data-testid="${props.testId}"]`);
  };

  it('renders the PDF chip pressed with its label', () => {
    const chip = renderChip({
      labelKey: 'pdfNavLabel',
      missingHintKey: 'pdfNavNoPdfHint',
      hasMedia: true,
      testId: 'pdf-nav-chip',
      isEnabled: true,
    });
    expect(chip).not.toBeNull();
    expect(chip?.getAttribute('aria-pressed')).toBe('true');
    expect(chip?.textContent).toContain('PDF Navigation');
    expect(chip?.querySelector('[data-testid="chip-dismiss-icon"]')).toBeNull();
  });

  it('renders the video chip with its own label and test id', () => {
    const chip = renderChip({
      labelKey: 'videoNavChipLabel',
      missingHintKey: 'videoNavNoVideoHint',
      hasMedia: true,
      testId: 'video-nav-chip',
      isEnabled: false,
    });
    expect(chip).not.toBeNull();
    expect(chip?.getAttribute('aria-pressed')).toBe('false');
    expect(chip?.textContent).toContain('Video Navigation');
    expect(chip?.querySelector('[data-testid="chip-dismiss-icon"]')).toBeNull();
  });

  it('notifies the toggle handler on click and refocuses chat input', () => {
    const focusSpy = vi.spyOn(focusModule, 'focusChatInput');
    const onToggle = vi.fn();
    const chip = renderChip({
      labelKey: 'pdfNavLabel',
      missingHintKey: 'pdfNavNoPdfHint',
      hasMedia: true,
      testId: 'pdf-nav-chip',
      isEnabled: false,
      onToggle,
    });
    const mdEvent = new MouseEvent('mousedown', { cancelable: true, bubbles: true });
    chip?.dispatchEvent(mdEvent);
    expect(mdEvent.defaultPrevented).toBe(true);

    act(() => {
      chip?.click();
    });
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(focusSpy).toHaveBeenCalledWith(0, { caret: 'end', retries: 4 });
  });

  it('keeps an active navigation mode dismissible after its final file is removed', () => {
    const props = {
      labelKey: 'pdfNavLabel',
      missingHintKey: 'pdfNavNoPdfHint',
      testId: 'pdf-nav-chip',
      hasMedia: false,
    };
    expect(renderChip({ ...props, isEnabled: false })).toBeNull();
    const chip = renderChip({ ...props, isEnabled: true });
    expect(chip?.getAttribute('title')).toContain('No PDF in this chat yet');
    expect(chip?.getAttribute('aria-pressed')).toBe('true');
  });
});
