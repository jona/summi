import { describe, it, expect } from "vitest";
import { ThreadPool } from "../../../threads/pool.js";
import type { ThreadResult } from "../../../types.js";

function makeResult(id: string, status: "done" | "failed" = "done"): ThreadResult {
  return {
    threadId: id,
    status,
    docId: `doc-${id}`,
    retries: 0,
    linksCrawled: 0,
    analyzed: false,
    deleted: false,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  };
}

describe("ThreadPool", () => {
  it("runs a single task", async () => {
    const pool = new ThreadPool(5);
    const result = await pool.submit(async () => makeResult("t1"));
    expect(result.threadId).toBe("t1");
    expect(result.status).toBe("done");
  });

  it("runs multiple tasks concurrently", async () => {
    const pool = new ThreadPool(3);
    const promises = [
      pool.submit(async () => makeResult("t1")),
      pool.submit(async () => makeResult("t2")),
      pool.submit(async () => makeResult("t3")),
    ];

    const results = await Promise.all(promises);
    expect(results).toHaveLength(3);
    expect(results.map((r) => r.threadId).sort()).toEqual(["t1", "t2", "t3"]);
  });

  it("respects concurrency limit", async () => {
    let maxConcurrent = 0;
    let currentConcurrent = 0;

    const pool = new ThreadPool(2);

    const makeTask = (id: string) =>
      pool.submit(async () => {
        currentConcurrent++;
        maxConcurrent = Math.max(maxConcurrent, currentConcurrent);
        await new Promise((r) => setTimeout(r, 50));
        currentConcurrent--;
        return makeResult(id);
      });

    const promises = [
      makeTask("t1"),
      makeTask("t2"),
      makeTask("t3"),
      makeTask("t4"),
    ];

    await Promise.all(promises);
    expect(maxConcurrent).toBeLessThanOrEqual(2);
  });

  it("handles task failures gracefully", async () => {
    const pool = new ThreadPool(2);

    const result = await pool.submit(async () => {
      throw new Error("task exploded");
    });

    expect(result.status).toBe("failed");
    expect(result.error).toBe("task exploded");
  });

  it("continues processing after a failure", async () => {
    const pool = new ThreadPool(2);

    const results = await Promise.all([
      pool.submit(async () => {
        throw new Error("fail");
      }),
      pool.submit(async () => makeResult("t2")),
      pool.submit(async () => makeResult("t3")),
    ]);

    expect(results[0].status).toBe("failed");
    expect(results[1].status).toBe("done");
    expect(results[2].status).toBe("done");
  });

  it("drain returns all results", async () => {
    const pool = new ThreadPool(3);

    pool.submit(async () => makeResult("t1"));
    pool.submit(async () => makeResult("t2"));
    pool.submit(async () => makeResult("t3"));

    const results = await pool.drain();
    expect(results).toHaveLength(3);
  });

  it("drain returns immediately when pool is empty", async () => {
    const pool = new ThreadPool(5);
    const results = await pool.drain();
    expect(results).toEqual([]);
  });

  it("processes many tasks (50+)", async () => {
    const pool = new ThreadPool(5);

    for (let i = 0; i < 50; i++) {
      pool.submit(async () => makeResult(`t${i}`));
    }

    const results = await pool.drain();
    expect(results).toHaveLength(50);

    const ids = new Set(results.map((r) => r.threadId));
    expect(ids.size).toBe(50);
  });
});
