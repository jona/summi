import type { ThreadResult } from "../types.js";

type ThreadFn = () => Promise<ThreadResult>;

export class ThreadPool {
  private concurrency: number;
  private running = 0;
  private queue: { fn: ThreadFn; resolve: (r: ThreadResult) => void }[] = [];
  private results: ThreadResult[] = [];

  constructor(concurrency: number) {
    this.concurrency = concurrency;
  }

  submit(fn: ThreadFn): Promise<ThreadResult> {
    return new Promise((resolve) => {
      this.queue.push({ fn, resolve });
      this.tryNext();
    });
  }

  private tryNext(): void {
    while (this.running < this.concurrency && this.queue.length > 0) {
      const item = this.queue.shift()!;
      this.running++;
      item
        .fn()
        .then((result) => {
          this.results.push(result);
          item.resolve(result);
        })
        .catch((err) => {
          const result: ThreadResult = {
            threadId: "unknown",
            status: "failed",
            error: err instanceof Error ? err.message : String(err),
            retries: 0,
            linksCrawled: 0,
            analyzed: false,
            deleted: false,
            startedAt: new Date().toISOString(),
            failedAt: new Date().toISOString(),
          };
          this.results.push(result);
          item.resolve(result);
        })
        .finally(() => {
          this.running--;
          this.tryNext();
        });
    }
  }

  async drain(): Promise<ThreadResult[]> {
    if (this.queue.length === 0 && this.running === 0) {
      return this.results;
    }
    return new Promise((resolve) => {
      const check = () => {
        if (this.queue.length === 0 && this.running === 0) {
          resolve(this.results);
        } else {
          setTimeout(check, 50);
        }
      };
      check();
    });
  }
}
