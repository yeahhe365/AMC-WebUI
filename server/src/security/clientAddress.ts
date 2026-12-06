import type { IncomingMessage } from 'node:http';
import net from 'node:net';

/** Trust the client address forwarded by the Docker web container only when configured. */
export const getClientAddress = (request: IncomingMessage, trustProxyHeaders: boolean): string => {
  if (trustProxyHeaders) {
    const rawClientAddress = request.headers['x-amc-client-ip'];
    const clientAddress = Array.isArray(rawClientAddress) ? rawClientAddress[0] : rawClientAddress;
    if (clientAddress && net.isIP(clientAddress.trim())) return clientAddress.trim();
  }

  return request.socket.remoteAddress || 'unknown';
};
