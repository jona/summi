import {
  X_USERS_ME_URL,
  X_BOOKMARKS_URL,
  X_TWEETS_URL,
  X_TWEET_FIELDS,
  X_EXPANSIONS,
  X_USER_FIELDS,
} from "../../env.js";

export interface XApiResponse {
  data?: XTweet | XTweet[];
  includes?: {
    users?: XUser[];
    tweets?: XTweet[];
  };
  meta?: {
    result_count: number;
    next_token?: string;
  };
  errors?: { message: string }[];
}

export interface XTweet {
  id: string;
  text: string;
  author_id?: string;
  created_at?: string;
  lang?: string;
  conversation_id?: string;
  public_metrics?: {
    retweet_count: number;
    reply_count: number;
    like_count: number;
    quote_count: number;
    bookmark_count: number;
    impression_count: number;
  };
  entities?: {
    urls?: XUrlEntity[];
    mentions?: { username: string; id: string }[];
    hashtags?: { tag: string }[];
  };
  note_tweet?: {
    text: string;
    entities?: {
      urls?: XUrlEntity[];
      mentions?: { username: string; id: string }[];
    };
  };
  article?: {
    title: string;
    plain_text: string;
    preview_text?: string;
    cover_media?: string;
    media_entities?: string[];
    entities?: {
      urls?: { text: string }[];
      mentions?: { username: string }[];
      tweets?: { id: string }[];
    };
  };
  referenced_tweets?: { type: string; id: string }[];
  edit_history_tweet_ids?: string[];
  reply_settings?: string;
}

export interface XUrlEntity {
  start: number;
  end: number;
  url: string;
  expanded_url?: string;
  display_url?: string;
  title?: string;
  description?: string;
  unwound_url?: string;
  status?: number;
  images?: { url: string; width: number; height: number }[];
  media_key?: string;
}

export interface XUser {
  id: string;
  name: string;
  username: string;
  description?: string;
  profile_image_url?: string;
}

function authHeaders(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function tweetParams(): URLSearchParams {
  return new URLSearchParams({
    "tweet.fields": X_TWEET_FIELDS,
    expansions: X_EXPANSIONS,
    "user.fields": X_USER_FIELDS,
  });
}

export async function fetchTweetById(
  tweetId: string,
  token: string
): Promise<XApiResponse> {
  const url = X_TWEETS_URL.replace("{id}", tweetId);
  const params = tweetParams();

  const res = await fetch(`${url}?${params}`, {
    headers: authHeaders(token),
  });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(`X API error (${res.status}): ${JSON.stringify(data)}`);
  }

  return data as XApiResponse;
}

export async function deleteBookmark(
  userId: string,
  tweetId: string,
  token: string
): Promise<void> {
  const url = X_BOOKMARKS_URL.replace("{user_id}", userId) + "/" + tweetId;

  const res = await fetch(url, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  if (!res.ok) {
    const data = await res.json();
    throw new Error(`X API delete bookmark error (${res.status}): ${JSON.stringify(data)}`);
  }
}

export async function fetchBookmarksPage(
  userId: string,
  token: string,
  options: { maxResults?: number; paginationToken?: string } = {}
): Promise<XApiResponse> {
  const url = X_BOOKMARKS_URL.replace("{user_id}", userId);
  const params = tweetParams();
  params.set("max_results", String(options.maxResults ?? 100));
  if (options.paginationToken) {
    params.set("pagination_token", options.paginationToken);
  }

  const res = await fetch(`${url}?${params}`, {
    headers: authHeaders(token),
  });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(`X API error (${res.status}): ${JSON.stringify(data)}`);
  }

  return data as XApiResponse;
}
