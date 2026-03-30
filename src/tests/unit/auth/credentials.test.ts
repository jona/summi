import { describe, it, expect } from "vitest";
import { isTokenExpired } from "../../../auth/credentials.js";
import type { StoredCredentials } from "../../../auth/credentials.js";

function makeCreds(overrides: Partial<StoredCredentials> = {}): StoredCredentials {
  return {
    access_token: "tok_test",
    refresh_token: "ref_test",
    expires_at: Date.now() + 3600000,
    username: "testuser",
    user_id: "123",
    ...overrides,
  };
}

describe("isTokenExpired", () => {
  it("returns false when token expires in the future", () => {
    const creds = makeCreds({ expires_at: Date.now() + 3600000 });
    expect(isTokenExpired(creds)).toBe(false);
  });

  it("returns true when token expired in the past", () => {
    const creds = makeCreds({ expires_at: Date.now() - 1000 });
    expect(isTokenExpired(creds)).toBe(true);
  });

  it("returns true when token expires exactly now", () => {
    const now = Date.now();
    const creds = makeCreds({ expires_at: now });
    expect(isTokenExpired(creds)).toBe(true);
  });
});
