import { WebSocketServer } from "ws";
import { createClient } from "redis";

const PORT = process.env.PORT;
const SERVER_NAME = `Server-${PORT}`;

// Redis clients
const pub = createClient();
const sub = createClient();

await pub.connect();
await sub.connect();

// WebSocket server
const wss = new WebSocketServer({ port: PORT });
const clients = new Set();

wss.on("connection", (ws) => {
  clients.add(ws);

  ws.on("message", (msg) => {
    // publish message to Redis
    pub.publish(
      "chat",
      JSON.stringify({
        from: SERVER_NAME,
        text: msg.toString(),
      })
    );
  });

  ws.on("close", () => clients.delete(ws));
});

// Subscribe to Redis
sub.subscribe("chat", (message) => {
  for (const ws of clients) {
    ws.send(`${SERVER_NAME} received → ${message}`);
  }
});

console.log(`${SERVER_NAME} running on port ${PORT}`);
