import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

/** Lazily creates a single shared Socket.IO connection. The session cookie
 * rides along automatically because withCredentials mirrors the REST client. */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL ?? window.location.origin, {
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
