import { describe, expect, it } from 'vitest';
import { getModelDisplayName, resolveRegisteredModelOption } from './modelDisplayName';

describe('getModelDisplayName', () => {
  it('prefers the selected model option name', () => {
    expect(getModelDisplayName('custom-model', [{ id: 'custom-model', name: 'Custom Model' }])).toBe('Custom Model');
  });

  it('migrates the old Gemini Helium display name from saved model options', () => {
    expect(getModelDisplayName('gemini-helium', [{ id: 'gemini-helium', name: 'Gemini Helium' }])).toBe(
      'Gemini 4 Helium',
    );
  });

  it('resolves a registered model name when it is absent from the current list', () => {
    expect(getModelDisplayName('gemini-4-hydrogen')).toBe('Gemini 4 Hydrogen');
    expect(getModelDisplayName('models/gemini-4-hydrogen')).toBe('Gemini 4 Hydrogen');
    expect(getModelDisplayName('gemini-helium')).toBe('Gemini 4 Helium');
  });

  it('falls back to the raw id for an unknown model', () => {
    expect(getModelDisplayName('unknown-model')).toBe('unknown-model');
  });
});

describe('resolveRegisteredModelOption', () => {
  it('returns an existing model option unchanged', () => {
    const model = { id: 'gemini-4-hydrogen', name: 'Hydrogen Custom Name' };

    expect(resolveRegisteredModelOption('gemini-4-hydrogen', [model])).toBe(model);
  });

  it('creates a hidden option for a registered model omitted from the list', () => {
    expect(resolveRegisteredModelOption('gemini-4-hydrogen', [])).toEqual({
      id: 'gemini-4-hydrogen',
      name: 'Gemini 4 Hydrogen',
      visibleInSelector: false,
    });
  });

  it('does not synthesize an unknown model', () => {
    expect(resolveRegisteredModelOption('unknown-model', [])).toBeUndefined();
  });
});
