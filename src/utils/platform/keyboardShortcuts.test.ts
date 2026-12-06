import { describe, expect, it } from 'vitest';
import { getDefaultAppSettings } from '@/constants/settingsDefaults';
import { formatShortcut, getShortcutDisplay, isShortcutPressed } from './keyboardShortcuts';

describe('formatShortcut', () => {
  it('formats recorded space key names for display', () => {
    expect(formatShortcut('space')).toEqual(['Space']);
  });
});

it('skips disabled bindings and legacy blank bindings when matching shortcuts and showing hints', () => {
  const actionId = 'input.sendMessage';
  const event = new KeyboardEvent('keydown', { key: 'F2' });
  const settings = { ...getDefaultAppSettings(), customShortcuts: { [actionId]: 'f2' } };
  const disabled = { ...settings, disabledShortcutIds: [actionId] };

  expect(isShortcutPressed(event, actionId, settings)).toBe(true);
  expect(isShortcutPressed(event, actionId, disabled)).toBe(false);
  expect(getShortcutDisplay(actionId, disabled)).toBe('');
  expect(getShortcutDisplay(actionId, { ...settings, customShortcuts: { [actionId]: '' } })).toBe('');
});
