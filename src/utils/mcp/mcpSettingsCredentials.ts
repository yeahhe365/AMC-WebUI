import type { McpServerConfig } from '@/types';

const isSensitiveHeader = (name: string): boolean => {
  const key = name.trim().toLowerCase();
  return (
    key === 'authorization' ||
    key === 'proxy-authorization' ||
    key.includes('token') ||
    key.includes('secret') ||
    key.includes('api-key') ||
    key.includes('apikey')
  );
};

const isSensitiveEnvKey = (name: string): boolean => {
  const key = name.trim().toLowerCase();
  return (
    key.includes('token') ||
    key.includes('secret') ||
    key.includes('password') ||
    key.includes('credential') ||
    key.includes('api_key') ||
    key.includes('apikey') ||
    key.endsWith('key')
  );
};

const publicEntries = (values: Record<string, string> | undefined, isSensitive: (key: string) => boolean) =>
  Object.entries(values ?? {}).filter(([key]) => !isSensitive(key));

export const redactMcpCredentials = (server: McpServerConfig): McpServerConfig => ({
  ...server,
  ...(server.env ? { env: Object.fromEntries(publicEntries(server.env, isSensitiveEnvKey)) } : {}),
  ...(server.headers ? { headers: Object.fromEntries(publicEntries(server.headers, isSensitiveHeader)) } : {}),
  ...(server.auth ? { auth: { type: server.auth.type } } : {}),
});

const isSameMcpDestination = (server: McpServerConfig, local: McpServerConfig): boolean => {
  if (server.id !== local.id || server.transport !== local.transport) return false;
  if (server.transport !== 'stdio') return Boolean(server.url && server.url === local.url);

  if (!server.command || server.command !== local.command) return false;
  const args = server.args ?? [];
  const localArgs = local.args ?? [];
  if (args.length !== localArgs.length || !args.every((arg, index) => arg === localArgs[index])) return false;

  // Non-secret environment settings can change where a command connects.
  const env = publicEntries(server.env, isSensitiveEnvKey);
  const localEnv = new Map(publicEntries(local.env, isSensitiveEnvKey));
  return env.length === localEnv.size && env.every(([name, value]) => localEnv.get(name) === value);
};

export const restoreMcpCredentials = (server: McpServerConfig, local: McpServerConfig | undefined): McpServerConfig => {
  if (!local || !isSameMcpDestination(server, local)) return server;

  if (server.transport === 'stdio') {
    const localSecrets = Object.entries(local.env ?? {}).filter(([name]) => isSensitiveEnvKey(name));
    return localSecrets.length ? { ...server, env: { ...Object.fromEntries(localSecrets), ...server.env } } : server;
  }

  const next = { ...server };
  const importedHeaders = new Set(Object.keys(server.headers ?? {}).map((name) => name.toLowerCase()));
  const omittedHeaders = Object.entries(local.headers ?? {}).filter(
    ([name]) => isSensitiveHeader(name) && !importedHeaders.has(name.toLowerCase()),
  );
  if (omittedHeaders.length) next.headers = { ...Object.fromEntries(omittedHeaders), ...server.headers };
  if (server.auth?.type === 'bearer' && !server.auth.token && local.auth?.type === 'bearer' && local.auth.token) {
    next.auth = { ...server.auth, token: local.auth.token };
  }
  return next;
};
