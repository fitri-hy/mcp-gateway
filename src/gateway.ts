import express, { Request, Response } from "express";
import https from "https";
import fs from "fs";
import PQueue from "p-queue";
import fetch from "node-fetch";
import CircuitBreaker from "opossum";

import { MCPRequest, MCPResponse, GatewayOptions } from "./types";
import { Router } from "./router";
import { mcpToHttp, httpToMcp } from "./protocol";
import { observeRequest, register } from "./metrics";
import { MiddlewareManager } from "./middleware";

export class MCPGateway {
  private options: GatewayOptions;
  private router: Router;
  private queue: PQueue;
  private app = express();
  private server?: any;
  private middlewareManager = new MiddlewareManager<MCPRequest>();

  constructor(opts: GatewayOptions) {
    this.options = Object.assign(
      { port: 8080, poolSize: 4, rateLimitPerSecond: 50 },
      opts
    );

    this.router = new Router(this.options.backends);
    this.queue = new PQueue({ concurrency: this.options.poolSize });

    this.app.use(express.json());
    this.setupMetrics();
    this.setupRoutes();
  }

  private setupMetrics() {
    this.app.get("/metrics", async (_req, res) => {
      res.set("Content-Type", register.contentType);
      res.send(await register.metrics());
    });
  }

  private setupRoutes() {
    // Core MCP HTTP endpoint
    this.app.post("/mcp", async (req: Request, res: Response) => {
      const start = Date.now();
      let mcpReq: MCPRequest = req.body;

      try {
        // run before hooks
        mcpReq = await this.middlewareManager.runBefore(mcpReq);

        const backend = this.router.selectBackend(mcpReq);

        const breaker = new CircuitBreaker<MCPResponse>(
          async () => {
            const httpOpts = mcpToHttp(mcpReq);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), backend.timeoutMs ?? 5000);

            try {
              const result = await fetch(backend.baseUrl + httpOpts.url, {
                method: httpOpts.method,
                headers: httpOpts.headers,
                body: httpOpts.body,
                signal: controller.signal,
              });
              return await httpToMcp(result);
            } finally {
              clearTimeout(timeout);
            }
          },
          {
            timeout: backend.timeoutMs ?? 5000,
            errorThresholdPercentage: 50,
            resetTimeout: 10000,
          }
        );

        breaker.fallback((): MCPResponse => ({
          status: 500,
          headers: {},
          body: { error: "Service unavailable" },
        }));

        const response: MCPResponse = await this.queue.add(() => breaker.fire()) as MCPResponse;

        const duration = (Date.now() - start) / 1000;
        observeRequest(backend.id, response.status, duration);
        this.router.releaseBackend(backend);

        // run after hooks
        const finalRes = await this.middlewareManager.runAfter(response);
        res.json(finalRes);
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    // SSE / WebSocket streaming MCP events
    this.app.get("/mcp/events/:serviceId", (req, res) => {
      const serviceId = req.params.serviceId;
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      const interval = setInterval(() => {
        res.write(`data: ${JSON.stringify({ serviceId, time: new Date().toISOString() })}\n\n`);
      }, 1000);

      req.on("close", () => clearInterval(interval));
    });
  }

  public start() {
    if (this.options.tls) {
      this.server = https.createServer(
        {
          key: fs.readFileSync(this.options.tls.keyPath),
          cert: fs.readFileSync(this.options.tls.certPath),
        },
        this.app
      ).listen(this.options.port, () =>
        console.log(`MCP Gateway (HTTPS) running at https://localhost:${this.options.port}`)
      );
    } else {
      this.server = this.app.listen(this.options.port, () =>
        console.log(`MCP Gateway running at http://localhost:${this.options.port}`)
      );
    }
  }

  public stop() {
    if (this.server) this.server.close();
  }

  public useMiddleware(mw: any) {
    // jika mw memiliki before/after hook, pasang ke MiddlewareManager
    if (mw.before || mw.after) {
      this.middlewareManager.use(mw);
    } else {
      this.app.use(mw);
    }
  }

  public setBackends(backends: GatewayOptions["backends"]) {
    this.router = new Router(backends);
    console.log("Backends updated dynamically");
  }
}
