import { describe, expect, it } from 'vitest';
import { isOpenUiCustomPrompt } from './openUiProtocol';

describe('isOpenUiCustomPrompt', () => {
  it('matches the same case-insensitive language name as the Markdown renderer', () => {
    expect(isOpenUiCustomPrompt('请用openui-lang格式回复。')).toBe(true);
    expect(isOpenUiCustomPrompt('~~~OpenUI-Lang\nroot = Answer([item])\n~~~')).toBe(true);
  });

  it('rejects unrelated language names containing the protocol name', () => {
    expect(isOpenUiCustomPrompt('Use openui-language.')).toBe(false);
    expect(isOpenUiCustomPrompt('Use old-openui-lang.')).toBe(false);
  });
});
