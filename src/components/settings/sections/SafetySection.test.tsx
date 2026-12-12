import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { SafetySection } from './SafetySection';
import { HarmBlockThreshold, HarmCategory } from '@/types';

describe('SafetySection', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('shows current threshold label on the right of each slider with endpoint ticks', () => {
    act(() => {
      renderer.root.render(
        <SafetySection
          safetySettings={[{ category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.OFF }]}
          setSafetySettings={vi.fn()}
        />,
      );
    });

    // Endpoint tick labels from the lowest and highest steps
    expect(renderer.container.textContent).toContain('Off');
    expect(renderer.container.textContent).toContain('Block Most');

    // Right-hand current-level text for the first category (Off)
    const harassmentRow = Array.from(renderer.container.querySelectorAll('div')).find((el) =>
      el.textContent?.includes('Harassment'),
    );
    expect(harassmentRow).not.toBeNull();
    expect(harassmentRow?.textContent).toContain('Off');

    // All five categories render a slider
    expect(renderer.container.querySelectorAll('[role="slider"]')).toHaveLength(5);
  });
});
