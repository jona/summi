import { loadCredentials, isTokenExpired } from "../auth/credentials.js";
import { DOCS_DIR } from "../env.js";
import { fetchBookmarks } from "../sources/x/fetch-bookmarks.js";
import { deleteBookmark } from "../sources/x/x-api.js";
import { ThreadPool } from "../threads/pool.js";
import { processWorkItem } from "../threads/thread.js";
import { createRun, addThreadResult, finalizeRun } from "../threads/run.js";
import { crawlUrl } from "../crawl/crawler.js";
import { analyzeContent } from "../llm/analyze.js";
import { bus } from "../events.js";

export async function ingest(
  source: string,
  resource: string,
  options: {
    limit?: number;
    since?: string;
    depth?: number;
    analyze?: boolean;
    retry?: number;
    concurrency?: number;
    dryRun?: boolean;
    force?: boolean;
    delete?: boolean;
  }
): Promise<void> {
  if (source !== "x") {
    throw new Error(`Unknown source: ${source}`);
  }

  if (resource !== "bookmarks") {
    throw new Error(`Unknown resource: ${resource}`);
  }

  const creds = loadCredentials();
  if (!creds || isTokenExpired(creds)) {
    throw new Error("Not logged in or token expired. Run `nvelop login`.");
  }

  const depth = options.depth ?? 0;
  const analyze = options.analyze ?? false;
  const retry = options.retry ?? 0;
  const concurrency = options.concurrency ?? 5;
  const dryRun = options.dryRun ?? false;
  const force = options.force ?? false;
  const shouldDelete = options.delete ?? false;

  const commandStr = buildCommandString(source, resource, options);
  const run = createRun(commandStr);

  bus.emit("ingest:fetching", { source, resource });

  const docs = await fetchBookmarks(creds.user_id, creds.access_token, {
    limit: options.limit,
    since: options.since,
  });

  bus.emit("ingest:fetched", { count: docs.length });

  if (docs.length === 0) {
    finalizeRun(run);
    bus.emit("output:message", { text: "Nothing to process.", style: "dim" });
    return;
  }

  const pool = new ThreadPool(concurrency);
  let completed = 0;

  const promises = docs.map((doc) =>
    pool.submit(async () => {
      const result = await processWorkItem(doc, {
        depth,
        analyze,
        dryRun,
        retry,
        force,
        basePath: DOCS_DIR,
        crawlFn: depth >= 1 ? crawlUrl : undefined,
        analyzeFn: analyze
          ? (content: string) => analyzeContent(content)
          : undefined,
        deleteFn: shouldDelete
          ? (tweetId: string) =>
              deleteBookmark(creds.user_id, tweetId, creds.access_token)
          : undefined,
      });

      addThreadResult(run, result);
      completed++;
      bus.emit("ingest:progress", {
        completed,
        total: docs.length,
        result,
      });

      return result;
    })
  );

  await Promise.all(promises);
  await pool.drain();

  finalizeRun(run);
  bus.emit("ingest:complete", { run, dryRun });
}

function buildCommandString(
  source: string,
  resource: string,
  options: Record<string, unknown>
): string {
  const parts = [`ingest ${source} ${resource}`];
  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined && value !== false) {
      if (value === true) {
        parts.push(`--${key}`);
      } else {
        parts.push(`--${key} ${value}`);
      }
    }
  }
  return parts.join(" ");
}
