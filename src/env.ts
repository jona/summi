import { join } from "node:path";
import { homedir } from "node:os";

export const VERSION = "0.1.0";

export function getClientId(): string {
  const clientId = process.env.X_APP_CLIENT_ID;
  if (!clientId) {
    throw new Error(
      "Missing X_APP_CLIENT_ID environment variable.\n" +
        "Set it to your X app's Client ID from the Developer Portal.\n" +
        "  export X_APP_CLIENT_ID=your_client_id"
    );
  }
  return clientId;
}

export const X_AUTHORIZE_URL = "https://x.com/i/oauth2/authorize";
export const X_TOKEN_URL = "https://api.x.com/2/oauth2/token";
export const X_USERS_ME_URL = "https://api.x.com/2/users/me";
export const DOT_FILE_DIR = join(homedir(), ".summi");
export const CREDENTIALS_PATH = join(DOT_FILE_DIR, "credentials.json");
export const CONFIG_PATH = join(DOT_FILE_DIR, "config.json");
export const DOCS_DIR = join(DOT_FILE_DIR, "docs");
export const RUNS_DIR = join(DOT_FILE_DIR, "runs");

export const X_BOOKMARKS_URL = "https://api.x.com/2/users/{user_id}/bookmarks";
export const X_TWEETS_URL = "https://api.x.com/2/tweets/{id}";

export const X_TWEET_FIELDS = [
  "article",
  "author_id",
  "created_at",
  "entities",
  "note_tweet",
  "public_metrics",
  "referenced_tweets",
  "conversation_id",
  "lang",
].join(",");

export const X_EXPANSIONS = ["author_id", "referenced_tweets.id"].join(",");

export const X_USER_FIELDS = [
  "name",
  "username",
  "description",
  "profile_image_url",
].join(",");
