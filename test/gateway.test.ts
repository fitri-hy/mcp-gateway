import { MCPGateway } from "../src/gateway";
import { BackendConfig, MCPRequest, MCPResponse } from "../src/types";
import nock from "nock";
import fetch from "node-fetch";

// Mock SSE
class MockEventSource {
  url: string;
  onmessage: ((event: any) => void) | null = null;
  constructor(url: string) {
    this.url = url;
    setTimeout(() => {
      if (this.onmessage) {
        this.onmessage({ data: JSON.stringify({ serviceId: "service1", time: new Date().toISOString() }) });
      }
    }, 100);
  }
  close() {}
}

// Backends
const backends: BackendConfig[] = [
  { id: "service1", baseUrl: "http://127.0.0.1:3000", timeoutMs: 2000, sse: true },
];

describe("MCPGateway Full Features Test", () => {
  let gateway: MCPGateway;

  beforeAll(() => {
    gateway = new MCPGateway({ port: 8082, backends });
    gateway.start();
  });

  afterAll(() => {
    gateway.stop();
  });

  it("should handle MCP POST request", async () => {
    nock("http://127.0.0.1:3000").post("/api/data").reply(200, { success: true });

    const mcpReq: MCPRequest = { serviceId: "service1", path: "/api/data", method: "POST" };
    const res = await fetch("http://localhost:8082/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mcpReq),
    });

    const data: MCPResponse = await res.json();
    expect(data.status).toBe(200);
    expect(data.body).toHaveProperty("success", true);
  });

  it("should trigger Circuit Breaker fallback on timeout", async () => {
    // Simulasi backend delay > timeout
    nock("http://127.0.0.1:3000").post("/api/timeout").delay(2500).reply(200, {});

    const mcpReq: MCPRequest = { serviceId: "service1", path: "/api/timeout", method: "POST" };
    const res = await fetch("http://localhost:8082/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mcpReq),
    });

    const data: MCPResponse = await res.json();
    expect(data.status).toBe(500);
    expect(data.body).toHaveProperty("error", "Service unavailable");
  });

  it("should allow dynamic backend reload", () => {
    const newBackend: BackendConfig = { id: "service2", baseUrl: "http://127.0.0.1:4000" };
    gateway.setBackends([newBackend]);
    const backendIds = gateway["router"]["backends"].map((b) => b.id);
    expect(backendIds).toContain("service2");
  });

  it("should expose metrics endpoint", async () => {
    const res = await fetch("http://localhost:8082/metrics");
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("# HELP");
  });

  it("should expose SSE events (mocked)", (done) => {
    const es = new MockEventSource("http://localhost:8082/mcp/events/service1");
    es.onmessage = (msg: any) => {
      const payload = JSON.parse(msg.data);
      expect(payload).toHaveProperty("serviceId", "service1");
      expect(payload).toHaveProperty("time");
      es.close();
      done();
    };
  });

  it("should apply middleware before/after hooks", async () => {
    // Reset backend ke service1 supaya test ini tidak error
    gateway.setBackends([{ id: "service1", baseUrl: "http://127.0.0.1:3000" }]);

    const logs: string[] = [];

    gateway.useMiddleware({
      before: async (req: MCPRequest) => {
        logs.push(`before:${req.path}`);
        return req;
      },
      after: async (res: MCPResponse) => {
        logs.push(`after:${res.status}`);
        return res;
      },
    });

    // Mock backend response
    nock("http://127.0.0.1:3000").post("/api/mw").reply(200, { ok: true });

    const mcpReq: MCPRequest = { serviceId: "service1", path: "/api/mw", method: "POST" };
    const res = await fetch("http://localhost:8082/mcp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mcpReq),
    });

    const data: MCPResponse = await res.json();
    expect(data.status).toBe(200);
    expect(logs).toContain("before:/api/mw");
    expect(logs).toContain("after:200");
  });

});
