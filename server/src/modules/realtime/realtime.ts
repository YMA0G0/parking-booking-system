import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { env } from "../../config/env.js";
import { verifyToken } from "../../middleware/auth.js";
import { rooms, setPublisher } from "./events.js";

export function initRealtime(http: HttpServer) {
  const io = new Server(http, { cors: { origin: env.CLIENT_ORIGIN } });

  // Authentication: no valid JWT -> connection refused.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      if (!token) return next(new Error("unauthorized"));
      socket.data.auth = verifyToken(token);
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  // Authorization: rooms are assigned by the SERVER from the verified token. Clients cannot ask to join
  // `admin` or another user's room. The only client-requested rooms are public location rooms.
  io.on("connection", (socket) => {
    const a = socket.data.auth as { id: string; role: string };
    socket.join(rooms.user(a.id));
    socket.join(rooms.spaces);
    if (a.role === "ADMIN") socket.join(rooms.admin);

    const idOk = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
    socket.on("location:subscribe", (id: unknown) => { if (idOk(id)) socket.join(rooms.location(id)); });
    socket.on("location:unsubscribe", (id: unknown) => { if (idOk(id)) socket.leave(rooms.location(id)); });
  });

  setPublisher({ publish: (e) => { io.to(e.rooms).emit(e.name, e.payload); } }); // array of rooms => delivered once per socket
  return io;
}
