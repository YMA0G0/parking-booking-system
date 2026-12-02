import { createServer } from "http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { initRealtime } from "./modules/realtime/realtime.js";

const http = createServer(createApp());
initRealtime(http);
http.listen(env.PORT, () => console.log(`API + Socket.IO listening on http://localhost:${env.PORT}`));
