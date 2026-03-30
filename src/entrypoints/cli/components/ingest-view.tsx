import React, { useState, useEffect } from "react";
import { Text, Box } from "ink";
import Spinner from "ink-spinner";
import { bus } from "../../../events.js";
import type { ThreadResult, Run } from "../../../types.js";

type StepEntry = {
  name: string;
  detail?: string;
  status: "active" | "done";
};

type ThreadInfo = {
  threadId: string;
  title: string;
  steps: StepEntry[];
  status: "active" | "done" | "failed" | "skipped";
  error?: string;
};

interface IngestViewProps {
  source: string;
  resource: string;
}

export function IngestView({ source, resource }: IngestViewProps) {
  const [fetchedCount, setFetchedCount] = useState<number | null>(null);
  const [completed, setCompleted] = useState(0);
  const [threads, setThreads] = useState<Map<string, ThreadInfo>>(new Map());
  const [result, setResult] = useState<{ run: Run; dryRun: boolean } | null>(
    null
  );

  useEffect(() => {
    const onFetched = (p: { count: number }) => {
      setFetchedCount(p.count);
    };

    const onThreadStatus = (p: {
      threadId: string;
      docId: string;
      title: string;
      step: "crawling" | "storing" | "analyzing" | "deleting";
      detail?: string;
    }) => {
      setThreads((prev) => {
        const next = new Map(prev);
        const existing = next.get(p.threadId) ?? {
          threadId: p.threadId,
          title: p.title,
          steps: [],
          status: "active" as const,
        };

        // Mark previous active step as done
        const steps = existing.steps.map((s) =>
          s.status === "active" ? { ...s, status: "done" as const } : s
        );

        // Add new active step
        steps.push({
          name: p.step,
          detail: p.detail,
          status: "active" as const,
        });

        next.set(p.threadId, { ...existing, steps, status: "active" });
        return next;
      });
    };

    const onThreadDone = (p: {
      threadId: string;
      docId: string;
      title: string;
    }) => {
      setThreads((prev) => {
        const next = new Map(prev);
        const existing = next.get(p.threadId);
        if (!existing) return prev;

        const steps = existing.steps.map((s) =>
          s.status === "active" ? { ...s, status: "done" as const } : s
        );

        next.set(p.threadId, { ...existing, steps, status: "done" });
        return next;
      });
    };

    const onThreadSkipped = (p: {
      threadId: string;
      docId: string;
      title: string;
    }) => {
      setThreads((prev) => {
        const next = new Map(prev);
        next.set(p.threadId, {
          threadId: p.threadId,
          title: p.title,
          steps: [],
          status: "skipped",
        });
        return next;
      });
    };

    const onThreadFailed = (p: {
      threadId: string;
      docId: string;
      title: string;
      error: string;
    }) => {
      setThreads((prev) => {
        const next = new Map(prev);
        const existing = next.get(p.threadId);
        if (!existing) return prev;

        next.set(p.threadId, {
          ...existing,
          status: "failed",
          error: p.error,
        });
        return next;
      });
    };

    const onProgress = (p: {
      completed: number;
      total: number;
      result: ThreadResult;
    }) => {
      setCompleted(p.completed);
    };

    const onComplete = (p: { run: Run; dryRun: boolean }) => {
      setResult(p);
    };

    bus.on("ingest:fetched", onFetched);
    bus.on("thread:status", onThreadStatus);
    bus.on("thread:done", onThreadDone);
    bus.on("thread:skipped", onThreadSkipped);
    bus.on("thread:failed", onThreadFailed);
    bus.on("ingest:progress", onProgress);
    bus.on("ingest:complete", onComplete);

    return () => {
      bus.off("ingest:fetched", onFetched);
      bus.off("thread:status", onThreadStatus);
      bus.off("thread:done", onThreadDone);
      bus.off("thread:skipped", onThreadSkipped);
      bus.off("thread:failed", onThreadFailed);
      bus.off("ingest:progress", onProgress);
      bus.off("ingest:complete", onComplete);
    };
  }, []);

  const isFetching = fetchedCount === null;

  return (
    <Box flexDirection="column">
      {/* Fetching / Fetched header */}
      {isFetching ? (
        <Text>
          <Spinner type="dots" /> Fetching {source} {resource}...
        </Text>
      ) : (
        <Text color="green">
          {"\u2713"} Fetched {fetchedCount} bookmark(s)
        </Text>
      )}

      {/* Processing progress */}
      {fetchedCount !== null && fetchedCount > 0 && !result && (
        <Text>
          <Spinner type="dots" /> Processing {completed}/{fetchedCount}...
        </Text>
      )}

      {/* Thread sections */}
      {[...threads.values()].map((thread) => (
        <ThreadSection key={thread.threadId} thread={thread} />
      ))}

      {/* Completion summary */}
      {result && (
        <Box flexDirection="column" marginTop={1}>
          <Text color="green">
            {"\u2713"} Done: {result.run.summary.done} succeeded,{" "}
            {result.run.summary.failed} failed
            {result.run.summary.skipped > 0 && `, ${result.run.summary.skipped} skipped`}
          </Text>
          {result.dryRun && (
            <Text dimColor>(dry run {"\u2014"} no documents written)</Text>
          )}
          <Text dimColor>Run: {result.run.runId}</Text>
        </Box>
      )}
    </Box>
  );
}

function ThreadSection({ thread }: { thread: ThreadInfo }) {
  const clean = thread.title.replace(/\n/g, " ").trim();
  const label = clean.length > 60 ? clean.slice(0, 59) + "\u2026" : clean;

  return (
    <Box flexDirection="column" marginTop={1}>
      {/* Thread header — static, always visible */}
      <Text bold>{"\u25B8"} {label}</Text>

      {/* Completed and active steps */}
      {thread.steps.map((step, i) => (
        <Text key={i}>
          {"  "}
          {step.status === "done" ? (
            <Text color="green">{"\u2713"}</Text>
          ) : (
            <Spinner type="dots" />
          )}{" "}
          {step.name.charAt(0).toUpperCase() + step.name.slice(1)}
          {step.detail && <Text dimColor> ({step.detail})</Text>}
        </Text>
      ))}

      {/* Done indicator */}
      {thread.status === "done" && (
        <Text>
          {"  "}
          <Text color="green">{"\u2713"}</Text> Done
        </Text>
      )}

      {/* Skipped indicator */}
      {thread.status === "skipped" && (
        <Text dimColor>
          {"  "}{"\u2014"} Skipped (exists)
        </Text>
      )}

      {/* Error */}
      {thread.status === "failed" && thread.error && (
        <Text color="red">
          {"  "}{"\u2717"} {thread.error}
        </Text>
      )}
    </Box>
  );
}
