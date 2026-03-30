import { listRuns, loadRun } from "../threads/run.js";
import { bus } from "../events.js";

export async function runs(runId?: string): Promise<void> {
  if (runId) {
    const run = loadRun(runId);
    if (!run) {
      throw new Error(`Run not found: ${runId}`);
    }
    bus.emit("output:json", { data: run });
    return;
  }

  const allRuns = listRuns();
  if (allRuns.length === 0) {
    bus.emit("output:message", { text: "No runs found.", style: "dim" });
    return;
  }

  const headers = ["ID", "COMMAND", "STATUS", "DONE", "FAILED", "DATE"];
  const rows = allRuns.map((run) => {
    const date = new Date(run.startedAt).toISOString().slice(0, 16);
    return [
      run.runId,
      run.command,
      run.status,
      String(run.summary.done),
      String(run.summary.failed),
      date,
    ];
  });

  bus.emit("output:table", {
    headers,
    rows,
    footer: `${allRuns.length} run(s)`,
  });
}
