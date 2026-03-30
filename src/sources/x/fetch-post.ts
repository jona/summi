import type { Artifact } from "../../types.js";
import { fetchTweetById } from "./x-api.js";
import type { XUser, XTweet } from "./x-api.js";
import { classifyTweet } from "./classify-tweet.js";

export async function fetchPost(
  tweetId: string,
  token: string
): Promise<Artifact> {
  const response = await fetchTweetById(tweetId, token);

  if (!response.data || Array.isArray(response.data)) {
    throw new Error(`Tweet ${tweetId} not found`);
  }

  const users = new Map<string, XUser>();
  if (response.includes?.users) {
    for (const user of response.includes.users) {
      users.set(user.id, user);
    }
  }

  const refTweets = new Map<string, XTweet>();
  if (response.includes?.tweets) {
    for (const tweet of response.includes.tweets) {
      refTweets.set(tweet.id, tweet);
    }
  }

  return classifyTweet(response.data, users, refTweets, "post");
}

export function parseTweetUrl(url: string): string {
  const match = url.match(/\/status\/(\d+)/);
  if (!match) {
    throw new Error(`Invalid X post URL: ${url}`);
  }
  return match[1];
}
