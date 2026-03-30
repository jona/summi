import type { Artifact } from "../../types.js";
import type { XTweet, XUser } from "./x-api.js";

export function classifyTweet(
  tweet: XTweet,
  users: Map<string, XUser>,
  refTweets: Map<string, XTweet>,
  resourceType: string
): Artifact {
  const author = tweet.author_id ? users.get(tweet.author_id) : undefined;
  const username = author?.username ?? "unknown";
  const tweetText = tweet.note_tweet?.text ?? tweet.text;

  let title: string;
  let content: string;
  let outboundLinks: string[] = [];

  if (tweet.article) {
    // CASE 1: X Article
    title = tweet.article.title;
    content = tweet.article.plain_text;
    outboundLinks = extractArticleLinks(tweet.article);
  } else if (tweet.referenced_tweets?.some((r) => r.type === "quoted")) {
    // CASE 2: Quote tweet
    const quotedRef = tweet.referenced_tweets.find((r) => r.type === "quoted")!;
    const quotedTweet = refTweets.get(quotedRef.id);

    if (quotedTweet?.article) {
      title = quotedTweet.article.title;
      content = `> ${tweetText}\n\n${quotedTweet.article.plain_text}`;
      outboundLinks = extractArticleLinks(quotedTweet.article);
    } else if (quotedTweet) {
      const quotedText = quotedTweet.note_tweet?.text ?? quotedTweet.text;
      title = truncate(`${username}: ${tweetText}`, 100);
      content = `> ${tweetText}\n\n${quotedText}`;
      outboundLinks = extractEntityUrls(quotedTweet.entities);
    } else {
      title = truncate(`${username}: ${tweetText}`, 100);
      content = tweetText;
    }
  } else if (
    tweet.entities?.urls?.some((u) => !isXInternalUrl(u.expanded_url))
  ) {
    // CASE 3: Tweet with external URLs
    title = truncate(`${username}: ${tweetText}`, 100);
    content = tweetText;
    outboundLinks = extractEntityUrls(tweet.entities);
  } else {
    // CASE 4: Plain tweet
    title = truncate(`${username}: ${tweetText}`, 100);
    content = tweetText;
  }

  return {
    id: `x:${tweet.id}`,
    sourceUrl: `https://x.com/${username}/status/${tweet.id}`,
    sourceType: "x",
    resourceType,
    title,
    author: username,
    createdAt: tweet.created_at,
    capturedAt: new Date().toISOString(),
    content,
    tags: ["x", resourceType],
    outboundLinks,
    references: [],
    metadata: {
      tweetId: tweet.id,
      authorId: tweet.author_id,
      publicMetrics: tweet.public_metrics,
      lang: tweet.lang,
    },
  };
}

function extractArticleLinks(
  article: NonNullable<XTweet["article"]>
): string[] {
  return (
    article.entities?.urls
      ?.map((u) => u.text)
      .filter((url) => !isEmojiUrl(url)) ?? []
  );
}

function extractEntityUrls(entities: XTweet["entities"] | undefined): string[] {
  if (!entities?.urls) return [];
  return entities.urls
    .map((u) => u.expanded_url ?? u.url)
    .filter((url) => !isXInternalUrl(url) && !isMediaUrl(url));
}

function isXInternalUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    url.includes("x.com/") ||
    url.includes("twitter.com/") ||
    url.startsWith("https://t.co/")
  );
}

function isMediaUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    url.includes("pic.x.com") ||
    url.includes("/photo/") ||
    url.includes("/video/")
  );
}

function isEmojiUrl(url: string): boolean {
  return url.includes("twimg.com/emoji/");
}

function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + "...";
}
