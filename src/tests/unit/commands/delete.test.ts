import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Artifact } from "../../../types.js";
import type { StoredCredentials } from "../../../auth/credentials.js";

const validCreds: StoredCredentials = {
  access_token: "test-token",
  refresh_token: "test-refresh",
  expires_at: Date.now() + 3600000,
  username: "testuser",
  user_id: "user123",
};

// Mock credentials
vi.mock("../../../auth/credentials.js", () => ({
  loadCredentials: vi.fn(),
  isTokenExpired: vi.fn(() => false),
}));

// Mock fetchBookmarks (keep classifyTweet real via importOriginal on x-api)
vi.mock("../../../sources/x/fetch-bookmarks.js", () => ({
  fetchBookmarks: vi.fn(),
}));

// Mock deleteBookmark
vi.mock("../../../sources/x/x-api.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../sources/x/x-api.js")>();
  return {
    ...actual,
    deleteBookmark: vi.fn(),
  };
});

// Mock bus to capture events
vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { deleteXBookmarks } from "../../../commands/delete.js";
import { loadCredentials } from "../../../auth/credentials.js";
import { fetchBookmarks } from "../../../sources/x/fetch-bookmarks.js";
import { deleteBookmark } from "../../../sources/x/x-api.js";
import { bus } from "../../../events.js";

const mockedLoadCreds = vi.mocked(loadCredentials);
const mockedFetchBookmarks = vi.mocked(fetchBookmarks);
const mockedDeleteBookmark = vi.mocked(deleteBookmark);
const mockedEmit = vi.mocked(bus.emit);

function makeArtifact(index: number): Artifact {
  const tweetId = String(2035000000000000000n + BigInt(index));
  return {
    id: `x:${tweetId}`,
    sourceUrl: `https://x.com/testuser/status/${tweetId}`,
    sourceType: "x",
    resourceType: "bookmarks",
    title: `testuser: Test bookmark ${index}`,
    author: "testuser",
    createdAt: new Date(Date.now() - index * 3600000).toISOString(),
    capturedAt: new Date().toISOString(),
    content: `Test content for bookmark ${index}`,
    tags: ["x", "bookmarks"],
    outboundLinks: [],
    references: [],
    metadata: { tweetId },
  };
}

function makeArtifacts(count: number): Artifact[] {
  return Array.from({ length: count }, (_, i) => makeArtifact(i));
}

beforeEach(() => {
  mockedLoadCreds.mockReset();
  mockedFetchBookmarks.mockReset();
  mockedDeleteBookmark.mockReset();
  mockedEmit.mockReset();
  mockedLoadCreds.mockReturnValue(validCreds);
});

describe("deleteXBookmarks", () => {
  it("throws when not logged in", async () => {
    mockedLoadCreds.mockReturnValue(null);
    await expect(deleteXBookmarks({})).rejects.toThrow("Not logged in");
  });

  it("emits message and returns when no bookmarks found", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await deleteXBookmarks({});

    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: "No bookmarks found.",
      style: "dim",
    });
    expect(mockedDeleteBookmark).not.toHaveBeenCalled();
  });

  it("deletes all fetched bookmarks and emits correct events", async () => {
    const docs = makeArtifacts(3);
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedDeleteBookmark.mockResolvedValue(undefined);

    await deleteXBookmarks({});

    expect(mockedDeleteBookmark).toHaveBeenCalledTimes(3);
    expect(mockedEmit).toHaveBeenCalledWith("delete:start", {
      source: "x",
      resource: "bookmarks",
      count: 3,
    });
    expect(mockedEmit).toHaveBeenCalledWith("delete:complete", {
      deleted: 3,
      failed: 0,
      total: 3,
    });
  });

  it("passes correct userId, tweetId, and token to deleteBookmark", async () => {
    const docs = makeArtifacts(1);
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedDeleteBookmark.mockResolvedValue(undefined);

    await deleteXBookmarks({});

    const tweetId = (docs[0].metadata as { tweetId: string }).tweetId;
    expect(mockedDeleteBookmark).toHaveBeenCalledWith(
      "user123",
      tweetId,
      "test-token"
    );
  });

  it("counts failures without throwing", async () => {
    const docs = makeArtifacts(3);
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedDeleteBookmark
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("API rate limit"))
      .mockResolvedValueOnce(undefined);

    await deleteXBookmarks({});

    expect(mockedDeleteBookmark).toHaveBeenCalledTimes(3);
    expect(mockedEmit).toHaveBeenCalledWith("delete:complete", {
      deleted: 2,
      failed: 1,
      total: 3,
    });
  });

  it("emits delete:progress after each bookmark", async () => {
    const docs = makeArtifacts(2);
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedDeleteBookmark.mockResolvedValue(undefined);

    await deleteXBookmarks({});

    const progressCalls = mockedEmit.mock.calls.filter(
      ([event]) => event === "delete:progress"
    );
    expect(progressCalls).toHaveLength(2);
    expect(progressCalls[0][1]).toEqual({
      deleted: 1,
      failed: 0,
      total: 2,
      title: docs[0].title,
    });
    expect(progressCalls[1][1]).toEqual({
      deleted: 2,
      failed: 0,
      total: 2,
      title: docs[1].title,
    });
  });

  it("defaults to limit of 50", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await deleteXBookmarks({});

    expect(mockedFetchBookmarks).toHaveBeenCalledWith(
      "user123",
      "test-token",
      { limit: 50, since: undefined }
    );
  });

  it("caps limit at 50 even when higher value provided", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await deleteXBookmarks({ limit: 100 });

    expect(mockedFetchBookmarks).toHaveBeenCalledWith(
      "user123",
      "test-token",
      { limit: 50, since: undefined }
    );
  });

  it("respects limit below 50", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await deleteXBookmarks({ limit: 10 });

    expect(mockedFetchBookmarks).toHaveBeenCalledWith(
      "user123",
      "test-token",
      { limit: 10, since: undefined }
    );
  });

  it("passes since option through to fetchBookmarks", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await deleteXBookmarks({ since: "3d" });

    expect(mockedFetchBookmarks).toHaveBeenCalledWith(
      "user123",
      "test-token",
      { limit: 50, since: "3d" }
    );
  });

  it("handles all deletions failing", async () => {
    const docs = makeArtifacts(3);
    mockedFetchBookmarks.mockResolvedValue(docs);
    mockedDeleteBookmark.mockRejectedValue(new Error("API error"));

    await deleteXBookmarks({});

    expect(mockedEmit).toHaveBeenCalledWith("delete:complete", {
      deleted: 0,
      failed: 3,
      total: 3,
    });
  });
});
