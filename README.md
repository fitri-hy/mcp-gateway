# MCP Gateway

**MCP Gateway** is a **modular TypeScript-based gateway** that bridges communication between **MCP ↔ HTTP** (bi-directional).
It is designed for **modern microservices architecture** with a focus on **scalability, reliability, and observability**,
and is ideal to be used as an **API gateway, proxy service, or event streaming hub**.

<img src="./diagram.png" />

---

## ✨ Key Features

* 🔄 **Core Gateway Engine** (MCP ↔ HTTP)
* ⚡ **Dynamic Routing & Load Balancing** (round-robin, least-connections, weighted)
* 🧩 **Middleware System** (before/after hooks, logging, authentication, etc.)
* ♻️ **Retry & Circuit Breaker per backend** (using Opossum)
* 📡 **SSE / WebSocket Streaming** for MCP events
* 🚀 **HTTP/2 + Keep-Alive** connection pooling
* 📊 **Metrics & Observability** (Prometheus/OpenTelemetry ready)
* 🛡️ **Security Features** (rate limiting, IP whitelist, TLS support)
* 🔥 **Hot Reload / Config Reload** (add/remove backends without restart)
* 🧪 **Testable & Modular Structure** (integration tested with Jest + nock)

---

## 📂 Project Structure

```
mcp-gateway/
├─ package.json
├─ tsconfig.json
├─ src/
│  ├─ index.ts              # Entry point, starts the server
│  ├─ gateway.ts            # Core engine + HTTP/2 + SSE/WebSocket + circuit breaker
│  ├─ router.ts             # Advanced routing + load balancing + health check
│  ├─ protocol.ts           # MCP ↔ HTTP conversion + schema validation
│  ├─ middleware.ts         # Middleware chaining system (auth, logging, etc.)
│  ├─ types.ts              # Strongly-typed interfaces
│  ├─ utils.ts              # Retry, timeout, circuit breaker, streaming helpers
│  └─ metrics.ts            # Prometheus/OpenTelemetry metrics
├─ config/
│  └─ backends.json         # Hot reloadable backend configuration
├─ cli/
│  └─ monitor.ts            # CLI tools for monitoring & debugging
├─ test/
│  └─ gateway.test.ts       # Integration tests (Jest + nock)
└─ README.md
```

---

## ⚙️ Installation

```bash
npm install fhylabs/mcp-gateway
```

> Not Available Currently

---

## 🚀 Usage

### 📝 TypeScript Setup

```ts
import { MCPGateway, BackendConfig, MiddlewareManager } from "fhylabs/mcp-gateway";
import path from "path";

// 🔧 Configure backends
const backends: BackendConfig[] = [
  { 
    id: "service1", 
    baseUrl: "http://127.0.0.1:3000", 
    timeoutMs: 2000, 
    sse: true 
  }
];

// 🧩 Initialize middleware
const middleware = new MiddlewareManager();

// 📝 Logging middleware
middleware.use({
  before: async (req) => {
    console.log(`[REQ] ${req.serviceId} ${req.method} ${req.path}`);
    return req;
  },
  after: async (res) => {
    console.log(`[RES] ${res.status}`);
    return res;
  },
});

// 🚀 Create gateway instance
const gateway = new MCPGateway({
  port: 8090,                // HTTP port
  backends,                  // List of backend services
  poolSize: 10,              // Connection pool size
  rateLimitPerSecond: 100,   // Rate limiting per second
  tls: {                     // (optional) TLS for HTTPS
    keyPath: path.join(__dirname, "certs/key.pem"),
    certPath: path.join(__dirname, "certs/cert.pem")
  }
});

// 🔗 Attach middleware
gateway.useMiddleware(middleware);

// ▶️ Start the gateway server
gateway.start();
```

---

### 📡 MCP Client Request

```ts
import fetch from "node-fetch";

// 🔧 Define MCP request
const mcpRequest = {
  serviceId: "service1",             // Target backend ID
  path: "/api/data",                 // Target endpoint
  method: "POST",                    // HTTP method
  headers: { "Content-Type": "application/json" },
  body: { foo: "bar" }               // Payload
};

// 🚀 Send request to MCP Gateway
const res = await fetch("http://localhost:8090/mcp", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(mcpRequest),
});

// 📥 Parse the response
const data = await res.json();
console.log(data);
```

---

### 📊 Metrics (Prometheus Ready)

```bash
curl http://localhost:8090/metrics
```

---

### 🔄 Dynamic Backend Reload

```ts
// Replace existing backends with a new list
gateway.setBackends([
  { id: "service1", baseUrl: "http://127.0.0.1:3000" },
  { id: "service2", baseUrl: "http://127.0.0.1:4000" }
]);
```

---

## 🧪 Testing

This project is fully integration-tested with **Jest + nock**.
Test file: `test/gateway.test.ts`

Coverage includes:

* ✅ MCP POST request to backend
* ✅ Circuit Breaker fallback (timeout simulation)
* ✅ Dynamic backend reload (`setBackends`)
* ✅ Metrics endpoint (`/metrics`)
* ✅ SSE event streaming (`/mcp/events/:serviceId`)
* ✅ Middleware hooks (`before` & `after`)

Run tests:

```bash
npm run test
```

Example output:

```
PASS  test/gateway.test.ts
  MCPGateway Full Features Test
    ✓ should handle MCP POST request
    ✓ should trigger Circuit Breaker fallback on timeout
    ✓ should allow dynamic backend reload
    ✓ should expose metrics endpoint
    ✓ should expose SSE events (mocked)
    ✓ should apply middleware before/after hooks
```

---

## 🔐 Security Options

* ⏳ **Rate limiting per client**

  ```ts
  gateway.setRateLimit({ maxRequestsPerSecond: 50 });
  ```

* 🛡️ **IP Whitelist**

  ```ts
  gateway.setIpWhitelist(["127.0.0.1", "192.168.1.10"]);
  ```