import type { Artifact } from "../../types.js";
import { fetchBookmarksPage } from "./x-api.js";
import type { XTweet, XUser } from "./x-api.js";
import { classifyTweet } from "./classify-tweet.js";

export async function fetchBookmarks(
  userId: string,
  token: string,
  options: { limit?: number; since?: string } = {}
): Promise<Artifact[]> {
  const documents: Artifact[] = [];
  let paginationToken: string | undefined;
  const limit = options.limit ?? Infinity;

  do {
    const response = await fetchBookmarksPage(userId, token, {
      maxResults: Math.min(100, limit - documents.length),
      paginationToken,
    });

    if (!response.data || !Array.isArray(response.data)) break;

    const users = buildUserMap(response.includes?.users);
    const refTweets = buildTweetMap(response.includes?.tweets);

    for (const tweet of response.data) {
      if (documents.length >= limit) break;

      const doc = classifyTweet(tweet, users, refTweets, "bookmarks");

      if (options.since && doc.createdAt) {
        const sinceDate = parseSince(options.since);
        if (sinceDate && new Date(doc.createdAt) < sinceDate) continue;
      }

      documents.push(doc);
    }

    paginationToken = response.meta?.next_token;
  } while (paginationToken && documents.length < limit);

  return documents;
}

function buildUserMap(users: XUser[] | undefined): Map<string, XUser> {
  const map = new Map<string, XUser>();
  if (!users) return map;
  for (const user of users) {
    map.set(user.id, user);
  }
  return map;
}

function buildTweetMap(tweets: XTweet[] | undefined): Map<string, XTweet> {
  const map = new Map<string, XTweet>();
  if (!tweets) return map;
  for (const tweet of tweets) {
    map.set(tweet.id, tweet);
  }
  return map;
}

function parseSince(since: string): Date | null {
  const match = since.match(/^(\d+)([dhm])$/);
  if (!match) return null;
  const amount = parseInt(match[1], 10);
  const unit = match[2];
  const now = Date.now();
  const ms =
    unit === "d"
      ? amount * 86400000
      : unit === "h"
        ? amount * 3600000
        : amount * 60000;
  return new Date(now - ms);
}
