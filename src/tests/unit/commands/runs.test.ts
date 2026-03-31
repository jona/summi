import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Run } from "../../../types.js";

vi.mock("../../../threads/run.js", () => ({
  listRuns: vi.fn(),
  loadRun: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { runs } from "../../../commands/runs.js";
import { listRuns, loadRun } from "../../../threads/run.js";
import { bus } from "../../../events.js";

const mockedListRuns = vi.mocked(listRuns);
const mockedLoadRun = vi.mocked(loadRun);
const mockedEmit = vi.mocked(bus.emit);

function makeRun(overrides: Partial<Run> = {}): Run {
  return {
    runId: "run_123_abc",
    command: "ingest x bookmarks",
    startedAt: "2026-03-20T12:00:00.000Z",
    status: "completed",
    summary: { total: 5, done: 5, failed: 0, skipped: 0 },
    threads: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("runs", () => {
  it("emits dim message when no runs exist", async () => {
    mockedListRuns.mockReturnValue([]);

    await runs();

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "No runs found.",
      style: "dim",
    });
  });

  it("emits table with correct headers and rows", async () => {
    mockedListRuns.mockReturnValue([makeRun()]);

    await runs();

    expect(mockedEmit).toHaveBeenCalledWith("output:table", {
      headers: ["ID", "COMMAND", "STATUS", "DONE", "FAILED", "DATE"],
      rows: [
        ["run_123_abc", "ingest x bookmarks", "completed", "5", "0", "2026-03-20T12:00"],
      ],
      footer: "1 run(s)",
    });
  });

  it("shows run details as JSON when runId provided", async () => {
    const run = makeRun({ runId: "run_456_def" });
    mockedLoadRun.mockReturnValue(run);

    await runs("run_456_def");

    expect(mockedLoadRun).toHaveBeenCalledWith("run_456_def");
    expect(mockedEmit).toHaveBeenCalledWith("output:json", { data: run });
  });

  it("throws when run not found by ID", async () => {
    mockedLoadRun.mockReturnValue(null);

    await expect(runs("nonexistent")).rejects.toThrow("Run not found: nonexistent");
  });

  it("lists multiple runs with correct footer", async () => {
    mockedListRuns.mockReturnValue([
      makeRun({ runId: "run_1" }),
      makeRun({ runId: "run_2" }),
      makeRun({ runId: "run_3" }),
    ]);

    await runs();

    const call = mockedEmit.mock.calls.find(([e]) => e === "output:table");
    expect(call).toBeDefined();
    const payload = call![1] as { rows: string[][]; footer: string };
    expect(payload.rows).toHaveLength(3);
    expect(payload.footer).toBe("3 run(s)");
  });
});
