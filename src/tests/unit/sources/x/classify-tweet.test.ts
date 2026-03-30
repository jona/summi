import { describe, it, expect } from "vitest";
import { classifyTweet } from "../../../../sources/x/classify-tweet.js";
import type { XTweet, XUser } from "../../../../sources/x/x-api.js";

function makeUsers(...users: XUser[]): Map<string, XUser> {
  return new Map(users.map((u) => [u.id, u]));
}

const testUser: XUser = {
  id: "100",
  name: "Test User",
  username: "testuser",
};

const baseMetrics = {
  retweet_count: 10,
  reply_count: 5,
  like_count: 100,
  quote_count: 3,
  bookmark_count: 50,
  impression_count: 10000,
};

describe("classifyTweet", () => {
  describe("plain tweet (case 4)", () => {
    it("classifies a plain tweet", () => {
      const tweet: XTweet = {
        id: "111",
        text: "Just a plain tweet with no links or anything special.",
        author_id: "100",
        created_at: "2026-03-27T00:00:00.000Z",
        lang: "en",
        public_metrics: baseMetrics,
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");

      expect(doc.id).toBe("x:111");
      expect(doc.sourceType).toBe("x");
      expect(doc.resourceType).toBe("bookmarks");
      expect(doc.author).toBe("testuser");
      expect(doc.content).toBe(tweet.text);
      expect(doc.outboundLinks).toEqual([]);
      expect(doc.tags).toEqual(["x", "bookmarks"]);
    });

    it("truncates title to 100 characters", () => {
      const longText = "A".repeat(200);
      const tweet: XTweet = { id: "112", text: longText, author_id: "100" };
      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");

      expect(doc.title.length).toBeLessThanOrEqual(100);
      expect(doc.title).toMatch(/\.\.\.$/);
    });

    it("uses 'unknown' when author is not in users map", () => {
      const tweet: XTweet = { id: "113", text: "Hello", author_id: "999" };
      const doc = classifyTweet(tweet, new Map(), new Map(), "bookmarks");

      expect(doc.author).toBe("unknown");
    });
  });

  describe("tweet with note_tweet (long-form text)", () => {
    it("uses note_tweet text as content", () => {
      const tweet: XTweet = {
        id: "114",
        text: "Truncated text...",
        note_tweet: { text: "Full long-form tweet text that is much longer." },
        author_id: "100",
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.content).toBe("Full long-form tweet text that is much longer.");
    });
  });

  describe("tweet with external URLs (case 3)", () => {
    it("extracts outbound links from entities", () => {
      const tweet: XTweet = {
        id: "115",
        text: "Check out this link https://t.co/abc123",
        author_id: "100",
        entities: {
          urls: [
            {
              start: 0,
              end: 23,
              url: "https://t.co/abc123",
              expanded_url: "https://blog.example.com/article",
              display_url: "blog.example.com/article",
            },
          ],
        },
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.outboundLinks).toContain("https://blog.example.com/article");
    });

    it("excludes x.com internal links from outbound links", () => {
      const tweet: XTweet = {
        id: "116",
        text: "See https://t.co/link1 and https://t.co/link2",
        author_id: "100",
        entities: {
          urls: [
            {
              start: 0,
              end: 23,
              url: "https://t.co/link1",
              expanded_url: "https://x.com/other/status/999",
            },
            {
              start: 24,
              end: 47,
              url: "https://t.co/link2",
              expanded_url: "https://example.com/page",
            },
          ],
        },
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.outboundLinks).not.toContain("https://x.com/other/status/999");
      expect(doc.outboundLinks).toContain("https://example.com/page");
    });

    it("excludes media URLs from outbound links", () => {
      const tweet: XTweet = {
        id: "117",
        text: "Photo https://t.co/abc",
        author_id: "100",
        entities: {
          urls: [
            {
              start: 0,
              end: 23,
              url: "https://t.co/abc",
              expanded_url: "https://x.com/user/status/123/photo/1",
            },
          ],
        },
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.outboundLinks).toEqual([]);
    });
  });

  describe("article tweet (case 1)", () => {
    it("uses article title and plain_text", () => {
      const tweet: XTweet = {
        id: "118",
        text: "https://t.co/article",
        author_id: "100",
        article: {
          title: "My Article Title",
          plain_text: "The full article content goes here.",
        },
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.title).toBe("My Article Title");
      expect(doc.content).toBe("The full article content goes here.");
    });

    it("extracts links from article entities, excluding emoji URLs", () => {
      const tweet: XTweet = {
        id: "119",
        text: "https://t.co/article",
        author_id: "100",
        article: {
          title: "Article",
          plain_text: "Content",
          entities: {
            urls: [
              { text: "https://github.com/user/repo" },
              { text: "https://abs-0.twimg.com/emoji/v2/svg/1f440.svg" },
            ],
          },
        },
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.outboundLinks).toContain("https://github.com/user/repo");
      expect(doc.outboundLinks).not.toContain(
        "https://abs-0.twimg.com/emoji/v2/svg/1f440.svg"
      );
    });
  });

  describe("quote tweet (case 2)", () => {
    it("combines tweet text with quoted tweet text", () => {
      const tweet: XTweet = {
        id: "120",
        text: "Great take here",
        author_id: "100",
        referenced_tweets: [{ type: "quoted", id: "200" }],
      };
      const quotedTweet: XTweet = {
        id: "200",
        text: "The original insightful tweet.",
      };

      const doc = classifyTweet(
        tweet,
        makeUsers(testUser),
        new Map([["200", quotedTweet]]),
        "bookmarks"
      );

      expect(doc.content).toContain("Great take here");
      expect(doc.content).toContain("The original insightful tweet.");
    });

    it("uses quoted article title and content when quoted tweet has article", () => {
      const tweet: XTweet = {
        id: "121",
        text: "Must read this article",
        author_id: "100",
        referenced_tweets: [{ type: "quoted", id: "201" }],
      };
      const quotedTweet: XTweet = {
        id: "201",
        text: "https://t.co/article",
        article: {
          title: "Quoted Article Title",
          plain_text: "Full article body here.",
        },
      };

      const doc = classifyTweet(
        tweet,
        makeUsers(testUser),
        new Map([["201", quotedTweet]]),
        "bookmarks"
      );

      expect(doc.title).toBe("Quoted Article Title");
      expect(doc.content).toContain("Full article body here.");
    });

    it("falls back to tweet text when quoted tweet is not in refTweets", () => {
      const tweet: XTweet = {
        id: "122",
        text: "Quoting something",
        author_id: "100",
        referenced_tweets: [{ type: "quoted", id: "999" }],
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.content).toBe("Quoting something");
    });
  });

  describe("metadata", () => {
    it("includes tweetId, authorId, publicMetrics, and lang", () => {
      const tweet: XTweet = {
        id: "130",
        text: "Hello",
        author_id: "100",
        lang: "en",
        public_metrics: baseMetrics,
      };

      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.metadata.tweetId).toBe("130");
      expect(doc.metadata.authorId).toBe("100");
      expect(doc.metadata.publicMetrics).toEqual(baseMetrics);
      expect(doc.metadata.lang).toBe("en");
    });

    it("builds sourceUrl from username and tweet id", () => {
      const tweet: XTweet = { id: "131", text: "Hi", author_id: "100" };
      const doc = classifyTweet(tweet, makeUsers(testUser), new Map(), "bookmarks");
      expect(doc.sourceUrl).toBe("https://x.com/testuser/status/131");
    });
  });
});
