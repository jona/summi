import { describe, it, expect } from "vitest";
import { slugify } from "../../../store/slugify.js";

describe("slugify", () => {
  it("lowercases input", () => {
    expect(slugify("Hello-World")).toBe("hello-world");
  });

  it("strips http:// prefix", () => {
    expect(slugify("http://example.com")).toBe("example-com");
  });

  it("strips https:// prefix", () => {
    expect(slugify("https://example.com/page")).toBe("example-com-page");
  });

  it("replaces non-alphanumeric characters with hyphens", () => {
    expect(slugify("hello world! #2024")).toBe("hello-world-2024");
  });

  it("collapses consecutive hyphens", () => {
    expect(slugify("a---b---c")).toBe("a-b-c");
  });

  it("trims leading and trailing hyphens", () => {
    expect(slugify("---hello---")).toBe("hello");
  });

  it("truncates to 100 characters", () => {
    const long = "a".repeat(150);
    expect(slugify(long).length).toBe(100);
  });

  it("handles a real URL", () => {
    expect(slugify("https://substack.com/@writer/p/some-article-title")).toBe(
      "substack-com-writer-p-some-article-title"
    );
  });

  it("handles empty string", () => {
    expect(slugify("")).toBe("");
  });
});
