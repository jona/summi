import { describe, it, expect, vi, beforeEach } from "vitest";
import { makePaginatedResponses, makeTweet, makeBookmarksPage } from "../../../../sources/x/fixtures.js";
import type { XApiResponse } from "../../../../sources/x/x-api.js";

// Mock fetchBookmarksPage so we never hit the real API
vi.mock("../../../../sources/x/x-api.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../../sources/x/x-api.js")>();
  return {
    ...actual,
    fetchBookmarksPage: vi.fn(),
  };
});

import { fetchBookmarks } from "../../../../sources/x/fetch-bookmarks.js";
import { fetchBookmarksPage } from "../../../../sources/x/x-api.js";

const mockedFetchPage = vi.mocked(fetchBookmarksPage);

beforeEach(() => {
  mockedFetchPage.mockReset();
});

describe("fetchBookmarks pagination", () => {
  it("fetches a single page when all results fit", async () => {
    const pages = makePaginatedResponses(5, 100);
    mockedFetchPage.mockResolvedValueOnce(pages[0]);

    const docs = await fetchBookmarks("user123", "token123", { limit: 100 });

    expect(docs).toHaveLength(5);
    expect(mockedFetchPage).toHaveBeenCalledTimes(1);
  });

  it("follows next_token across 3 pages", async () => {
    const pages = makePaginatedResponses(250, 100);
    // 3 pages: 100, 100, 50
    expect(pages).toHaveLength(3);

    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    const docs = await fetchBookmarks("user123", "token123");

    expect(docs).toHaveLength(250);
    expect(mockedFetchPage).toHaveBeenCalledTimes(3);

    // First call: no pagination token
    expect(mockedFetchPage.mock.calls[0][2]).toEqual({
      maxResults: 100,
      paginationToken: undefined,
    });
    // Second call: uses token from first response
    expect(mockedFetchPage.mock.calls[1][2]).toEqual({
      maxResults: 100,
      paginationToken: "cursor_page_1",
    });
    // Third call: uses token from second response
    expect(mockedFetchPage.mock.calls[2][2]).toEqual({
      maxResults: 100,
      paginationToken: "cursor_page_2",
    });
  });

  it("stops at limit even when more pages exist", async () => {
    const pages = makePaginatedResponses(300, 100);
    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    const docs = await fetchBookmarks("user123", "token123", { limit: 150 });

    expect(docs).toHaveLength(150);
    // Should have fetched 2 pages: 100 from first, 50 from second
    expect(mockedFetchPage).toHaveBeenCalledTimes(2);
    // Second call requests only 50 (150 - 100 remaining)
    expect(mockedFetchPage.mock.calls[1][2]?.maxResults).toBe(50);
  });

  it("handles 5 pages (500 bookmarks) without issues", async () => {
    const pages = makePaginatedResponses(500, 100);
    expect(pages).toHaveLength(5);

    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    const docs = await fetchBookmarks("user123", "token123");

    expect(docs).toHaveLength(500);
    expect(mockedFetchPage).toHaveBeenCalledTimes(5);

    // Verify all docs have unique IDs
    const ids = new Set(docs.map((d) => d.id));
    expect(ids.size).toBe(500);
  });

  it("handles empty response gracefully", async () => {
    mockedFetchPage.mockResolvedValueOnce({
      data: [],
      meta: { result_count: 0 },
    });

    const docs = await fetchBookmarks("user123", "token123");

    expect(docs).toHaveLength(0);
    expect(mockedFetchPage).toHaveBeenCalledTimes(1);
  });

  it("handles response with no data field", async () => {
    mockedFetchPage.mockResolvedValueOnce({
      meta: { result_count: 0 },
    });

    const docs = await fetchBookmarks("user123", "token123");

    expect(docs).toHaveLength(0);
  });

  it("correctly classifies tweets across all pages", async () => {
    const pages = makePaginatedResponses(200, 100);
    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    const docs = await fetchBookmarks("user123", "token123");

    // Every doc should have proper Artifact shape
    for (const doc of docs) {
      expect(doc.id).toMatch(/^x:\d+$/);
      expect(doc.sourceType).toBe("x");
      expect(doc.resourceType).toBe("bookmarks");
      expect(doc.title).toBeTruthy();
      expect(doc.content).toBeTruthy();
      expect(doc.tags).toContain("x");
      expect(doc.tags).toContain("bookmarks");
    }
  });

  it("applies since filter across paginated results", async () => {
    // Create tweets spread across time: each tweet is 1 hour older
    const pages = makePaginatedResponses(200, 100);
    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    // Only get bookmarks from last 24 hours — should exclude tweets older than 24h
    const docs = await fetchBookmarks("user123", "token123", { since: "24h" });

    // All returned docs should be within the last 24 hours (1s tolerance for test timing)
    const cutoff = Date.now() - 24 * 3600000 - 1000;
    for (const doc of docs) {
      if (doc.createdAt) {
        expect(new Date(doc.createdAt).getTime()).toBeGreaterThanOrEqual(cutoff);
      }
    }
    // Should be fewer than 200 since some are older
    expect(docs.length).toBeLessThan(200);
    expect(docs.length).toBeGreaterThan(0);
  });

  it("handles limit smaller than a single page size", async () => {
    const pages = makePaginatedResponses(100, 100);
    mockedFetchPage.mockResolvedValueOnce(pages[0]);

    const docs = await fetchBookmarks("user123", "token123", { limit: 10 });

    expect(docs).toHaveLength(10);
    expect(mockedFetchPage).toHaveBeenCalledTimes(1);
    // Should only request 10
    expect(mockedFetchPage.mock.calls[0][2]?.maxResults).toBe(10);
  });

  it("preserves author info across pagination boundaries", async () => {
    const pages = makePaginatedResponses(200, 100);
    for (const page of pages) {
      mockedFetchPage.mockResolvedValueOnce(page);
    }

    const docs = await fetchBookmarks("user123", "token123");

    // Every doc should have an author (not "unknown")
    for (const doc of docs) {
      expect(doc.author).toBeTruthy();
      expect(doc.author).not.toBe("unknown");
    }
  });
});
