import { readFileSync, writeFileSync, unlinkSync, mkdirSync } from "node:fs";
import { CREDENTIALS_PATH, DOT_FILE_DIR } from "../env.js";

export interface StoredCredentials {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  username: string;
  user_id: string;
}

export function saveCredentials(creds: StoredCredentials): void {
  mkdirSync(DOT_FILE_DIR, { recursive: true });
  writeFileSync(CREDENTIALS_PATH, JSON.stringify(creds, null, 2), {
    mode: 0o600,
  });
}

export function loadCredentials(): StoredCredentials | null {
  try {
    const data = readFileSync(CREDENTIALS_PATH, "utf-8");
    return JSON.parse(data) as StoredCredentials;
  } catch {
    return null;
  }
}

export function clearCredentials(): boolean {
  try {
    unlinkSync(CREDENTIALS_PATH);
    return true;
  } catch {
    return false;
  }
}

export function isTokenExpired(creds: StoredCredentials): boolean {
  return Date.now() >= creds.expires_at;
}
