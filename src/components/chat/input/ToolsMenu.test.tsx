import { act } from 'react';
import { setupProviderTestRenderer as setupTestRenderer } from '@/test/render/providerRenderer';
import { describe, expect, it, vi } from 'vitest';
import { setupStoreStateReset } from '@/test/stores/reset';
import { ToolsMenu } from './ToolsMenu';
import { createChatToolToggleStatesFromFlags } from '@/test/chat-tools/fixtures';

const toolUtilityActions = {
  onCountTokens: () => {},
};

describe('ToolsMenu', () => {
  const renderer = setupTestRenderer({ providers: { language: 'en' } });
  setupStoreStateReset();

  it('hides code execution tooling for Gemini image-generation models', () => {
    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-3.1-flash-image"
          toolStates={createChatToolToggleStatesFromFlags()}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const toolsButton = document.querySelector('button[aria-label="Tools"]') as HTMLButtonElement | null;
    expect(toolsButton).not.toBeNull();

    act(() => {
      toolsButton?.click();
    });

    expect(document.body.textContent).toContain('Web Search');
    expect(document.body.textContent).not.toContain('Code Execution');
    expect(document.body.textContent).toContain('Token Calculator');
    expect(document.body.textContent).not.toContain('Deep Search');
    expect(document.body.textContent).not.toContain('Pyodide');
    expect(document.body.textContent).not.toContain('URL Context');
    expect(document.body.textContent).not.toContain('Add YouTube Video');
  });

  it.each([
    ['gemini-3.1-flash-lite-image', undefined],
    ['gemini-nano-banana-3', 'svg'],
  ] as const)('hides the web search control and its badge for %s in %s mode', (currentModelId, nanoBanana3Mode) => {
    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId={currentModelId}
          nanoBanana3Mode={nanoBanana3Mode}
          toolStates={createChatToolToggleStatesFromFlags({ googleSearch: true })}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const toolsButton = document.querySelector<HTMLButtonElement>('button[aria-label="Tools"]');
    expect(toolsButton).not.toBeNull();
    act(() => toolsButton?.click());
    expect(document.body.textContent).toContain('Token Calculator');
    expect(document.body.textContent).not.toContain('Web Search');
  });

  it('hides all unsupported built-in tools for Gemma models', () => {
    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemma-3-27b-it"
          toolStates={createChatToolToggleStatesFromFlags({ googleSearch: true })}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const toolsButton = document.querySelector('button[aria-label="Tools"]') as HTMLButtonElement | null;
    expect(toolsButton).not.toBeNull();

    act(() => {
      toolsButton?.click();
    });

    // Gemma supports no API tools — no grounding, no function calling — so
    // only the provider-agnostic helpers remain.
    expect(document.body.textContent).not.toContain('Web Search');
    expect(document.body.textContent).not.toContain('Deep Search');
    expect(document.body.textContent).not.toContain('Maps');
    expect(document.body.textContent).not.toContain('Pyodide');
    expect(document.body.textContent).not.toContain('Code Execution');
    expect(document.body.textContent).not.toContain('URL Context');
    expect(document.body.textContent).toContain('Token Calculator');
  });

  it('hides Gemini built-in tools on third-party provider routes', () => {
    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-2.5-flash"
          providerId="openai"
          toolStates={createChatToolToggleStatesFromFlags({ googleSearch: true, codeExecution: true })}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const toolsButton = document.querySelector('button[aria-label="Tools"]') as HTMLButtonElement | null;
    expect(toolsButton).not.toBeNull();

    act(() => {
      toolsButton?.click();
    });

    // Third-party request builders never read the Gemini tool settings, so
    // offering them would only produce dead toggles.
    expect(document.body.textContent).not.toContain('Web Search');
    expect(document.body.textContent).not.toContain('Maps');
    expect(document.body.textContent).not.toContain('Code Execution');
    expect(document.body.textContent).not.toContain('Deep Search');
    expect(document.body.textContent).not.toContain('URL Context');
    expect(document.body.textContent).not.toContain('Pyodide');
    expect(document.body.textContent).not.toContain('Token Calculator');
  });

  it('renders enabled tool badges as native buttons', () => {
    const onToggleGoogleSearch = vi.fn();

    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-3.1-pro-preview"
          toolStates={{
            ...createChatToolToggleStatesFromFlags({ googleSearch: true }),
            googleSearch: {
              isEnabled: true,
              onToggle: onToggleGoogleSearch,
            },
          }}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const activeBadge = document.body.querySelector<HTMLButtonElement>('button[aria-label="Disable Web Search"]');
    expect(activeBadge).not.toBeNull();
    expect(document.body.querySelector('[role="button"][aria-label="Disable Web Search"]')).toBeNull();

    act(() => {
      activeBadge?.click();
    });

    expect(onToggleGoogleSearch).toHaveBeenCalledTimes(1);
  });

  it('renders Google Maps badge with location name and opens location modal on click', () => {
    const onToggleMaps = vi.fn();
    const onUpdateLocation = vi.fn();

    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-3.8-flash"
          toolStates={{
            ...createChatToolToggleStatesFromFlags({ googleMaps: true }),
            googleMaps: {
              isEnabled: true,
              onToggle: onToggleMaps,
            },
          }}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
          googleMapsLocation={{
            latitude: 39.9042,
            longitude: 116.4074,
            name: 'Beijing',
          }}
          onUpdateGoogleMapsLocation={onUpdateLocation}
        />,
      );
    });

    expect(document.body.textContent).toContain('Maps · Beijing');

    const configButton = document.body.querySelector<HTMLButtonElement>('button[aria-label="Configure Maps location"]');
    expect(configButton).not.toBeNull();

    act(() => {
      configButton?.click();
    });

    expect(document.body.textContent).toContain('Maps Location Context');
    expect(document.body.textContent).toContain('Popular Cities');

    const removeButton = document.body.querySelector<HTMLButtonElement>('button[aria-label="Disable Maps Grounding"]');
    expect(removeButton).not.toBeNull();
    act(() => {
      removeButton?.click();
    });
    expect(onToggleMaps).toHaveBeenCalledTimes(1);
  });

  it('renders URL Context badge and opens URL Context modal on click', () => {
    const onToggleUrl = vi.fn();
    const onInsertUrls = vi.fn();

    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-3.8-flash"
          toolStates={{
            ...createChatToolToggleStatesFromFlags({ urlContext: true }),
            urlContext: {
              isEnabled: true,
              onToggle: onToggleUrl,
            },
          }}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
          onInsertUrls={onInsertUrls}
        />,
      );
    });

    expect(document.body.textContent).toContain('URL');

    const configButton = document.body.querySelector<HTMLButtonElement>('button[aria-label="Configure URL Context"]');
    expect(configButton).not.toBeNull();

    act(() => {
      configButton?.click();
    });

    expect(document.body.textContent).toContain('URL Context');
    expect(document.body.textContent).toContain('Capabilities & Limits');

    const removeButton = document.body.querySelector<HTMLButtonElement>('button[aria-label="Disable URL Context"]');
    expect(removeButton).not.toBeNull();
    act(() => {
      removeButton?.click();
    });
    expect(onToggleUrl).toHaveBeenCalledTimes(1);
  });

  it('triggers onToggle when Deep Search is selected in the menu', () => {
    const onToggleDeepSearch = vi.fn();

    act(() => {
      renderer.root.render(
        <ToolsMenu
          currentModelId="gemini-3.8-flash"
          toolStates={{
            ...createChatToolToggleStatesFromFlags({ deepSearch: false }),
            deepSearch: {
              isEnabled: false,
              onToggle: onToggleDeepSearch,
            },
          }}
          toolUtilityActions={toolUtilityActions}
          disabled={false}
        />,
      );
    });

    const toolsButton = document.querySelector('button[aria-label="Tools"]') as HTMLButtonElement | null;
    expect(toolsButton).not.toBeNull();

    act(() => {
      toolsButton?.click();
    });

    const deepSearchButton = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')).find(
      (btn) => btn.textContent?.includes('Deep Search'),
    );

    expect(deepSearchButton).toHaveAttribute('aria-checked', 'false');

    act(() => {
      deepSearchButton?.click();
    });

    expect(onToggleDeepSearch).toHaveBeenCalledTimes(1);
  });
});
