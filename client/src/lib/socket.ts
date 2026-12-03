import { io, type Socket } from "socket.io-client";

export type SocketStatus = "disconnected" | "connecting" | "connected";

let socket: Socket | null = null;
let status: SocketStatus = "disconnected";
const statusListeners = new Set<(status: SocketStatus) => void>();

function publishStatus(next: SocketStatus) {
  status = next;
  statusListeners.forEach((listener) => listener(next));
}

/**
 * One authenticated socket for the app, tied to the auth lifecycle.
 * The server rejects connections with a missing/invalid token.
 */
export function connectSocket(token: string): Socket {
  if (socket) {
    socket.auth = { token };
    if (!socket.connected) {
      publishStatus("connecting");
      socket.connect();
    }
    return socket;
  }

  publishStatus("connecting");
  socket = io({
    auth: { token },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
  });

  socket.on("connect", () => publishStatus("connected"));
  socket.on("disconnect", () => publishStatus("disconnected"));
  socket.on("connect_error", () => publishStatus("disconnected"));
  return socket;
}

export function disconnectSocket(): void {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
  publishStatus("disconnected");
}

export function getSocket(): Socket | null {
  return socket;
}

export function getSocketStatus(): SocketStatus {
  return status;
}

/** Subscribe to a socket event; returns an unsubscribe function. Safe before connect. */
export function onSocket<T>(event: string, handler: (payload: T) => void): () => void {
  const current = socket;
  if (!current) return () => undefined;
  current.on(event, handler as (...args: unknown[]) => void);
  return () => {
    current.off(event, handler as (...args: unknown[]) => void);
  };
}

/** Call the handler on every (re)connect. Returns an unsubscribe function. */
export function onSocketConnect(handler: () => void): () => void {
  const current = socket;
  if (!current) return () => undefined;
  current.on("connect", handler);
  return () => {
    current.off("connect", handler);
  };
}

/** Join a public location room (space status updates for one location). */
export function subscribeLocation(locationId: string): void {
  socket?.emit("location:subscribe", locationId);
}

export function unsubscribeLocation(locationId: string): void {
  socket?.emit("location:unsubscribe", locationId);
}

export function onSocketStatus(listener: (status: SocketStatus) => void): () => void {
  statusListeners.add(listener);
  listener(status);
  return () => {
    statusListeners.delete(listener);
  };
}
