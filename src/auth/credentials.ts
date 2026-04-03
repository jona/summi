import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { CREDENTIALS_PATH, DOT_FILE_DIR, parseJsonc } from "../env.js";

export interface StoredCredentials {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  username: string;
  user_id: string;
}

const OAUTH_KEYS: (keyof StoredCredentials)[] = [
  "access_token",
  "refresh_token",
  "expires_at",
  "username",
  "user_id",
];

function readExisting(): Record<string, unknown> {
  try {
    return parseJsonc(readFileSync(CREDENTIALS_PATH, "utf-8")) as Record<
      string,
      unknown
    >;
  } catch {
    return {};
  }
}

export function saveCredentials(creds: StoredCredentials): void {
  mkdirSync(DOT_FILE_DIR, { recursive: true });
  const merged = { ...readExisting(), ...creds };
  writeFileSync(CREDENTIALS_PATH, JSON.stringify(merged, null, 2) + "\n", {
    mode: 0o600,
  });
}

export function loadCredentials(): StoredCredentials | null {
  try {
    const data = parseJsonc(
      readFileSync(CREDENTIALS_PATH, "utf-8")
    ) as Record<string, unknown>;
    if (!data.access_token) return null;
    return data as unknown as StoredCredentials;
  } catch {
    return null;
  }
}

export function clearCredentials(): boolean {
  try {
    const data = readExisting();
    for (const key of OAUTH_KEYS) delete data[key];
    writeFileSync(CREDENTIALS_PATH, JSON.stringify(data, null, 2) + "\n", {
      mode: 0o600,
    });
    return true;
  } catch {
    return false;
  }
}

export function isTokenExpired(creds: StoredCredentials): boolean {
  return Date.now() >= creds.expires_at;
}
