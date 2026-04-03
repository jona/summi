import { loadCredentials, isTokenExpired } from "../auth/credentials.js";
import { fetchBookmarks } from "../sources/x/fetch-bookmarks.js";
import { fetchPost, parseTweetUrl } from "../sources/x/fetch-post.js";
import { bus } from "../events.js";

function requireAuth() {
  const creds = loadCredentials();
  if (!creds || isTokenExpired(creds)) {
    throw new Error("Not logged in or token expired. Run `nvelop login`.");
  }
  return creds;
}

export async function getXPost(url: string): Promise<void> {
  const creds = requireAuth();
  const tweetId = parseTweetUrl(url);
  const doc = await fetchPost(tweetId, creds.access_token);
  bus.emit("output:json", { data: doc });
}

export async function getXBookmarks(options: {
  limit?: number;
  since?: string;
}): Promise<void> {
  const creds = requireAuth();
  const docs = await fetchBookmarks(creds.user_id, creds.access_token, {
    limit: options.limit,
    since: options.since,
  });
  bus.emit("output:json", { data: docs });
}
