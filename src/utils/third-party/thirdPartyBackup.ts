import type { ThirdPartyConnection, ThirdPartyTemplateId } from '@/types';
import { createConnectionId, sanitizeThirdPartyConnection } from './thirdPartyApiProviders';
import {
  REDACTED_SECRET_SENTINEL,
  redactProviderCredentials,
  restoreProviderCredentials,
} from '@/utils/secretRedaction';
import { triggerDownload } from '@/utils/export/core';
import { createManagedObjectUrl } from '@/services/objectUrlManager';

export interface ThirdPartyBackupPayload {
  type: 'AllModelChat-Providers';
  version: 1;
  exportedAt: string;
  connections: ThirdPartyConnection[];
}

export interface ExportProvidersOptions {
  includeApiKeys?: boolean;
}

export const createProvidersBackupPayload = (
  connections: ThirdPartyConnection[],
  options?: ExportProvidersOptions,
): ThirdPartyBackupPayload => {
  const processedConnections = connections.map((connection) =>
    options?.includeApiKeys ? { ...connection } : redactProviderCredentials(connection),
  );

  return {
    type: 'AllModelChat-Providers',
    version: 1,
    exportedAt: new Date().toISOString(),
    connections: processedConnections,
  };
};

export const exportProvidersBackupFile = (
  connections: ThirdPartyConnection[],
  options?: ExportProvidersOptions,
): void => {
  const payload = createProvidersBackupPayload(connections, options);
  const jsonString = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json' });
  const date = new Date().toISOString().slice(0, 10);
  const suffix = options?.includeApiKeys ? 'backup' : 'shared';
  triggerDownload(createManagedObjectUrl(blob), `amc-third-party-providers-${suffix}-${date}.json`);
};

export interface ParseBackupResult {
  connections: ThirdPartyConnection[];
  validCount: number;
}

export const parseProvidersBackupText = (rawText: string): ParseBackupResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { connections: [], validCount: 0 };
  }

  let candidates: unknown[] = [];

  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (typeof parsed === 'object' && parsed !== null) {
    const record = parsed as Record<string, unknown>;
    if (Array.isArray(record.connections)) {
      candidates = record.connections;
    } else if (
      typeof record.settings === 'object' &&
      record.settings !== null &&
      typeof (record.settings as Record<string, unknown>).thirdPartyApi === 'object' &&
      (record.settings as Record<string, unknown>).thirdPartyApi !== null &&
      Array.isArray(((record.settings as Record<string, unknown>).thirdPartyApi as Record<string, unknown>).connections)
    ) {
      candidates = ((record.settings as Record<string, unknown>).thirdPartyApi as Record<string, unknown>)
        .connections as unknown[];
    }
  }

  const validConnections: ThirdPartyConnection[] = [];

  for (const candidate of candidates) {
    if (typeof candidate !== 'object' || candidate === null) {
      continue;
    }
    const raw = candidate as Record<string, unknown>;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : createConnectionId();
    const rawTemplateId = typeof raw.templateId === 'string' ? raw.templateId.trim() : '';
    const templateId =
      rawTemplateId === 'custom' || rawTemplateId === 'custom-openai'
        ? 'custom-openai'
        : rawTemplateId === 'custom-anthropic'
          ? 'custom-anthropic'
          : (rawTemplateId as ThirdPartyTemplateId) || 'custom-openai';
    const sanitized = sanitizeThirdPartyConnection({ ...raw, id, templateId }, 'custom-openai');
    if (sanitized) {
      if (sanitized.apiKey?.trim() === REDACTED_SECRET_SENTINEL) {
        sanitized.apiKey = null;
      }
      validConnections.push(sanitized);
    }
  }

  return {
    connections: validConnections,
    validCount: validConnections.length,
  };
};

export type ImportMode = 'merge' | 'overwrite';

export const applyImportedProviders = (
  currentConnections: ThirdPartyConnection[],
  importedConnections: ThirdPartyConnection[],
  mode: ImportMode = 'merge',
): ThirdPartyConnection[] => {
  if (mode === 'overwrite') {
    return importedConnections.map((connection) => restoreProviderCredentials(connection));
  }

  const connectionsById = new Map(currentConnections.map((connection) => [connection.id, connection]));
  for (const imported of importedConnections) {
    const existing = connectionsById.get(imported.id);
    connectionsById.set(
      imported.id,
      restoreProviderCredentials(
        {
          ...imported,
          apiKey: imported.apiKey || existing?.apiKey || null,
        },
        existing,
      ),
    );
  }
  return [...connectionsById.values()];
};
