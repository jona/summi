import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Artifact, ThreadResult } from "../../../types.js";

vi.mock("../../../auth/credentials.js", () => ({
  loadCredentials: vi.fn(),
  isTokenExpired: vi.fn(() => false),
}));

vi.mock("../../../sources/x/fetch-bookmarks.js", () => ({
  fetchBookmarks: vi.fn(),
}));

vi.mock("../../../sources/x/x-api.js", () => ({
  deleteBookmark: vi.fn(),
}));

vi.mock("../../../threads/pool.js", () => {
  class MockThreadPool {
    submit(fn: () => Promise<unknown>) {
      return fn();
    }
    async drain() {}
  }
  return { ThreadPool: MockThreadPool };
});

vi.mock("../../../threads/thread.js", () => ({
  processWorkItem: vi.fn(),
}));

vi.mock("../../../threads/run.js", () => ({
  createRun: vi.fn(() => ({
    runId: "run_test",
    command: "",
    startedAt: new Date().toISOString(),
    status: "running",
    summary: { total: 0, done: 0, failed: 0, skipped: 0 },
    threads: [],
  })),
  addThreadResult: vi.fn(),
  finalizeRun: vi.fn(),
}));

vi.mock("../../../crawl/crawler.js", () => ({
  crawlUrl: vi.fn(),
}));

vi.mock("../../../llm/analyze.js", () => ({
  analyzeContent: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

vi.mock("../../../env.js", () => ({
  DOCS_DIR: "/tmp/nvelop-docs",
}));

import { ingest } from "../../../commands/ingest.js";
import { loadCredentials } from "../../../auth/credentials.js";
import { fetchBookmarks } from "../../../sources/x/fetch-bookmarks.js";
import { processWorkItem } from "../../../threads/thread.js";
import {
  createRun,
  addThreadResult,
  finalizeRun,
} from "../../../threads/run.js";
import { bus } from "../../../events.js";

const mockedLoadCreds = vi.mocked(loadCredentials);
const mockedFetchBookmarks = vi.mocked(fetchBookmarks);
const mockedProcessWork = vi.mocked(processWorkItem);
const mockedEmit = vi.mocked(bus.emit);

const validCreds = {
  access_token: "tok",
  refresh_token: "ref",
  expires_at: Date.now() + 3600000,
  username: "alice",
  user_id: "u1",
};

function makeArtifact(i: number): Artifact {
  return {
    id: `x:${i}`,
    sourceUrl: `https://x.com/u/status/${i}`,
    sourceType: "x",
    resourceType: "bookmarks",
    title: `Post ${i}`,
    content: `Content ${i}`,
    capturedAt: new Date().toISOString(),
    tags: ["x", "bookmarks"],
    outboundLinks: [],
    references: [],
    metadata: { tweetId: String(i) },
  };
}

function makeThreadResult(i: number): ThreadResult {
  return {
    threadId: `t_${i}`,
    status: "done",
    docId: `x:${i}`,
    retries: 0,
    linksCrawled: 0,
    analyzed: false,
    deleted: false,
    startedAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockedLoadCreds.mockReturnValue(validCreds);
});

describe("ingest", () => {
  it("throws for unknown source", async () => {
    await expect(ingest("github", "stars", {})).rejects.toThrow(
      "Unknown source: github"
    );
  });

  it("throws for unknown resource", async () => {
    await expect(ingest("x", "likes", {})).rejects.toThrow(
      "Unknown resource: likes"
    );
  });

  it("throws when not logged in", async () => {
    mockedLoadCreds.mockReturnValue(null);
    await expect(ingest("x", "bookmarks", {})).rejects.toThrow("Not logged in");
  });

  it("emits message and returns when no bookmarks found", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await ingest("x", "bookmarks", {});

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "Nothing to process.",
      style: "dim",
    });
    expect(finalizeRun).toHaveBeenCalled();
  });

  it("processes each bookmark through thread pool", async () => {
    const docs = [makeArtifact(1), makeArtifact(2)];
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedProcessWork
      .mockResolvedValueOnce(makeThreadResult(1))
      .mockResolvedValueOnce(makeThreadResult(2));

    await ingest("x", "bookmarks", {});

    expect(mockedProcessWork).toHaveBeenCalledTimes(2);
    expect(addThreadResult).toHaveBeenCalledTimes(2);
    expect(finalizeRun).toHaveBeenCalled();
  });

  it("emits fetching and fetched events", async () => {
    mockedFetchBookmarks.mockResolvedValue([makeArtifact(1)]);
    mockedProcessWork.mockResolvedValue(makeThreadResult(1));

    await ingest("x", "bookmarks", {});

    expect(mockedEmit).toHaveBeenCalledWith("ingest:fetching", {
      source: "x",
      resource: "bookmarks",
    });
    expect(mockedEmit).toHaveBeenCalledWith("ingest:fetched", { count: 1 });
  });

  it("emits progress and complete events", async () => {
    mockedFetchBookmarks.mockResolvedValue([makeArtifact(1)]);
    mockedProcessWork.mockResolvedValue(makeThreadResult(1));

    await ingest("x", "bookmarks", {});

    const progressCall = mockedEmit.mock.calls.find(
      ([e]) => e === "ingest:progress"
    );
    expect(progressCall).toBeDefined();
    expect(progressCall![1]).toEqual(
      expect.objectContaining({ completed: 1, total: 1 })
    );

    const completeCall = mockedEmit.mock.calls.find(
      ([e]) => e === "ingest:complete"
    );
    expect(completeCall).toBeDefined();
  });

  it("passes options through to fetchBookmarks", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await ingest("x", "bookmarks", { limit: 10, since: "3d" });

    expect(mockedFetchBookmarks).toHaveBeenCalledWith("u1", "tok", {
      limit: 10,
      since: "3d",
    });
  });

  it("passes depth and analyze options to processWorkItem", async () => {
    mockedFetchBookmarks.mockResolvedValue([makeArtifact(1)]);
    mockedProcessWork.mockResolvedValue(makeThreadResult(1));

    await ingest("x", "bookmarks", { depth: 2, analyze: true });

    const callOpts = mockedProcessWork.mock.calls[0][1];
    expect(callOpts.depth).toBe(2);
    expect(callOpts.analyze).toBe(true);
    expect(callOpts.crawlFn).toBeDefined();
    expect(callOpts.analyzeFn).toBeDefined();
  });

  it("does not pass crawlFn or analyzeFn when not requested", async () => {
    mockedFetchBookmarks.mockResolvedValue([makeArtifact(1)]);
    mockedProcessWork.mockResolvedValue(makeThreadResult(1));

    await ingest("x", "bookmarks", {});

    const callOpts = mockedProcessWork.mock.calls[0][1];
    expect(callOpts.depth).toBe(0);
    expect(callOpts.analyze).toBe(false);
    expect(callOpts.crawlFn).toBeUndefined();
    expect(callOpts.analyzeFn).toBeUndefined();
  });

  it("passes deleteFn when --delete is set", async () => {
    mockedFetchBookmarks.mockResolvedValue([makeArtifact(1)]);
    mockedProcessWork.mockResolvedValue(makeThreadResult(1));

    await ingest("x", "bookmarks", { delete: true });

    const callOpts = mockedProcessWork.mock.calls[0][1];
    expect(callOpts.deleteFn).toBeDefined();
  });
});
