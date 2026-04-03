#!/usr/bin/env node
import { loadSecrets } from "../../env.js";
loadSecrets();
import React from "react";
import { render } from "ink";
import { Command } from "commander";
import { VERSION } from "../../env.js";
import { bus } from "../../events.js";
import type { Run } from "../../types.js";
import { App } from "./app.js";
import { formatTable } from "./format-table.js";
import { login } from "../../commands/login.js";
import { logout } from "../../commands/logout.js";
import { getXPost, getXBookmarks } from "../../commands/get.js";
import { storeDocument } from "../../commands/store-cmd.js";
import { ingest } from "../../commands/ingest.js";
import { list } from "../../commands/list.js";
import { show } from "../../commands/show.js";
import { runs } from "../../commands/runs.js";
import { analyze } from "../../commands/analyze.js";
import { crawl } from "../../commands/crawl.js";
import { exportDocs } from "../../commands/export.js";
import { init } from "../../commands/init.js";
import { deleteXBookmarks } from "../../commands/delete.js";

const program = new Command();

program
  .name("nvelop")
  .description("Knowledge extraction CLI — ingest, analyze, and export content")
  .version(VERSION);

// --- Setup ---

program
  .command("init")
  .description("Create ~/.nvelop/config.json with default settings")
  .action(wrap(init));

// --- Auth ---

program
  .command("login")
  .description("Authenticate with X via OAuth 2.0")
  .action(wrap(login));

program
  .command("logout")
  .description("Remove stored credentials")
  .action(wrap(logout));

// --- Primitives ---

const get = program.command("get").description("Fetch data from a source");

const getX = get.command("x").description("Fetch from X");

getX
  .command("post <url>")
  .description("Fetch a single post by URL")
  .action(wrap((url: string) => getXPost(url)));

getX
  .command("bookmarks")
  .description("Fetch your bookmarks")
  .option("--limit <n>", "Max bookmarks to fetch", parseInt)
  .option("--since <duration>", "Only bookmarks after duration (e.g. 3d, 12h)")
  .action(wrap((opts) => getXBookmarks(opts)));

program
  .command("store")
  .description("Write an Artifact (JSON from stdin) to ~/.nvelop/docs/")
  .option("--input <file>", "Read from file instead of stdin")
  .action(wrap((opts) => storeDocument(opts)));

program
  .command("analyze <filepath>")
  .description("Run LLM analysis on a markdown file")
  .option("--provider <name>", "LLM provider (anthropic, openai)")
  .option("--model <model>", "Model to use")
  .option("--prompt-file <path>", "Custom prompt file")
  .action(wrap((filepath: string, opts) => analyze(filepath, opts)));

program
  .command("crawl <url>")
  .description("Extract content from a URL via agent-browser")
  .option("--depth <n>", "Crawl depth (default: 1)", parseInt)
  .action(wrap((url: string, opts) => crawl(url, opts)));

program
  .command("export <exporter>")
  .description("Export documents to a knowledge base (json, obsidian, notion)")
  .option("--vault <path>", "Obsidian vault path")
  .option("--folder <name>", "Subfolder in vault (default: nvelop)")
  .option("--token <token>", "Notion integration token")
  .option("--database <id>", "Notion database ID")
  .option("--output <file>", "Output file (json exporter)")
  .action(wrap((exporter: string, opts) => exportDocs(exporter, opts)));

// --- Orchestrators ---

program
  .command("ingest <source> <resource>")
  .description("Ingest content from a source (e.g. nvelop ingest x bookmarks)")
  .option("--limit <n>", "Max items to fetch", parseInt)
  .option("--since <duration>", "Only items after duration (e.g. 3d)")
  .option(
    "--depth <n>",
    "Crawl depth for external links (default: 0)",
    parseInt
  )
  .option("--analyze", "Run LLM analysis on each document")
  .option("--retry <n>", "Retry failed threads N times (default: 0)", parseInt)
  .option("--concurrency <n>", "Max concurrent threads (default: 5)", parseInt)
  .option("--dry-run", "Preview without writing")
  .option("--force", "Re-process documents that already exist")
  .option("--delete", "Delete bookmarks from X after processing")
  .action(
    wrap((source: string, resource: string, opts) =>
      ingest(source, resource, {
        limit: opts.limit,
        since: opts.since,
        depth: opts.depth,
        analyze: opts.analyze,
        retry: opts.retry,
        concurrency: opts.concurrency,
        dryRun: opts.dryRun,
        force: opts.force,
        delete: opts.delete,
      })
    )
  );

// --- Destructive ---

const del = program.command("delete").description("Delete data from a source");
const delX = del.command("x").description("Delete from X");
delX
  .command("bookmarks")
  .description("Delete bookmarks from X (max 50)")
  .option("--limit <n>", "Max bookmarks to delete (max 50)", parseInt)
  .option("--since <duration>", "Only bookmarks after duration (e.g. 3d)")
  .action(wrap((opts) => deleteXBookmarks(opts)));

// --- Utilities ---

program
  .command("list")
  .description("List all documents in ~/.nvelop/docs/")
  .action(wrap(list));

