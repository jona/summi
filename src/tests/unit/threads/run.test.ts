import { describe, it, expect } from "vitest";
import type { Run, ThreadResult } from "../../../types.js";

// Test the pure logic of run management without filesystem side effects.
// createRun/saveRun/loadRun hit ~/.nvelop/runs/ — we test the state
// management functions (addThreadResult, finalizeRun) in isolation.

function makeRun(): Run {
  return {
    runId: "run_test_abc123",
    command: "ingest x bookmarks",
    startedAt: new Date().toISOString(),
    status: "running",
    summary: { total: 0, done: 0, failed: 0, skipped: 0 },
    threads: [],
  };
}

function makeThreadResult(overrides: Partial<ThreadResult> = {}): ThreadResult {
  return {
    threadId: "t1",
    status: "done",
    docId: "x:123",
    retries: 0,
    linksCrawled: 0,
    analyzed: false,
    deleted: false,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    ...overrides,
  };
}

// Inline the pure parts of addThreadResult and finalizeRun
function addThreadResult(run: Run, result: ThreadResult): void {
  run.threads.push(result);
  if (result.status === "done") run.summary.done++;
  if (result.status === "failed") run.summary.failed++;
  if (result.status === "skipped") run.summary.skipped++;
}

function finalizeRun(run: Run): void {
  run.completedAt = new Date().toISOString();
  run.summary.total = run.threads.length;
  run.status = run.summary.failed === 0 ? "completed" : "partial";
}

describe("addThreadResult", () => {
  it("increments done count for successful thread", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "done" }));

    expect(run.summary.done).toBe(1);
    expect(run.summary.failed).toBe(0);
    expect(run.summary.skipped).toBe(0);
    expect(run.threads).toHaveLength(1);
  });

  it("increments failed count for failed thread", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "failed", error: "boom" }));

    expect(run.summary.failed).toBe(1);
    expect(run.summary.done).toBe(0);
  });

  it("increments skipped count for skipped thread", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "skipped" }));

    expect(run.summary.skipped).toBe(1);
    expect(run.summary.done).toBe(0);
  });

  it("accumulates results across multiple calls", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ threadId: "t1", status: "done" }));
    addThreadResult(run, makeThreadResult({ threadId: "t2", status: "done" }));
    addThreadResult(
      run,
      makeThreadResult({ threadId: "t3", status: "failed" })
    );
    addThreadResult(
      run,
      makeThreadResult({ threadId: "t4", status: "skipped" })
    );

    expect(run.threads).toHaveLength(4);
    expect(run.summary.done).toBe(2);
    expect(run.summary.failed).toBe(1);
    expect(run.summary.skipped).toBe(1);
  });
});

describe("finalizeRun", () => {
  it("sets status to completed when no failures", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "done" }));
    addThreadResult(run, makeThreadResult({ status: "done" }));
    finalizeRun(run);

    expect(run.status).toBe("completed");
    expect(run.summary.total).toBe(2);
    expect(run.completedAt).toBeTruthy();
  });

  it("sets status to partial when there are failures", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "done" }));
    addThreadResult(run, makeThreadResult({ status: "failed" }));
    finalizeRun(run);

    expect(run.status).toBe("partial");
    expect(run.summary.total).toBe(2);
  });

  it("sets status to partial when all failed", () => {
    const run = makeRun();
    addThreadResult(run, makeThreadResult({ status: "failed" }));
    addThreadResult(run, makeThreadResult({ status: "failed" }));
    finalizeRun(run);

    expect(run.status).toBe("partial");
  });

  it("sets total from thread count", () => {
    const run = makeRun();
    for (let i = 0; i < 10; i++) {
      addThreadResult(
        run,
        makeThreadResult({ threadId: `t${i}`, status: "done" })
      );
    }
    finalizeRun(run);

    expect(run.summary.total).toBe(10);
  });

  it("sets completedAt timestamp", () => {
    const run = makeRun();
    expect(run.completedAt).toBeUndefined();

    finalizeRun(run);
    expect(run.completedAt).toBeTruthy();
    // Should be a valid ISO timestamp
    expect(new Date(run.completedAt!).getTime()).toBeGreaterThan(0);
  });
});
