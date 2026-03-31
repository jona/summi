import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../../auth/credentials.js", () => ({
  loadCredentials: vi.fn(),
  clearCredentials: vi.fn(),
}));

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { logout } from "../../../commands/logout.js";
import { loadCredentials, clearCredentials } from "../../../auth/credentials.js";
import { bus } from "../../../events.js";

const mockedLoadCreds = vi.mocked(loadCredentials);
const mockedClearCreds = vi.mocked(clearCredentials);
const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  mockedLoadCreds.mockReset();
  mockedClearCreds.mockReset();
  mockedEmit.mockReset();
});

describe("logout", () => {
  it("emits auth:not-logged-in when no credentials exist", async () => {
    mockedLoadCreds.mockReturnValue(null);

    await logout();

    expect(mockedClearCreds).not.toHaveBeenCalled();
    expect(mockedEmit).toHaveBeenCalledWith("auth:not-logged-in", {});
  });

  it("clears credentials and emits auth:logout when logged in", async () => {
    mockedLoadCreds.mockReturnValue({
      access_token: "tok",
      refresh_token: "ref",
      expires_at: Date.now() + 3600000,
      username: "alice",
      user_id: "123",
    });

    await logout();

    expect(mockedClearCreds).toHaveBeenCalled();
    expect(mockedEmit).toHaveBeenCalledWith("auth:logout", { username: "alice" });
  });
});
