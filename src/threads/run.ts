import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { RUNS_DIR } from "../env.js";
import type { Run, ThreadResult } from "../types.js";

export function createRun(command: string): Run {
  const runId = `run_${Date.now()}_${randomId()}`;
  const run: Run = {
    runId,
    command,
    startedAt: new Date().toISOString(),
    status: "running",
    summary: { total: 0, done: 0, failed: 0, skipped: 0 },
    threads: [],
  };
  saveRun(run);
  return run;
}

export function addThreadResult(run: Run, result: ThreadResult): void {
  run.threads.push(result);
  if (result.status === "done") run.summary.done++;
  if (result.status === "failed") run.summary.failed++;
  if (result.status === "skipped") run.summary.skipped++;
  saveRun(run);
}

export function finalizeRun(run: Run): void {
  run.completedAt = new Date().toISOString();
  run.summary.total = run.threads.length;
  run.status =
    run.summary.failed === 0
      ? "completed"
      : run.summary.done === 0
        ? "partial"
        : "partial";
  if (run.summary.failed === 0) run.status = "completed";
  saveRun(run);
}

export function saveRun(run: Run): void {
  mkdirSync(RUNS_DIR, { recursive: true });
  writeFileSync(
    join(RUNS_DIR, `${run.runId}.json`),
    JSON.stringify(run, null, 2),
    "utf-8"
  );
}

export function loadRun(runId: string): Run | null {
  const path = join(RUNS_DIR, `${runId}.json`);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8")) as Run;
}

export function listRuns(): Run[] {
  if (!existsSync(RUNS_DIR)) return [];
  return readdirSync(RUNS_DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(RUNS_DIR, f), "utf-8")) as Run)
    .sort(
      (a, b) =>
        new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
    );
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 8);
}
