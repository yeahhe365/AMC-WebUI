import type { GoogleGenAI, Live, LiveConnectParameters } from '@google/genai';

type SocketFactory = ConstructorParameters<typeof Live>[2];

export const connectLiveSocket = (client: GoogleGenAI, parameters: LiveConnectParameters, signal: AbortSignal) => {
  signal.throwIfAborted();
  const live = client.live;
  // The SDK waits for setupComplete before returning a Session and exposes no
  // cancellation method. Wrap the factory on this connection's own SDK client.
  const factory = Object.getOwnPropertyDescriptor(live, 'webSocketFactory')?.value as SocketFactory | undefined;
  if (factory?.create) {
    const abortableFactory: SocketFactory = {
      create(url, headers, callbacks) {
        let closed = false;
        const socket = factory.create(url, headers, {
          ...callbacks,
          onclose(event) {
            closed = true;
            signal.removeEventListener('abort', close);
            callbacks.onclose(event);
          },
        });
        const close = () => {
          if (closed) return;
          closed = true;
          signal.removeEventListener('abort', close);
          socket.close();
        };
        return {
          connect() {
            signal.throwIfAborted();
            socket.connect();
            if (!closed) signal.addEventListener('abort', close, { once: true });
          },
          send(message) {
            socket.send(message);
          },
          close,
        };
      },
    };
    Object.defineProperty(live, 'webSocketFactory', { value: abortableFactory });
  }
  return live.connect(parameters);
};
