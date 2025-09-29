export interface MiddlewareHook<T = any> {
  before?: (req: T) => Promise<T> | T;
  after?: (res: any) => Promise<any> | any;
}

export class MiddlewareManager<T = any> {
  private hooks: MiddlewareHook<T>[] = [];

  use(hook: MiddlewareHook<T>) {
    this.hooks.push(hook);
  }

  async runBefore(req: T): Promise<T> {
    let r = req;
    for (const hook of this.hooks) {
      if (hook.before) r = await hook.before(r);
    }
    return r;
  }

  async runAfter(res: any): Promise<any> {
    let r = res;
    for (const hook of this.hooks) {
      if (hook.after) r = await hook.after(r);
    }
    return r;
  }
}
