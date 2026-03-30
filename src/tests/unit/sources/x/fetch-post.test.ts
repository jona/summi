import { describe, it, expect } from "vitest";
import { parseTweetUrl } from "../../../../sources/x/fetch-post.js";

describe("parseTweetUrl", () => {
  it("extracts tweet ID from a standard x.com URL", () => {
    expect(parseTweetUrl("https://x.com/user/status/123456789")).toBe("123456789");
  });

  it("extracts tweet ID from a twitter.com URL", () => {
    expect(parseTweetUrl("https://twitter.com/user/status/987654321")).toBe("987654321");
  });

  it("extracts tweet ID from URL with query params", () => {
    expect(parseTweetUrl("https://x.com/user/status/111?s=20")).toBe("111");
  });

  it("extracts tweet ID from URL with trailing path", () => {
    expect(parseTweetUrl("https://x.com/user/status/222/photo/1")).toBe("222");
  });

  it("throws on invalid URL without /status/ segment", () => {
    expect(() => parseTweetUrl("https://x.com/user")).toThrow("Invalid X post URL");
  });

  it("throws on random URL", () => {
    expect(() => parseTweetUrl("https://example.com/page")).toThrow("Invalid X post URL");
  });

  it("throws on empty string", () => {
    expect(() => parseTweetUrl("")).toThrow("Invalid X post URL");
  });
});
