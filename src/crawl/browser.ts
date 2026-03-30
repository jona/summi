import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const AGENT_BROWSER = "agent-browser";

export async function browserOpen(url: string): Promise<void> {
  await execFileAsync(AGENT_BROWSER, ["open", url], { timeout: 30000 });
}

export async function browserSnapshot(): Promise<string> {
  const { stdout } = await execFileAsync(AGENT_BROWSER, ["snapshot"], {
    timeout: 15000,
    maxBuffer: 10 * 1024 * 1024,
  });
  return stdout;
}

export async function browserClose(): Promise<void> {
  try {
    await execFileAsync(AGENT_BROWSER, ["close"], { timeout: 5000 });
  } catch {
    // Best effort
  }
}

export async function fetchPageContent(
  url: string
): Promise<{ snapshot: string } | null> {
  try {
    await browserOpen(url);
    const snapshot = await browserSnapshot();
    await browserClose();
    return { snapshot };
  } catch {
    await browserClose();
    return null;
  }
}
