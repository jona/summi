import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getClientId } from "../../env.js";

describe("getClientId", () => {
  const originalEnv = process.env.X_APP_CLIENT_ID;

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.X_APP_CLIENT_ID = originalEnv;
    } else {
      delete process.env.X_APP_CLIENT_ID;
    }
  });

  it("returns the client ID when set", () => {
    process.env.X_APP_CLIENT_ID = "test-client-id";
    expect(getClientId()).toBe("test-client-id");
  });

  it("throws when X_APP_CLIENT_ID is not set", () => {
    delete process.env.X_APP_CLIENT_ID;
    expect(() => getClientId()).toThrow("Missing X_APP_CLIENT_ID");
  });
});
