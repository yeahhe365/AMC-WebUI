export type LiveArtifactInteractionPrimitive = string | number | boolean;
export type LiveArtifactInteractionArrayValue = LiveArtifactInteractionPrimitive[];
export type LiveArtifactInteractionValue = LiveArtifactInteractionPrimitive | LiveArtifactInteractionArrayValue;
export type LiveArtifactInteractionScalarPropertyType = 'string' | 'number' | 'integer' | 'boolean';
export type LiveArtifactInteractionPropertyType = LiveArtifactInteractionScalarPropertyType | 'array';

export interface LiveArtifactInteractionArrayItems {
  type: LiveArtifactInteractionScalarPropertyType;
  enum: LiveArtifactInteractionPrimitive[];
  enumNames?: string[];
}

export interface LiveArtifactInteractionProperty {
  type: LiveArtifactInteractionPropertyType;
  title?: string;
  description?: string;
  enum?: LiveArtifactInteractionPrimitive[];
  enumNames?: string[];
  default?: LiveArtifactInteractionValue;
  format?: 'textarea' | 'range' | 'date' | string;
  minimum?: number;
  maximum?: number;
  items?: LiveArtifactInteractionArrayItems;
}

export interface LiveArtifactInteractionSchema {
  type: 'object';
  required?: string[];
  properties: Record<string, LiveArtifactInteractionProperty>;
}

export interface LiveArtifactInteractionSpec {
  version: 1;
  title?: string;
  description?: string;
  instruction: string;
  submitLabel?: string;
  schema: LiveArtifactInteractionSchema;
}

export interface LiveArtifactInteractionField {
  key: string;
  label: string;
  description?: string;
  required: boolean;
  property: LiveArtifactInteractionProperty;
}
