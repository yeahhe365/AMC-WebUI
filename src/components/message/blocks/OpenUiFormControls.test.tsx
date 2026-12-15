import { act } from 'react';
import { fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { setupTestRenderer } from '@/test/render/renderer';
import { OpenUiFormControls } from './OpenUiFormControls';
import type { LiveArtifactInteractionSpec } from '@/utils/live-ui/liveUiInteraction';

describe('OpenUiFormControls', () => {
  const renderer = setupTestRenderer();

  it('applies the configured base font size', () => {
    const spec = {
      version: 1,
      title: 'Sized form',
      instruction: 'Continue.',
      schema: {
        type: 'object',
        properties: {
          topic: { type: 'string', title: 'Topic' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} baseFontSize={18} />);
    });

    expect(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')?.style.fontSize).toBe('18px');
  });

  it('resets form state when the interaction spec changes in place', () => {
    const handleFollowUp = vi.fn();
    const firstSpec = {
      version: 1,
      title: 'First form',
      instruction: 'Continue from first form.',
      schema: {
        type: 'object',
        properties: {
          topic: { type: 'string', title: 'Topic', default: 'Initial topic' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;
    const secondSpec = {
      version: 1,
      title: 'Second form',
      instruction: 'Continue from second form.',
      schema: {
        type: 'object',
        properties: {
          audience: { type: 'string', title: 'Audience', default: 'Review team' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={firstSpec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLInputElement>('input[name="topic"]')!, {
      target: { value: 'Changed topic' },
    });

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={secondSpec} onFollowUp={handleFollowUp} />);
    });

    expect(renderer.container.querySelector('input[name="topic"]')).toBeNull();
    expect(renderer.container.querySelector<HTMLInputElement>('input[name="audience"]')?.value).toBe('Review team');

    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).toHaveBeenCalledWith({
      instruction: 'Continue from second form.',
      title: 'Second form',
      source: 'openui-form',
      state: { audience: 'Review team' },
    });
  });

  it('requires an explicit selection and confirmation and submits decimal numbers', () => {
    const onFollowUp = vi.fn();
    const spec: LiveArtifactInteractionSpec = {
      version: 1,
      instruction: 'Use these settings.',
      schema: {
        type: 'object',
        required: ['location', 'confirmed'],
        properties: {
          location: { type: 'string', enum: ['Local', 'Cloud'] },
          confirmed: { type: 'boolean', description: 'Check the location.' },
          size: { type: 'number' },
          start: { type: 'string', format: 'date', default: '2026-02-30' },
          priority: { type: 'integer', format: 'range', minimum: 1, maximum: 4 },
        },
      },
    };
    act(() => renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={onFollowUp} />));
    const form = renderer.container.querySelector('form')!;
    const location = form.querySelector('select')!;
    const confirmed = form.querySelector<HTMLInputElement>('[name="confirmed"]')!;
    expect(location).toHaveValue('');
    expect(confirmed).toBeRequired();
    expect(confirmed).toHaveAccessibleDescription('Check the location.');
    fireEvent.submit(form);
    expect(location).toHaveFocus();
    fireEvent.change(location, { target: { value: 'Local' } });
    fireEvent.submit(form);
    expect(confirmed).toHaveFocus();
    expect(onFollowUp).not.toHaveBeenCalled();
    fireEvent.click(confirmed);
    fireEvent.change(form.querySelector('[name="size"]')!, { target: { value: '3.5' } });
    expect(form.checkValidity()).toBe(true);
    fireEvent.submit(form);
    expect(onFollowUp).toHaveBeenCalledWith(
      expect.objectContaining({
        state: { location: 'Local', confirmed: true, size: 3.5, start: '', priority: 3 },
      }),
    );
  });

  it('does not silently round a large integer when submitting a numeric field', () => {
    const onFollowUp = vi.fn();
    const spec: LiveArtifactInteractionSpec = {
      version: 1,
      instruction: 'Use this count.',
      schema: { type: 'object', properties: { count: { type: 'number' } } },
    };
    act(() => renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={onFollowUp} />));
    const field = renderer.container.querySelector('input')!;
    fireEvent.change(field, { target: { value: '9007199254740993' } });
    fireEvent.submit(renderer.container.querySelector('form')!);
    expect(onFollowUp).not.toHaveBeenCalled();
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('aria-invalid', 'true');
  });

  it('rejects non-integer submissions instead of truncating them', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with this count.',
      schema: {
        type: 'object',
        properties: {
          count: { type: 'integer', title: 'Count' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLInputElement>('input[name="count"]')!, {
      target: { value: '1.5' },
    });
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).not.toHaveBeenCalled();
    expect(renderer.container.textContent).toContain('Enter a whole number.');
  });

  it('rejects numeric submissions outside schema bounds', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with this score.',
      schema: {
        type: 'object',
        properties: {
          score: { type: 'number', title: 'Score', minimum: 0, maximum: 1 },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLInputElement>('input[name="score"]')!, {
      target: { value: '1.5' },
    });
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).not.toHaveBeenCalled();
    expect(renderer.container.textContent).toContain('Enter a value within the allowed range.');
  });

  it('rejects whitespace-only required string submissions', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with this topic.',
      schema: {
        type: 'object',
        required: ['topic'],
        properties: {
          topic: { type: 'string', title: 'Topic' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLInputElement>('input[name="topic"]')!, {
      target: { value: '   ' },
    });
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).not.toHaveBeenCalled();
    expect(renderer.container.textContent).toContain('This field is required.');
  });

  it('trims submitted string values before sending the follow-up payload', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with this topic.',
      schema: {
        type: 'object',
        required: ['topic'],
        properties: {
          topic: { type: 'string', title: 'Topic' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLInputElement>('input[name="topic"]')!, {
      target: { value: '  Research plan  ' },
    });
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).toHaveBeenCalledWith({
      instruction: 'Continue with this topic.',
      source: 'openui-form',
      state: { topic: 'Research plan' },
    });
  });

  it('submits date, range, and multi-select array values', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      title: 'Campaign setup',
      instruction: 'Continue with these campaign settings.',
      schema: {
        type: 'object',
        required: ['channels'],
        properties: {
          dueDate: { type: 'string', title: 'Due date', format: 'date', default: '2026-07-01' },
          priority: { type: 'integer', title: 'Priority', format: 'range', minimum: 1, maximum: 5, default: 3 },
          channels: {
            type: 'array',
            title: 'Channels',
            items: {
              type: 'string',
              enum: ['email', 'social', 'blog'],
              enumNames: ['Email', 'Social', 'Blog'],
            },
            default: ['email'],
          },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    const dueDateInput = renderer.container.querySelector<HTMLInputElement>('input[name="dueDate"]');
    const priorityInput = renderer.container.querySelector<HTMLInputElement>('input[name="priority"]');
    const socialInput = renderer.container.querySelector<HTMLInputElement>('input[name="channels"][value="social"]');
    const blogInput = renderer.container.querySelector<HTMLInputElement>('input[name="channels"][value="blog"]');

    expect(dueDateInput?.type).toBe('date');
    expect(priorityInput?.type).toBe('range');
    expect(renderer.container.querySelector<HTMLInputElement>('input[name="channels"][value="email"]')?.checked).toBe(
      true,
    );

    fireEvent.change(dueDateInput!, { target: { value: '2026-08-15' } });
    fireEvent.change(priorityInput!, { target: { value: '5' } });
    fireEvent.click(socialInput!);
    fireEvent.click(blogInput!);
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).toHaveBeenCalledWith({
      instruction: 'Continue with these campaign settings.',
      title: 'Campaign setup',
      source: 'openui-form',
      state: {
        dueDate: '2026-08-15',
        priority: 5,
        channels: ['email', 'social', 'blog'],
      },
    });
  });

  it('shows validation errors for boolean enum submissions', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with the accepted terms.',
      schema: {
        type: 'object',
        properties: {
          accepted: { type: 'boolean', title: 'Accept terms', enum: [true] },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.click(renderer.container.querySelector<HTMLInputElement>('input[name="accepted"]')!);
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).not.toHaveBeenCalled();
    expect(renderer.container.textContent).toContain('Choose an allowed option.');
  });

  it('rejects interaction state that exceeds the follow-up payload limit', () => {
    const handleFollowUp = vi.fn();
    const spec = {
      version: 1,
      instruction: 'Continue with these notes.',
      schema: {
        type: 'object',
        properties: {
          notes: { type: 'string', title: 'Notes', format: 'textarea' },
        },
      },
    } satisfies LiveArtifactInteractionSpec;

    act(() => {
      renderer.root.render(<OpenUiFormControls spec={spec} onFollowUp={handleFollowUp} />);
    });

    fireEvent.change(renderer.container.querySelector<HTMLTextAreaElement>('textarea[name="notes"]')!, {
      target: { value: 'x'.repeat(7000) },
    });
    fireEvent.submit(renderer.container.querySelector<HTMLFormElement>('[data-openui-form="true"]')!);

    expect(handleFollowUp).not.toHaveBeenCalled();
    expect(renderer.container.textContent).toContain('The submitted interaction state is too large.');
  });
});
