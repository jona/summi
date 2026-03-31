import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Artifact } from "../../../types.js";

vi.mock("../../../auth/credentials.js", () => ({
  loadCredentials: vi.fn(),
  isTokenExpired: vi.fn(() => false),
}));

vi.mock("../../../sources/x/fetch-bookmarks.js", () => ({
  fetchBookmarks: vi.fn(),
}));

vi.mock("../../../sources/x/fetch-post.js", () => ({
  fetchPost: vi.fn(),
  parseTweetUrl: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { getXPost, getXBookmarks } from "../../../commands/get.js";
import { loadCredentials } from "../../../auth/credentials.js";
import { fetchBookmarks } from "../../../sources/x/fetch-bookmarks.js";
import { fetchPost, parseTweetUrl } from "../../../sources/x/fetch-post.js";
import { bus } from "../../../events.js";

const mockedLoadCreds = vi.mocked(loadCredentials);
const mockedFetchBookmarks = vi.mocked(fetchBookmarks);
const mockedFetchPost = vi.mocked(fetchPost);
const mockedParseTweetUrl = vi.mocked(parseTweetUrl);
const mockedEmit = vi.mocked(bus.emit);

const validCreds = {
  access_token: "tok",
  refresh_token: "ref",
  expires_at: Date.now() + 3600000,
  username: "alice",
  user_id: "u1",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockedLoadCreds.mockReturnValue(validCreds);
});

describe("getXPost", () => {
  it("throws when not logged in", async () => {
    mockedLoadCreds.mockReturnValue(null);
    await expect(getXPost("https://x.com/u/status/1")).rejects.toThrow("Not logged in");
  });

  it("parses URL, fetches post, and emits json", async () => {
    mockedParseTweetUrl.mockReturnValue("12345");
    const fakeDoc = { id: "x:12345" } as Artifact;
    mockedFetchPost.mockResolvedValue(fakeDoc);

    await getXPost("https://x.com/u/status/12345");

    expect(mockedParseTweetUrl).toHaveBeenCalledWith("https://x.com/u/status/12345");
    expect(mockedFetchPost).toHaveBeenCalledWith("12345", "tok");
    expect(mockedEmit).toHaveBeenCalledWith("output:json", { data: fakeDoc });
  });
});

describe("getXBookmarks", () => {
  it("throws when not logged in", async () => {
    mockedLoadCreds.mockReturnValue(null);
    await expect(getXBookmarks({})).rejects.toThrow("Not logged in");
  });

  it("fetches bookmarks and emits json", async () => {
    const fakeDocs = [{ id: "x:1" }, { id: "x:2" }] as Artifact[];
    mockedFetchBookmarks.mockResolvedValue(fakeDocs);

    await getXBookmarks({ limit: 10, since: "3d" });

    expect(mockedFetchBookmarks).toHaveBeenCalledWith("u1", "tok", {
      limit: 10,
      since: "3d",
    });
    expect(mockedEmit).toHaveBeenCalledWith("output:json", { data: fakeDocs });
  });

  it("passes empty options through", async () => {
    mockedFetchBookmarks.mockResolvedValue([]);

    await getXBookmarks({});

    expect(mockedFetchBookmarks).toHaveBeenCalledWith("u1", "tok", {
      limit: undefined,
      since: undefined,
    });
  });
});
