import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../env.js", () => ({
  getClientId: vi.fn(() => "client-123"),
  X_AUTHORIZE_URL: "https://x.com/oauth2/authorize",
}));

vi.mock("../../../auth/config.js", () => ({
  loadAuthConfig: vi.fn(() => ({
    redirectUri: "http://localhost:8787/callback",
    scopes: "tweet.read users.read offline.access bookmark.read",
  })),
}));

vi.mock("../../../auth/pkce.js", () => ({
  generateCodeVerifier: vi.fn(() => "verifier-abc"),
  generateCodeChallenge: vi.fn(() => "challenge-xyz"),
}));

vi.mock("../../../auth/oauth-server.js", () => ({
  waitForCallback: vi.fn(() => Promise.resolve("auth-code-123")),
}));

vi.mock("../../../auth/token-exchange.js", () => ({
  exchangeCodeForTokens: vi.fn(() =>
    Promise.resolve({
      access_token: "new-tok",
      refresh_token: "new-ref",
      expires_in: 7200,
    })
  ),
  fetchUser: vi.fn(() =>
    Promise.resolve({ id: "u1", username: "alice", name: "Alice" })
  ),
}));

vi.mock("../../../auth/credentials.js", () => ({
  loadCredentials: vi.fn(),
  saveCredentials: vi.fn(),
  isTokenExpired: vi.fn(() => false),
}));

vi.mock("open", () => ({ default: vi.fn() }));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { login } from "../../../commands/login.js";
import { loadCredentials, saveCredentials } from "../../../auth/credentials.js";
import { exchangeCodeForTokens, fetchUser } from "../../../auth/token-exchange.js";
import { waitForCallback } from "../../../auth/oauth-server.js";
import { bus } from "../../../events.js";

const mockedLoadCreds = vi.mocked(loadCredentials);
const mockedSaveCreds = vi.mocked(saveCredentials);
const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("login", () => {
  it("emits already-logged-in when valid credentials exist", async () => {
    mockedLoadCreds.mockReturnValue({
      access_token: "tok",
      refresh_token: "ref",
      expires_at: Date.now() + 3600000,
      username: "alice",
      user_id: "u1",
    });

    await login();

    expect(mockedEmit).toHaveBeenCalledWith("auth:already-logged-in", {
      username: "alice",
    });
    expect(mockedSaveCreds).not.toHaveBeenCalled();
  });

  it("performs full OAuth flow when not logged in", async () => {
    mockedLoadCreds.mockReturnValue(null);

    await login();

    expect(mockedEmit).toHaveBeenCalledWith(
      "auth:browser-opening",
      expect.objectContaining({ url: expect.stringContaining("https://x.com/oauth2/authorize") })
    );
    expect(mockedEmit).toHaveBeenCalledWith("auth:waiting", {});
    expect(mockedEmit).toHaveBeenCalledWith("auth:code-received", {});
    expect(mockedEmit).toHaveBeenCalledWith("auth:exchanging", {});

    expect(exchangeCodeForTokens).toHaveBeenCalledWith("auth-code-123", "verifier-abc");
    expect(fetchUser).toHaveBeenCalledWith("new-tok");

    expect(mockedSaveCreds).toHaveBeenCalledWith(
      expect.objectContaining({
        access_token: "new-tok",
        refresh_token: "new-ref",
        username: "alice",
        user_id: "u1",
      })
    );

    expect(mockedEmit).toHaveBeenCalledWith("auth:success", {
      username: "alice",
      expiresInMinutes: 120,
    });
  });

  it("re-authenticates when token is expired", async () => {
    mockedLoadCreds.mockReturnValue({
      access_token: "old-tok",
      refresh_token: "old-ref",
      expires_at: Date.now() - 1000, // expired
      username: "alice",
      user_id: "u1",
    });
    // isTokenExpired is mocked to return false by default, override for this test
    const { isTokenExpired } = await import("../../../auth/credentials.js");
    vi.mocked(isTokenExpired).mockReturnValueOnce(true);

    await login();

    expect(mockedSaveCreds).toHaveBeenCalled();
    expect(mockedEmit).toHaveBeenCalledWith("auth:success", expect.any(Object));
  });
});
