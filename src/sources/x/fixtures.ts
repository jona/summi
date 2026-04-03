/**
 * Test fixture generators based on real X API response shapes
 * from scripts/test-bookmarks-result.json and ~/.nvelop/docs/
 */
import type { XTweet, XUser, XApiResponse } from "./x-api.js";

const sampleAuthors: XUser[] = [
  {
    id: "39615232",
    username: "elliott__potter",
    name: "Elliott Potter",
    description: "Cofounder, CEO of @thelinqapp",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example1_normal.jpg",
  },
  {
    id: "1136175005060878337",
    username: "DhravyaShah",
    name: "Dhravya Shah",
    description: "founder @supermemory",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example2_normal.jpg",
  },
  {
    id: "1917674440571195392",
    username: "arlanr",
    name: "Arlan",
    description: "ceo @nozomioai",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example3_normal.jpg",
  },
  {
    id: "11768582",
    username: "garrytan",
    name: "Garry Tan",
    description: "President & CEO @ycombinator",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example4_normal.jpg",
  },
  {
    id: "706910608663453698",
    username: "alexellisuk",
    name: "Alex Ellis",
    description: "Founder @openfaas",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example5_normal.jpg",
  },
  {
    id: "86964246",
    username: "5harath",
    name: "Sharath",
    description: "Engineer",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example6_normal.jpg",
  },
  {
    id: "1507488634458439685",
    username: "trychroma",
    name: "Chroma",
    description: "AI-native open-source embedding database",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example7_normal.jpg",
  },
  {
    id: "867038672",
    username: "CharmaineWang",
    name: "Charmaine Wang",
    description: "Designer",
    profile_image_url:
      "https://pbs.twimg.com/profile_images/example8_normal.jpg",
  },
];

const sampleTexts = [
  "We've raised $27M for this moment: starting today, your agent gets an iPhone and can talk like a friend.",
  "I raised $6 million as a solo high school founder, and now we're finally hiring.",
  "For agentic systems founders: People do not want to pay for raw markdown and they shouldn't have to.",
  "Superterm is now free for personal use. Manage your agents from one place.",
  "Introducing Chroma Context-1, a 20B parameter search agent that pushes the pareto frontier.",
  "We are hiring a bunch of engineers in SF and Bangalore. Link to apply below.",
  "Long time no tweet! I joined the team 4 months ago and am loving every second.",
  "The future of AI agents is here. We just launched our new platform for developers.",
  "Building in public: our new open-source framework for agentic workflows just hit 10k stars.",
  "Just shipped v2.0 of our CLI tool. Faster, smarter, and now with plugin support.",
];

/** Generate a single tweet with a unique ID based on index */
export function makeTweet(index: number): XTweet {
  const baseId = 2035000000000000000n;
  const id = String(baseId + BigInt(index));
  const author = sampleAuthors[index % sampleAuthors.length];
  const text = sampleTexts[index % sampleTexts.length];
  const createdAt = new Date(Date.now() - index * 3600000).toISOString();

  return {
    id,
    text,
    author_id: author.id,
    created_at: createdAt,
    lang: "en",
    conversation_id: id,
    edit_history_tweet_ids: [id],
    public_metrics: {
      retweet_count: Math.floor(Math.random() * 500),
      reply_count: Math.floor(Math.random() * 200),
      like_count: Math.floor(Math.random() * 5000),
      quote_count: Math.floor(Math.random() * 100),
      bookmark_count: Math.floor(Math.random() * 3000),
      impression_count: Math.floor(Math.random() * 1000000),
    },
    entities:
      index % 3 === 0
        ? {
            urls: [
              {
                start: 0,
                end: 23,
                url: `https://t.co/fake${index}`,
                expanded_url: `https://example.com/article-${index}`,
                display_url: `example.com/article-${index}`,
              },
            ],
          }
        : undefined,
  };
}

/** Build a paginated X API response from a slice of tweets */
export function makeBookmarksPage(
  tweets: XTweet[],
  nextToken?: string
): XApiResponse {
  const authorIds = new Set(tweets.map((t) => t.author_id).filter(Boolean));
  const users = sampleAuthors.filter((u) => authorIds.has(u.id));

  return {
    data: tweets,
    includes: { users },
    meta: {
      result_count: tweets.length,
      next_token: nextToken,
    },
  };
}

/**
 * Generate N tweets and split them into pages of `pageSize`.
 * Returns an array of XApiResponse objects, each with next_token
 * pointing to the next page (except the last).
 */
export function makePaginatedResponses(
  total: number,
  pageSize: number = 100
): XApiResponse[] {
  const tweets = Array.from({ length: total }, (_, i) => makeTweet(i));
  const pages: XApiResponse[] = [];

  for (let i = 0; i < tweets.length; i += pageSize) {
    const slice = tweets.slice(i, i + pageSize);
    const isLast = i + pageSize >= tweets.length;
    const nextToken = isLast
      ? undefined
      : `cursor_page_${Math.floor(i / pageSize) + 1}`;
    pages.push(makeBookmarksPage(slice, nextToken));
  }

  return pages;
}

/** Generate a meta.json object matching the shape in ~/.nvelop/docs/ */
export function makeDocMeta(index: number) {
  const tweet = makeTweet(index);
  const author = sampleAuthors[index % sampleAuthors.length];
  return {
    id: `x:${tweet.id}`,
    sourceUrl: `https://x.com/${author.username}/status/${tweet.id}`,
    sourceType: "x",
    resourceType: "bookmarks",
    title: `${author.username}: ${tweet.text.slice(0, 80)}...`,
    author: author.username,
    createdAt: tweet.created_at,
    capturedAt: new Date().toISOString(),
    tags: ["x", "bookmarks"],
    keywords: ["test", "fixture"],
    outboundLinks:
      tweet.entities?.urls?.map((u) => u.expanded_url ?? u.url) ?? [],
    references: [],
    metadata: {
      tweetId: tweet.id,
      authorId: tweet.author_id,
      publicMetrics: tweet.public_metrics,
      lang: tweet.lang,
    },
  };
}
