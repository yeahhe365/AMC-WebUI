import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_SETTINGS } from '@/constants/settingsDefaults';
import { GEMINI_PROVIDER_ID } from '@/types';
import { getDefaultModelOptions } from '@/utils/model/defaultModelOptions';
import { findSelectionAskModel, getSelectionAskModels } from './selectionAskModel';

describe('selection ask model resolution', () => {
  it('keeps a registered Gemini selection usable after it leaves the default list', () => {
    const settings = {
      ...DEFAULT_APP_SETTINGS,
      selectionAskModelId: 'gemini-4-hydrogen',
      selectionAskProviderId: GEMINI_PROVIDER_ID,
    };
    const models = getSelectionAskModels(settings, getDefaultModelOptions());

    expect(models.find((model) => model.id === 'gemini-4-hydrogen')).toMatchObject({
      name: 'Gemini 4 Hydrogen',
      visibleInSelector: false,
    });
    expect(findSelectionAskModel(settings, models)?.id).toBe('gemini-4-hydrogen');
  });

  it('still drops an unknown model that is no longer available', () => {
    const settings = {
      ...DEFAULT_APP_SETTINGS,
      selectionAskModelId: 'removed-ask-model',
      selectionAskProviderId: GEMINI_PROVIDER_ID,
    };

    expect(
      getSelectionAskModels(settings, getDefaultModelOptions()).some((model) => model.id === 'removed-ask-model'),
    ).toBe(false);
  });
});
