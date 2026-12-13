import { describe, expect, it } from 'vitest';
import { getModelCapabilities } from '@/utils/model/modelCapabilities';
import { getChatToolsForSurface } from './toolRegistry';

describe('chat tool registry', () => {
  const slashCommandTools = () =>
    getChatToolsForSurface({
      surface: 'slash-command',
      capabilities: getModelCapabilities('gemini-2.5-flash'),
      hasLocalPythonHandler: true,
    });

  it('keeps toggleable tool ids, labels, slash commands, and settings keys in one registry', () => {
    expect(slashCommandTools()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'googleSearch',
          labelKey: 'webSearchLabel',
          shortLabelKey: 'webSearchShort',
          settingKey: 'isGoogleSearchEnabled',
          slashCommand: expect.objectContaining({ name: 'online', descriptionKey: 'helpCmdSearch' }),
        }),
        expect.objectContaining({
          id: 'codeExecution',
          settingKey: 'isCodeExecutionEnabled',
          slashCommand: expect.objectContaining({ name: 'code', descriptionKey: 'helpCmdCode' }),
        }),
      ]),
    );
  });

  it('drives slash-command tool definitions from the same registry as the toolbar menu', () => {
    expect(slashCommandTools().map((tool) => tool.slashCommand?.name)).toEqual([
      'deep',
      'online',
      'maps',
      'code',
      'url',
    ]);
  });

  it('filters visible menu tools from permissions instead of model-name checks in components', () => {
    const liveCapabilities = getModelCapabilities('gemini-3.8-live');
    const geminiImageCapabilities = getModelCapabilities('gemini-3.1-flash-image');
    const gemmaCapabilities = getModelCapabilities('gemma-3-27b-it');

    expect(
      getChatToolsForSurface({
        surface: 'tools-menu',
        capabilities: liveCapabilities,
        hasLocalPythonHandler: true,
      }).map((tool) => tool.id),
    ).toEqual([]);

    expect(
      getChatToolsForSurface({
        surface: 'tools-menu',
        capabilities: geminiImageCapabilities,
        hasLocalPythonHandler: true,
      }).map((tool) => tool.id),
    ).toEqual(['googleSearch', 'tokenCount']);

    // Gemma supports no API tools at all (no grounding, no function calling),
    // so only the provider-agnostic helpers remain.
    expect(
      getChatToolsForSurface({
        surface: 'tools-menu',
        capabilities: gemmaCapabilities,
        hasLocalPythonHandler: true,
      }).map((tool) => tool.id),
    ).toEqual(['alwaysKeepThinking', 'tokenCount']);
  });

  it('hides Gemini-native tools on third-party provider routes', () => {
    const geminiCapabilities = getModelCapabilities('gemini-2.5-flash');

    const idsFor = (providerId?: string) =>
      getChatToolsForSurface({
        surface: 'tools-menu',
        capabilities: geminiCapabilities,
        providerId,
        hasLocalPythonHandler: true,
      }).map((tool) => tool.id);

    // Gemini-native route: everything is offered.
    expect(idsFor(undefined)).toEqual([
      'deepSearch',
      'googleSearch',
      'googleMaps',
      'codeExecution',
      'urlContext',
      'alwaysKeepThinking',
      'tokenCount',
    ]);
    expect(idsFor('gemini-native')).toEqual(idsFor(undefined));

    // Third-party route: the Gemini built-in tools and the Gemini token-count
    // modal are dead there; only the provider-agnostic keep-thinking toggle
    // remains.
    expect(idsFor('openai')).toEqual(['alwaysKeepThinking']);
  });

  it('hides the keep-thinking tool on Live, TTS, and image-generation models', () => {
    const liveCapabilities = getModelCapabilities('gemini-3.8-live');
    const geminiImageCapabilities = getModelCapabilities('gemini-3.1-flash-image');
    const gemmaCapabilities = getModelCapabilities('gemma-3-27b-it');

    const idsFor = (capabilities: ReturnType<typeof getModelCapabilities>) =>
      getChatToolsForSurface({ surface: 'tools-menu', capabilities, hasLocalPythonHandler: true }).map(
        (tool) => tool.id,
      );

    expect(idsFor(liveCapabilities)).not.toContain('alwaysKeepThinking');
    expect(idsFor(geminiImageCapabilities)).not.toContain('alwaysKeepThinking');
    expect(idsFor(gemmaCapabilities)).toContain('alwaysKeepThinking');
  });
});
