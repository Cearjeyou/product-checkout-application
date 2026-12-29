import { TestEnvironment } from 'jest-environment-jsdom';

export default class BrowserApiEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    Object.assign(this.global, {
      AbortController,
      AbortSignal,
      fetch,
      Request,
      Response,
      TextDecoder,
      TextEncoder,
      Uint8Array,
    });
    Object.defineProperty(this.global, 'crypto', { value: crypto });
  }
}
