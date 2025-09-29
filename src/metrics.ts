import client from "prom-client";

export const requestCounter = new client.Counter({
  name: "mcp_gateway_requests_total",
  help: "Total MCP Gateway requests",
  labelNames: ["backend", "status"]
});

export const requestLatency = new client.Histogram({
  name: "mcp_gateway_request_latency_seconds",
  help: "Request latency in seconds",
  labelNames: ["backend"]
});

export function observeRequest(backendId: string, status: number, duration: number) {
  requestCounter.inc({ backend: backendId, status: status.toString() });
  requestLatency.observe({ backend: backendId }, duration);
}

export const register = client.register;
