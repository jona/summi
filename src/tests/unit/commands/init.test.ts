import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  existsSync,
  readFileSync,
  rmSync,
  mkdirSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

vi.mock("../../../env.js", () => {
  const path = require("node:path");
  const os = require("node:os");
  const dir = path.join(os.tmpdir(), "summi-init-test-fixture");
  return {
    DOT_FILE_DIR: dir,
    CONFIG_PATH: path.join(dir, "config.json"),
  };
});

const tempDir = join(tmpdir(), "summi-init-test-fixture");
const configPath = join(tempDir, "config.json");

vi.mock("../../../events.js", () => ({
  bus: { emit: vi.fn() },
}));

import { init } from "../../../commands/init.js";
import { bus } from "../../../events.js";

const mockedEmit = vi.mocked(bus.emit);

beforeEach(() => {
  vi.clearAllMocks();
  rmSync(tempDir, { recursive: true, force: true });
});

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true });
});

describe("init", () => {
  it("creates config file with default settings", async () => {
    await init();

    expect(existsSync(configPath)).toBe(true);
    const config = JSON.parse(readFileSync(configPath, "utf-8"));
    expect(config.auth).toBeDefined();
    expect(config.auth.callbackPort).toBe(8787);
    expect(config.analyze).toBeDefined();
    expect(config.ingest).toBeDefined();
    expect(config.crawl).toBeDefined();
    expect(config.export).toBeDefined();
    expect(mockedEmit).toHaveBeenCalledWith("output:message", {
      text: `Created ${configPath}`,
      style: "success",
    });
  });

  it("throws when config already exists", async () => {
    mkdirSync(tempDir, { recursive: true });
    writeFileSync(configPath, "{}", "utf-8");

    await expect(init()).rejects.toThrow("Config already exists");
  });
});
