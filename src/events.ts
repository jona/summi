import { EventEmitter } from "node:events";
import type { ThreadResult, Run } from "./types.js";

export type Events = {
  // Ingest (stateful flow)
  "ingest:fetching": { source: string; resource: string };
  "ingest:fetched": { count: number };
  "ingest:progress": { completed: number; total: number; result: ThreadResult };
  "ingest:complete": { run: Run; dryRun: boolean };

  // Thread lifecycle (per-thread granularity)
  "thread:status": {
    threadId: string;
    docId: string;
    title: string;
    step: "crawling" | "storing" | "analyzing" | "deleting";
    detail?: string;
  };
  "thread:done": { threadId: string; docId: string; title: string };
  "thread:skipped": { threadId: string; docId: string; title: string };
  "thread:failed": { threadId: string; docId: string; title: string; error: string };

  // Auth (multi-step flow)
  "auth:start": {};
  "auth:already-logged-in": { username: string };
  "auth:browser-opening": { url: string };
  "auth:waiting": {};
  "auth:code-received": {};
  "auth:exchanging": {};
  "auth:success": { username: string; expiresInMinutes: number };
  "auth:logout": { username: string };
  "auth:not-logged-in": {};

  // Export (progress flow)
  "export:start": { exporter: string; count: number };
  "export:item": {
    status: "exported" | "skipped";
    title: string;
    reason?: string;
  };
  "export:complete": { exporter: string; exported: number; skipped: number };

  // Analyze (spinner flow)
  "analyze:start": { filepath: string };
  "analyze:complete": { outputPath: string };

  // Delete (bulk delete flow)
  "delete:start": { source: string; resource: string; count: number };
  "delete:progress": { deleted: number; failed: number; total: number; title: string };
  "delete:complete": { deleted: number; failed: number; total: number };

  // Simple output (one-shot)
  "output:json": { data: unknown };
  "output:text": { text: string };
  "output:table": { headers: string[]; rows: string[][]; footer?: string };
  "output:message": { text: string; style?: "success" | "warning" | "dim" };

  // Lifecycle
  error: { message: string };
  done: { exitCode: number };
};

export type EventName = keyof Events;

class TypedEventBus {
  private emitter = new EventEmitter();

  emit<K extends EventName>(event: K, payload: Events[K]): void {
    this.emitter.emit(event, payload);
  }

  on<K extends EventName>(
    event: K,
    handler: (payload: Events[K]) => void
  ): void {
    this.emitter.on(event, handler as (...args: unknown[]) => void);
  }

  off<K extends EventName>(
    event: K,
    handler: (payload: Events[K]) => void
  ): void {
    this.emitter.off(event, handler as (...args: unknown[]) => void);
  }

  removeAllListeners(): void {
    this.emitter.removeAllListeners();
  }
}

export const bus = new TypedEventBus();
