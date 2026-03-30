import { describe, it, expect } from "vitest";
import {
  isValidCrawlTarget,
  normalizeUrl,
} from "../../../crawl/link-resolver.js";

describe("isValidCrawlTarget", () => {
  it("accepts a normal https URL", () => {
    expect(isValidCrawlTarget("https://example.com/article")).toBe(true);
  });

  it("accepts http URLs", () => {
    expect(isValidCrawlTarget("http://blog.example.com")).toBe(true);
  });

  it("rejects invalid URLs", () => {
    expect(isValidCrawlTarget("not-a-url")).toBe(false);
  });

  it("rejects empty string", () => {
    expect(isValidCrawlTarget("")).toBe(false);
  });

  it("rejects x.com URLs", () => {
    expect(isValidCrawlTarget("https://x.com/user/status/123")).toBe(false);
  });

  it("rejects twitter.com URLs", () => {
    expect(isValidCrawlTarget("https://twitter.com/user/status/123")).toBe(false);
  });

  it("rejects t.co URLs", () => {
    expect(isValidCrawlTarget("https://t.co/abc123")).toBe(false);
  });

  it("rejects pic.x.com URLs", () => {
    expect(isValidCrawlTarget("https://pic.x.com/media")).toBe(false);
  });

  it("rejects twimg.com URLs", () => {
    expect(isValidCrawlTarget("https://pbs.twimg.com/profile_images/test.jpg")).toBe(false);
  });

  it("rejects image file extensions", () => {
    expect(isValidCrawlTarget("https://example.com/photo.png")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/photo.jpg")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/photo.jpeg")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/photo.gif")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/photo.svg")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/photo.webp")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/favicon.ico")).toBe(false);
  });

  it("rejects media and archive file extensions", () => {
    expect(isValidCrawlTarget("https://example.com/video.mp4")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/audio.mp3")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/doc.pdf")).toBe(false);
    expect(isValidCrawlTarget("https://example.com/archive.zip")).toBe(false);
  });

  it("accepts substack, github, and other external URLs", () => {
    expect(isValidCrawlTarget("https://substack.com/@writer/p/article")).toBe(true);
    expect(isValidCrawlTarget("https://github.com/user/repo")).toBe(true);
    expect(isValidCrawlTarget("https://medium.com/@author/article-slug")).toBe(true);
  });
});

describe("normalizeUrl", () => {
  it("removes hash fragments", () => {
    expect(normalizeUrl("https://example.com/page#section")).toBe(
      "https://example.com/page"
    );
  });

  it("strips utm_source parameter", () => {
    expect(normalizeUrl("https://example.com/page?utm_source=twitter")).toBe(
      "https://example.com/page"
    );
  });

  it("strips utm_medium parameter", () => {
    expect(normalizeUrl("https://example.com/page?utm_medium=social")).toBe(
      "https://example.com/page"
    );
  });

  it("strips utm_campaign parameter", () => {
    expect(normalizeUrl("https://example.com/page?utm_campaign=launch")).toBe(
      "https://example.com/page"
    );
  });

  it("strips utm_content parameter", () => {
    expect(normalizeUrl("https://example.com/page?utm_content=banner")).toBe(
      "https://example.com/page"
    );
  });

  it("strips utm_term parameter", () => {
    expect(normalizeUrl("https://example.com/page?utm_term=ai")).toBe(
      "https://example.com/page"
    );
  });

  it("strips all UTM params but preserves other query params", () => {
    const url = "https://example.com/page?id=42&utm_source=twitter&utm_medium=social&ref=home";
    const normalized = normalizeUrl(url);
    expect(normalized).toContain("id=42");
    expect(normalized).toContain("ref=home");
    expect(normalized).not.toContain("utm_source");
    expect(normalized).not.toContain("utm_medium");
  });

  it("returns the input unchanged for invalid URLs", () => {
    expect(normalizeUrl("not-a-url")).toBe("not-a-url");
  });

  it("preserves path and query on valid URLs", () => {
    expect(normalizeUrl("https://example.com/a/b?q=1")).toBe(
      "https://example.com/a/b?q=1"
    );
  });
});
