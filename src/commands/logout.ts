import { clearCredentials, loadCredentials } from "../auth/credentials.js";
import { bus } from "../events.js";

export async function logout(): Promise<void> {
  const existing = loadCredentials();
  if (!existing) {
    bus.emit("auth:not-logged-in", {});
    return;
  }

  clearCredentials();
  bus.emit("auth:logout", { username: existing.username });
}
