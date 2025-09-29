declare module "opossum" {
  interface CircuitBreakerOptions {
    timeout?: number;
    errorThresholdPercentage?: number;
    resetTimeout?: number;
    rollingCountTimeout?: number;
    rollingCountBuckets?: number;
    name?: string;
    cache?: boolean;
  }

  type FallbackFunction<T> = () => T | Promise<T>;

  class CircuitBreaker<T = any> {
    constructor(action: () => Promise<T>, options?: CircuitBreakerOptions);

    fire(): Promise<T>;
    fallback(fn: FallbackFunction<T>): void;

    // Optional events
    on(event: "open" | "close" | "halfOpen" | "success" | "failure", listener: (...args: any[]) => void): this;
    removeListener(event: string, listener: (...args: any[]) => void): this;
  }

  export default CircuitBreaker;
}
