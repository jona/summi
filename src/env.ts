import { join } from "node:path";
import { homedir } from "node:os";
import { readFileSync } from "node:fs";

export const VERSION = "0.1.0";

const SECRET_KEYS = ["X_APP_CLIENT_ID", "ANTHROPIC_API_KEY", "OPENAI_API_KEY"];

export function parseJsonc(text: string): unknown {
  return JSON.parse(text.replace(/^\s*\/\/.*$/gm, ""));
}

export function loadSecrets(): void {
  try {
    const text = readFileSync(CREDENTIALS_PATH, "utf-8");
    const data = parseJsonc(text) as Record<string, unknown>;
    for (const key of SECRET_KEYS) {
      if (typeof data[key] === "string" && data[key] && !process.env[key]) {
        process.env[key] = data[key];
      }
    }
  } catch {
    // credentials.json doesn't exist or is invalid — fall through to process.env
  }
}

export function getClientId(): string {
  const clientId = process.env.X_APP_CLIENT_ID;
  if (!clientId) {
    throw new Error(
      "Missing X_APP_CLIENT_ID.\n" +
        "Add it to ~/.nvelop/credentials.json or set the X_APP_CLIENT_ID env var.\n" +
        "Get your Client ID from the X Developer Portal."
    );
  }
  return clientId;
}

export const X_AUTHORIZE_URL = "https://x.com/i/oauth2/authorize";
export const X_TOKEN_URL = "https://api.x.com/2/oauth2/token";
export const X_USERS_ME_URL = "https://api.x.com/2/users/me";
export const DOT_FILE_DIR = join(homedir(), ".nvelop");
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
