export interface MCPRequest {
  serviceId: string;
  path: string;
  method: string;
  headers?: Record<string, string>;
  body?: any;
  authToken?: string;
}

export interface MCPResponse {
  status: number;
  headers: Record<string, string>;
  body: any;
}

export interface BackendConfig {
  id: string;
  baseUrl: string;
  timeoutMs?: number;
  maxRetries?: number;
  weight?: number;
  sse?: boolean;
  activeConnections?: number;
}

export interface GatewayOptions {
  port: number;
  backends: BackendConfig[];
  poolSize?: number;
  rateLimitPerSecond?: number;
  tls?: { keyPath: string; certPath: string };
  ipWhitelist?: string[];
}

export interface MiddlewareHook<T> {
  before?: (req: T) => Promise<T> | T;
  after?: (res: any) => Promise<any> | any;
}

export interface AuthProvider {
  validate: (token: string) => Promise<boolean>;
}