program
  .command("show <path>")
  .description("Print a document (e.g. nvelop show x/bookmarks/123)")
  .option("--meta", "Print meta.json")
  .option("--analysis", "Print analysis.md")
  .option("--refs", "Print refs/")
  .action(wrap((path: string, opts) => show(path, opts)));

program
  .command("runs [runId]")
  .description("List runs or show run details")
  .action(wrap((runId?: string) => runs(runId)));

program.parse();

// --- Lifecycle ---

function mountPlain(): () => void {
  const handlers = {
    "output:json": (p: { data: unknown }) =>
      process.stdout.write(JSON.stringify(p.data, null, 2) + "\n"),
    "output:text": (p: { text: string }) => process.stdout.write(p.text + "\n"),
    "output:table": (p: {
      headers: string[];
      rows: string[][];
      footer?: string;
    }) => {
      for (const line of formatTable(p)) {
        process.stdout.write(line + "\n");
      }
    },
    "output:message": (p: { text: string }) =>
      process.stdout.write(p.text + "\n"),
    error: (p: { message: string }) => process.stderr.write(p.message + "\n"),
    "ingest:fetching": (p: { source: string; resource: string }) =>
      process.stderr.write(`Fetching ${p.source} ${p.resource}...\n`),
    "ingest:fetched": (p: { count: number }) =>
      process.stderr.write(`Fetched ${p.count} bookmark(s)\n`),
    "ingest:complete": (p: { run: Run; dryRun: boolean }) => {
      const parts = [
        `${p.run.summary.done} succeeded`,
        `${p.run.summary.failed} failed`,
      ];
      if (p.run.summary.skipped > 0)
        parts.push(`${p.run.summary.skipped} skipped`);
      process.stderr.write(`Done: ${parts.join(", ")}\n`);
      if (p.dryRun) process.stderr.write("(dry run — no documents written)\n");
      process.stderr.write(`Run: ${p.run.runId}\n`);
    },
    "delete:start": (p: { source: string; resource: string; count: number }) =>
      process.stderr.write(
        `Deleting ${p.count} ${p.resource} from ${p.source}...\n`
      ),
    "delete:progress": (p: {
      deleted: number;
      failed: number;
      total: number;
      title: string;
    }) =>
      process.stderr.write(
        `  ${p.title}: ${p.deleted + p.failed}/${p.total} (${p.failed} failed)\n`
      ),
    "delete:complete": (p: {
      deleted: number;
      failed: number;
      total: number;
    }) =>
      process.stderr.write(`Done: ${p.deleted} deleted, ${p.failed} failed\n`),
    "thread:status": (p: {
      threadId: string;
      title: string;
      step: string;
      detail?: string;
    }) =>
      process.stderr.write(
        `  [${p.threadId}] ${p.title}: ${p.step}${p.detail ? ` ${p.detail}` : ""}\n`
      ),
    "thread:done": (p: { threadId: string; title: string }) =>
      process.stderr.write(`  [${p.threadId}] ${p.title}: done\n`),
    "thread:skipped": (p: { threadId: string; title: string }) =>
      process.stderr.write(`  [${p.threadId}] ${p.title}: skipped (exists)\n`),
    "thread:failed": (p: { threadId: string; title: string; error: string }) =>
      process.stderr.write(
        `  [${p.threadId}] ${p.title}: failed - ${p.error}\n`
      ),
    "auth:start": () => process.stderr.write("Authenticating...\n"),
    "auth:browser-opening": (p: { url: string }) =>
      process.stderr.write(`Opening browser: ${p.url}\n`),
    "auth:waiting": () =>
      process.stderr.write("Waiting for authorization...\n"),
    "auth:exchanging": () =>
      process.stderr.write("Exchanging code for tokens...\n"),
    "auth:success": (p: { username: string; expiresInMinutes: number }) =>
      process.stderr.write(
        `Logged in as @${p.username} (expires in ${p.expiresInMinutes} minutes)\n`
      ),
    "auth:already-logged-in": (p: { username: string }) =>
      process.stderr.write(`Already logged in as @${p.username}\n`),
  } as const;

  for (const [event, handler] of Object.entries(handlers)) {
    bus.on(event as keyof typeof handlers, handler as any);
  }

  return () => {
    for (const [event, handler] of Object.entries(handlers)) {
      bus.off(event as keyof typeof handlers, handler as any);
    }
  };
}

function wrap(fn: (...args: any[]) => Promise<void>) {
  return (...args: any[]) => {
    if (process.stdout.isTTY) {
      const run = () => fn(...args);
      const instance = render(React.createElement(App, { run }));
      const onDone = () => {
        bus.off("done", onDone);
        setTimeout(() => instance.unmount(), 32);
      };
      bus.on("done", onDone);
    } else {
      const cleanup = mountPlain();
      fn(...args)
        .then(() => {
          bus.emit("done", { exitCode: 0 });
        })
        .catch((err: unknown) => {
          bus.emit("error", {
            message: err instanceof Error ? err.message : String(err),
          });
          bus.emit("done", { exitCode: 1 });
        })
        .finally(() => {
          cleanup();
        });
    }
  };
}
