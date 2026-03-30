import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Artifact, ThreadResult, CrawlResult } from "../types.js";
import {
  writeDocument,
  writeKeywords,
  writeClassification,
  updateDocStatus,
} from "../store/store.js";
import { extractKeywords, extractClassification } from "../llm/analyze.js";
import { slugify } from "../store/slugify.js";
import { bus } from "../events.js";

export interface ThreadOptions {
  depth: number;
  analyze: boolean;
  dryRun: boolean;
  retry: number;
  force: boolean;
  basePath: string;
  crawlFn?: (url: string, depth: number) => Promise<CrawlResult>;
  analyzeFn?: (content: string) => Promise<string>;
  deleteFn?: (tweetId: string) => Promise<void>;
}

export async function processWorkItem(
  doc: Artifact,
  options: ThreadOptions
): Promise<ThreadResult> {
  const threadId = `t_${doc.id.split(":").pop()}`;
  const docId = doc.id.split(":").pop()!;
  const docPath = join(options.basePath, doc.sourceType, doc.resourceType, docId);
  const startedAt = new Date().toISOString();

  // Skip if document already exists and completed successfully (unless --force)
  const metaPath = join(docPath, "meta.json");
  if (!options.force && existsSync(metaPath)) {
    const meta = JSON.parse(readFileSync(metaPath, "utf-8"));
    if (meta.status === "done") {
      bus.emit("thread:skipped", { threadId, docId: doc.id, title: doc.title });

      return {
        threadId,
        status: "skipped",
        docId: doc.id,
        docPath,
        retries: 0,
        linksCrawled: 0,
        analyzed: false,
        deleted: false,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }
  }

  let attempts = 0;
  const maxAttempts = options.retry + 1;

  while (attempts < maxAttempts) {
    attempts++;
    try {
      let linksCrawled = 0;

      // Step 1: Crawl outbound links if depth >= 1
      if (
        options.depth >= 1 &&
        doc.outboundLinks.length > 0 &&
        options.crawlFn
      ) {
        const docId = doc.id.split(":").pop()!;
        const refsDir = join(
          options.basePath,
          doc.sourceType,
          doc.resourceType,
          docId,
          "refs"
        );

        if (!options.dryRun) {
          mkdirSync(refsDir, { recursive: true });
        }

        bus.emit("thread:status", {
          threadId,
          docId: doc.id,
          title: doc.title,
          step: "crawling",
          detail: `0/${doc.outboundLinks.length}`,
        });

        for (const url of doc.outboundLinks) {
          try {
            const crawled = await options.crawlFn(url, options.depth);
            linksCrawled++;

            bus.emit("thread:status", {
              threadId,
              docId: doc.id,
              title: doc.title,
              step: "crawling",
              detail: `${linksCrawled}/${doc.outboundLinks.length}`,
            });

            if (!options.dryRun) {
              const refFilename = slugify(url) + ".md";
              writeFileSync(
                join(refsDir, refFilename),
                crawled.content,
                "utf-8"
              );
            }

            doc.references.push({
              url: crawled.url,
              title: crawled.title,
              excerpt: crawled.content.slice(0, 500),
              depth: 1,
              crawledAt: new Date().toISOString(),
            });
          } catch {
            // Individual link crawl failure doesn't fail the thread
          }
        }
      }

      // Step 2: Write document
      bus.emit("thread:status", {
        threadId,
        docId: doc.id,
        title: doc.title,
        step: "storing",
      });

      let docPath: string | undefined;
      if (!options.dryRun) {
        docPath = writeDocument(doc, options.basePath);
      }

      // Step 3: Analyze if requested
      let analyzed = false;
      if (options.analyze && options.analyzeFn && !options.dryRun && docPath) {
        bus.emit("thread:status", {
          threadId,
          docId: doc.id,
          title: doc.title,
          step: "analyzing",
        });
        const analysis = await options.analyzeFn(doc.content);
        writeFileSync(join(docPath, "analysis.md"), analysis, "utf-8");
        writeKeywords(docPath, extractKeywords(analysis));
        writeClassification(docPath, extractClassification(analysis));
        analyzed = true;
      }

      if (docPath) updateDocStatus(docPath, "done");

      // Step 4: Delete bookmark from source if requested
      let deleted = false;
      if (options.deleteFn && !options.dryRun) {
        bus.emit("thread:status", {
          threadId,
          docId: doc.id,
          title: doc.title,
          step: "deleting",
        });
        try {
          const tweetId = doc.id.split(":").pop()!;
          await options.deleteFn(tweetId);
          deleted = true;
        } catch {
          // Delete failure doesn't fail the thread — doc is already stored
        }
      }

      bus.emit("thread:done", { threadId, docId: doc.id, title: doc.title });

      return {
        threadId,
        status: "done",
        docId: doc.id,
        docPath,
        retries: attempts - 1,
        linksCrawled,
        analyzed,
        deleted,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    } catch (err) {
      if (attempts >= maxAttempts) {
        const errorMsg = err instanceof Error ? err.message : String(err);

        if (existsSync(join(docPath, "meta.json"))) {
          updateDocStatus(docPath, "failed");
        }

        bus.emit("thread:failed", { threadId, docId: doc.id, title: doc.title, error: errorMsg });

        return {
          threadId,
          status: "failed",
          docId: doc.id,
          error: errorMsg,
          retries: attempts - 1,
          linksCrawled: 0,
          analyzed: false,
          deleted: false,
          startedAt,
          failedAt: new Date().toISOString(),
        };
      }
    }
  }

  // Should never reach here, but TypeScript needs it
  bus.emit("thread:failed", { threadId, docId: doc.id, title: doc.title, error: "Unexpected thread exit" });

  return {
    threadId,
    status: "failed",
    docId: doc.id,
    error: "Unexpected thread exit",
    retries: attempts,
    linksCrawled: 0,
    analyzed: false,
    deleted: false,
    startedAt,
    failedAt: new Date().toISOString(),
  };
}
