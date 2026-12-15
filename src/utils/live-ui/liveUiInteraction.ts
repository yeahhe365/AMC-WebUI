import type { LiveArtifactFollowupPayload } from './liveUiFollowup';
import type {
  LiveArtifactInteractionField,
  LiveArtifactInteractionProperty,
  LiveArtifactInteractionSpec,
  LiveArtifactInteractionValue,
} from './liveUiInteractionTypes';

export * from './liveUiInteractionTypes';

const LIVE_ARTIFACT_INTERACTION_SOURCE = 'openui-form';

export const getLiveArtifactInteractionFields = (spec: LiveArtifactInteractionSpec): LiveArtifactInteractionField[] => {
  const requiredKeys = new Set(spec.schema.required ?? []);

  return Object.entries(spec.schema.properties).map(([key, property]) => ({
    key,
    label: property.title || key,
    description: property.description,
    required: requiredKeys.has(key),
    property,
  }));
};

export const getLiveArtifactInteractionDefaultValue = (
  property: LiveArtifactInteractionProperty,
): LiveArtifactInteractionValue | '' => {
  if (property.default !== undefined) {
    return Array.isArray(property.default) ? [...property.default] : property.default;
  }

  if (property.type === 'array') {
    return [];
  }

  if (property.type === 'boolean') {
    return property.enum?.[0] ?? false;
  }

  if (property.format === 'range') {
    const min = property.minimum ?? 0;
    const max = property.maximum ?? 100;
    const midpoint = min + (max - min) / 2;
    return property.type === 'integer' ? Math.round(midpoint) : midpoint;
  }

  return '';
};

export const buildLiveArtifactInteractionPayload = (
  spec: LiveArtifactInteractionSpec,
  state: Record<string, LiveArtifactInteractionValue | ''>,
): LiveArtifactFollowupPayload => ({
  instruction: spec.instruction,
  ...(spec.title ? { title: spec.title } : {}),
  source: LIVE_ARTIFACT_INTERACTION_SOURCE,
  state,
});
