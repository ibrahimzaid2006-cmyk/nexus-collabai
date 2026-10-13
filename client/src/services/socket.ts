import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

/** Lazily creates a single shared Socket.IO connection. The session cookie
 * rides along automatically because withCredentials mirrors the REST client. */
export function getSocket(): Socket {
  if (!socket) {
    const isRemote =
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";
    const socketUrl = isRemote ? window.location.origin : (import.meta.env.VITE_API_URL ?? window.location.origin);

    socket = io(socketUrl, {
      withCredentials: true,
      autoConnect: true,
    });
  }
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
