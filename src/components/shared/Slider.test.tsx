import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { Slider, SliderWithValue } from './Slider';

describe('Slider', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('renders with accessibility attributes and initial value', () => {
    act(() => {
      renderer.root.render(
        <Slider id="test-slider" value={0.7} min={0} max={2} step={0.05} onChange={vi.fn()} ariaLabel="Temperature" />,
      );
    });

    const hiddenInput = renderer.container.querySelector<HTMLInputElement>('#test-slider');
    expect(hiddenInput).not.toBeNull();
    expect(hiddenInput?.value).toBe('0.7');
    expect(hiddenInput?.min).toBe('0');
    expect(hiddenInput?.max).toBe('2');

    const thumb = renderer.container.querySelector('[role="slider"]');
    expect(thumb).not.toBeNull();
    expect(thumb?.getAttribute('aria-valuenow')).toBe('0.7');
    expect(thumb?.getAttribute('aria-valuemin')).toBe('0');
    expect(thumb?.getAttribute('aria-valuemax')).toBe('2');
    expect(thumb?.getAttribute('aria-label')).toBe('Temperature');
  });

  it('calls onChange when native input is triggered', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(<Slider id="test-slider" value={0.7} min={0} max={2} step={0.05} onChange={onChange} />);
    });

    const hiddenInput = renderer.container.querySelector<HTMLInputElement>('#test-slider');
    act(() => {
      fireEvent.change(hiddenInput!, { target: { value: '1.2' } });
    });

    expect(onChange).toHaveBeenCalledWith(1.2);
  });

  it('supports keyboard navigation via arrow keys', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(<Slider value={1} min={0} max={10} step={1} onChange={onChange} />);
    });

    const thumb = renderer.container.querySelector('[role="slider"]');
    expect(thumb).not.toBeNull();

    act(() => {
      thumb?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(2);

    act(() => {
      thumb?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('respects disabled state', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(
        <Slider id="disabled-slider" value={5} min={0} max={10} disabled={true} onChange={onChange} />,
      );
    });

    const hiddenInput = renderer.container.querySelector<HTMLInputElement>('#disabled-slider');
    expect(hiddenInput?.disabled).toBe(true);

    const thumb = renderer.container.querySelector('[role="slider"]');
    expect(thumb?.getAttribute('aria-disabled')).toBe('true');
  });
});

describe('SliderWithValue', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });

  it('renders slider, numeric field with formatted value, and tick labels', () => {
    act(() => {
      renderer.root.render(
        <SliderWithValue
          id="temp-with-value"
          value={0.7}
          min={0}
          max={2}
          step={0.05}
          onChange={vi.fn()}
          ariaLabel="Temperature"
          formatValue={(v) => v.toFixed(2)}
          formatTick={(v) => v.toFixed(1)}
          showTicks
        />,
      );
    });

    expect(renderer.container.querySelector('[role="slider"]')).not.toBeNull();
    const numberInput = renderer.container.querySelector<HTMLInputElement>('#temp-with-value');
    expect(numberInput).not.toBeNull();
    expect(numberInput?.type).toBe('number');
    expect(numberInput?.value).toBe('0.70');
    expect(renderer.container.textContent).toContain('0.0');
    expect(renderer.container.textContent).toContain('2.0');
  });

  it('calls onChange from the numeric field and clamps on blur', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(
        <SliderWithValue id="temp-edit" value={1} min={0} max={2} step={0.05} onChange={onChange} />,
      );
    });

    const numberInput = renderer.container.querySelector<HTMLInputElement>('#temp-edit');
    act(() => {
      fireEvent.change(numberInput!, { target: { value: '3' } });
    });
    expect(onChange).toHaveBeenCalledWith(3);

    act(() => {
      fireEvent.blur(numberInput!, { target: { value: '3' } });
    });
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('reports NaN when the numeric field is cleared', () => {
    const onChange = vi.fn();

    act(() => {
      renderer.root.render(
        <SliderWithValue id="temp-empty" value={1} min={0} max={2} onChange={onChange} placeholder="Default" />,
      );
    });

    const numberInput = renderer.container.querySelector<HTMLInputElement>('#temp-empty');
    expect(numberInput?.placeholder).toBe('Default');

    act(() => {
      fireEvent.change(numberInput!, { target: { value: '' } });
    });
    expect(onChange).toHaveBeenCalledWith(Number.NaN);
  });

  it('renders unit label and editable numeric value', () => {
    act(() => {
      renderer.root.render(
        <SliderWithValue id="safety-step" value={3} min={0} max={4} step={1} onChange={vi.fn()} unit="tokens" />,
      );
    });

    expect(renderer.container.querySelector<HTMLInputElement>('#safety-step')?.type).toBe('number');
    expect(renderer.container.querySelector<HTMLInputElement>('#safety-step')?.value).toBe('3');
    expect(renderer.container.textContent).toContain('tokens');
  });

  it('renders discrete step label as text on the right with tick labels', () => {
    act(() => {
      renderer.root.render(
        <SliderWithValue
          id="safety-text"
          value={3}
          min={0}
          max={4}
          step={1}
          onChange={vi.fn()}
          valueDisplay="text"
          formatValue={(v) => `level-${v}`}
          formatTick={(v) => `tick-${v}`}
          showTicks
        />,
      );
    });

    expect(renderer.container.querySelector('#safety-text')?.tagName).toBe('SPAN');
    expect(renderer.container.querySelector<HTMLInputElement>('#safety-text')?.type).toBeUndefined();
    expect(renderer.container.textContent).toContain('level-3');
    expect(renderer.container.textContent).toContain('tick-0');
    expect(renderer.container.textContent).toContain('tick-4');
    expect(renderer.container.querySelector<HTMLInputElement>('#safety-text-slider')).not.toBeNull();
  });
});
