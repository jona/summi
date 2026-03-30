import { describe, it, expect } from "vitest";
import { extractFromSnapshot } from "../../../crawl/extractor.js";

describe("extractFromSnapshot", () => {
  it("extracts title from first qualifying line", () => {
    const snapshot = [
      "nav",
      "This is the article title that is long enough to qualify",
      "Some body text follows here.",
    ].join("\n");

    const result = extractFromSnapshot(snapshot, "https://example.com");
    expect(result.title).toBe(
      "This is the article title that is long enough to qualify"
    );
  });

  it("falls back to hostname when no qualifying title line exists", () => {
    const snapshot = "short\nhi\nbye";
    const result = extractFromSnapshot(snapshot, "https://blog.example.com/post");
    expect(result.title).toBe("blog.example.com");
  });

  it("skips lines shorter than 11 characters for title", () => {
    const snapshot = [
      "1234567890", // exactly 10 chars — too short
      "This line is long enough to be a title candidate",
    ].join("\n");

    const result = extractFromSnapshot(snapshot, "https://example.com");
    expect(result.title).toBe(
      "This line is long enough to be a title candidate"
    );
  });

  it("skips lines longer than 199 characters for title", () => {
    const longLine = "A".repeat(200);
    const snapshot = [longLine, "This is a reasonable title line"].join("\n");
    const result = extractFromSnapshot(snapshot, "https://example.com");
    expect(result.title).toBe("This is a reasonable title line");
  });

  it("extracts links from the snapshot", () => {
    const snapshot = [
      "Some text with a link to https://github.com/user/repo",
      "And another https://docs.example.com/guide here",
    ].join("\n");

    const result = extractFromSnapshot(snapshot, "https://example.com");
    expect(result.links).toContain("https://github.com/user/repo");
    expect(result.links).toContain("https://docs.example.com/guide");
  });

  it("deduplicates extracted links", () => {
    const snapshot = [
      "Link: https://example.org/page",
      "Same link again: https://example.org/page",
    ].join("\n");

    const result = extractFromSnapshot(snapshot, "https://other.com");
    expect(result.links.filter((l) => l === "https://example.org/page")).toHaveLength(1);
  });

  it("excludes the source URL from extracted links", () => {
    const url = "https://example.com/page";
    const snapshot = `See ${url} for details and https://other.com too`;
    const result = extractFromSnapshot(snapshot, url);
    expect(result.links).not.toContain(url);
    expect(result.links).toContain("https://other.com");
  });

  it("returns content as trimmed non-empty lines joined by newlines", () => {
    const snapshot = "  line one  \n\n  line two  \n   \n  line three  ";
    const result = extractFromSnapshot(snapshot, "https://example.com");
    expect(result.content).toBe("line one\nline two\nline three");
  });

  it("handles empty snapshot", () => {
    const result = extractFromSnapshot("", "https://example.com");
    expect(result.title).toBe("example.com");
    expect(result.links).toEqual([]);
    expect(result.content).toBe("");
  });
});
