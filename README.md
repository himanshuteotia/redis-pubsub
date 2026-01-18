# Redis Pub/Sub WebSocket Fan-out (Local Demo)

![How it works](image.png)


This repo demonstrates **how to scale WebSockets horizontally using Redis Pub/Sub**.

One WebSocket message sent to one Node.js server is **fanned out** to all other Node.js servers via Redis, and then pushed to all connected clients.

This is a very common real-world pattern for chat apps, notifications, live dashboards, and real-time systems.

---

## Architecture (mental model)

```
Client → WebSocket → Node Server A
                       ↓
                    Redis
                       ↓
        Node Server A / B / C
              ↓        ↓
        WebSocket   WebSocket
           ↓            ↓
        Clients      Clients
```

* Redis is **not** the source of truth
* Redis is only used for **real-time signaling**
* Messages are broadcast to all servers
* Each server pushes to its own connected clients

---

## What you need

* Node.js 18+
* Redis (local or Docker)
* npm

---

## Install dependencies

```bash
npm install ws redis
```

(Optional but recommended for testing)

```bash
npm install -g wscat
```

---

## Start Redis

### Option 1: Docker

```bash
docker run -p 6379:6379 redis
```

### Option 2: Local Redis

```bash
redis-server
```

Verify:

```bash
redis-cli ping
# PONG
```

---

## server.js

This single file runs on multiple ports to simulate multiple servers.

```js
import { WebSocketServer } from "ws";
import { createClient } from "redis";

const PORT = process.env.PORT;
const SERVER_NAME = `Server-${PORT}`;

const pub = createClient();
const sub = createClient();

await pub.connect();
await sub.connect();

const wss = new WebSocketServer({ port: PORT });
const clients = new Set();

wss.on("connection", (ws) => {
  clients.add(ws);

  ws.on("message", (msg) => {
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

sub.subscribe("chat", (message) => {
  for (const ws of clients) {
    ws.send(`${SERVER_NAME} received → ${message}`);
  }
});

console.log(`${SERVER_NAME} running on port ${PORT}`);
```

---

## Run multiple servers

Open two terminals.

Terminal 1:

```bash
PORT=3001 node server.js
```

Terminal 2:

```bash
PORT=3002 node server.js
```

You are now simulating **two different backend instances**.

---

## Test using wscat (recommended)

### Connect clients

Terminal 3:

```bash
wscat -c ws://localhost:3001
```

Terminal 4:

```bash
wscat -c ws://localhost:3002
```

---

## Send a message

In terminal connected to port 3001:

```
hello from client 1
```

### Expected output

Client on 3001:

```
< Server-3001 received → {"from":"Server-3001","text":"hello from client 1"}
```

Client on 3002:

```
< Server-3002 received → {"from":"Server-3001","text":"hello from client 1"}
```

The message entered **only one server**, but reached **all servers** via Redis.

---

## Verify Redis is required

Stop Redis:

```bash
docker stop <container-id>
```

Send a message again:

* Other servers will NOT receive it
* Local echo still works

This confirms Redis is doing the fan-out.

---

## Important notes

* Redis Pub/Sub has **no persistence**
* Messages are lost if a server is down
* Use a database to store real data
* Pub/Sub is only for real-time updates

If you need reliability, use Redis Streams, Kafka, or RabbitMQ instead.

---

## When to use this pattern

* Chat apps
* Notifications
* Live dashboards
* Multiplayer games (non-critical events)
* WebSocket scaling

---

## Summary

* WebSockets don’t scale by themselves
* Redis Pub/Sub connects all instances
* Each server handles only its own clients
* This pattern is simple, fast, and battle-tested

Once this setup makes sense, scaling real-time systems becomes much easier.
