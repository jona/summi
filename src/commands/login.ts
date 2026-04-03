import { randomBytes } from "node:crypto";
import open from "open";
import {
  getClientId,
  X_AUTHORIZE_URL,
} from "../env.js";
import { loadAuthConfig } from "../auth/config.js";
import { generateCodeVerifier, generateCodeChallenge } from "../auth/pkce.js";
import { waitForCallback } from "../auth/oauth-server.js";
import { exchangeCodeForTokens, fetchUser } from "../auth/token-exchange.js";
import {
  loadCredentials,
  saveCredentials,
  isTokenExpired,
} from "../auth/credentials.js";
import { bus } from "../events.js";

export async function login(): Promise<void> {
  const existing = loadCredentials();
  if (existing && !isTokenExpired(existing)) {
    bus.emit("auth:already-logged-in", { username: existing.username });
    return;
  }

  bus.emit("auth:start", {});

  const clientId = getClientId();
  const { redirectUri, scopes } = loadAuthConfig();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = generateCodeChallenge(codeVerifier);
  const state = randomBytes(16).toString("hex");

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: scopes,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const authorizeUrl = `${X_AUTHORIZE_URL}?${params.toString()}`;

  const callbackPromise = waitForCallback(state);

  bus.emit("auth:browser-opening", { url: authorizeUrl });
  await open(authorizeUrl);

  bus.emit("auth:waiting", {});

  const code = await callbackPromise;
  bus.emit("auth:code-received", {});

  bus.emit("auth:exchanging", {});
  const tokens = await exchangeCodeForTokens(code, codeVerifier);

  const user = await fetchUser(tokens.access_token);

  saveCredentials({
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expires_at: Date.now() + tokens.expires_in * 1000,
    username: user.username,
    user_id: user.id,
  });

  bus.emit("auth:success", {
    username: user.username,
    expiresInMinutes: Math.round(tokens.expires_in / 60),
  });
}
