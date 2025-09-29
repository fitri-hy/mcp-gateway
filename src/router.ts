import { BackendConfig, MCPRequest } from "./types";

export class Router {
  private backends: BackendConfig[];
  private counter = 0;

  constructor(backends: BackendConfig[]) {
    this.backends = backends.map(b => ({ ...b, activeConnections: 0 }));
  }

  selectBackend(req: MCPRequest): BackendConfig {
    if (!this.backends.length) throw new Error("No backend available");
    const totalWeight = this.backends.reduce((sum,b)=>sum+(b.weight??1),0);
    const r = this.counter++ % totalWeight;
    let acc = 0;
    for (const b of this.backends) {
      acc += b.weight ?? 1;
      if (r < acc) {
        b.activeConnections = (b.activeConnections ?? 0) + 1;
        return b;
      }
    }
    return this.backends[0];
  }

  releaseBackend(backend: BackendConfig){
    backend.activeConnections = (backend.activeConnections ?? 1) - 1;
  }
}
