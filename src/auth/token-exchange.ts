import {
  getClientId,
  X_TOKEN_URL,
  X_USERS_ME_URL,
} from "../env.js";
import { loadAuthConfig } from "./config.js";

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export async function exchangeCodeForTokens(
  code: string,
  codeVerifier: string
): Promise<TokenResponse> {
  const { redirectUri } = loadAuthConfig();
  const body = new URLSearchParams({
    code,
    grant_type: "authorization_code",
    client_id: getClientId(),
    redirect_uri: redirectUri,
    code_verifier: codeVerifier,
  });

  const res = await fetch(X_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const data = await res.json();

  if (!res.ok) {
    const msg =
      (data as { error_description?: string }).error_description ??
      JSON.stringify(data);
    throw new Error(`Token exchange failed: ${msg}`);
  }

  return data as TokenResponse;
}

export async function fetchUser(
  accessToken: string
): Promise<{ username: string; id: string }> {
  const res = await fetch(X_USERS_ME_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(`Failed to fetch user info: ${JSON.stringify(data)}`);
  }

  const user = (data as { data: { username: string; id: string } }).data;
  return { username: user.username, id: user.id };
}
