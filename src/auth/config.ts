import { existsSync, readFileSync } from "node:fs";
import { CONFIG_PATH } from "../env.js";

const DEFAULT_PORT = 8787;
const DEFAULT_SCOPES = "tweet.read users.read offline.access bookmark.read bookmark.write";

interface AuthConfig {
  callbackPort: number;
  scopes: string;
  redirectUri: string;
}

export function loadAuthConfig(): AuthConfig {
  let port = DEFAULT_PORT;
  let scopes = DEFAULT_SCOPES;

  try {
    if (existsSync(CONFIG_PATH)) {
      const config = JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
      const auth = config.auth ?? {};
      if (typeof auth.callbackPort === "number") port = auth.callbackPort;
      if (typeof auth.scopes === "string") scopes = auth.scopes;
    }
  } catch {
    // fall through to defaults
  }

  return {
    callbackPort: port,
    scopes,
    redirectUri: `http://127.0.0.1:${port}/callback`,
  };
}
