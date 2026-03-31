import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../crawl/crawler.js", () => ({
  crawlUrl: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { crawl } from "../../../commands/crawl.js";
import { crawlUrl } from "../../../crawl/crawler.js";
import { bus } from "../../../events.js";

const mockedCrawlUrl = vi.mocked(crawlUrl);
const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("crawl", () => {
  it("crawls URL with default depth and emits json", async () => {
    const result = { url: "https://example.com", title: "Example", content: "Hello", links: [] };
    mockedCrawlUrl.mockResolvedValue(result);

    await crawl("https://example.com", {});

    expect(mockedCrawlUrl).toHaveBeenCalledWith("https://example.com", 1);
    expect(mockedEmit).toHaveBeenCalledWith("output:json", { data: result });
  });

  it("passes custom depth option", async () => {
    mockedCrawlUrl.mockResolvedValue({ url: "", title: "", content: "", links: [] });

    await crawl("https://example.com", { depth: 3 });

    expect(mockedCrawlUrl).toHaveBeenCalledWith("https://example.com", 3);
  });

  it("propagates crawl errors", async () => {
    mockedCrawlUrl.mockRejectedValue(new Error("Network failure"));

    await expect(crawl("https://bad.url", {})).rejects.toThrow("Network failure");
  });
});
