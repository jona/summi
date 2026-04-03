import { writeFileSync, existsSync, mkdirSync } from "node:fs";
import { DOT_FILE_DIR, CONFIG_PATH } from "../env.js";
import { bus } from "../events.js";

const DEFAULT_CONFIG = {
  auth: {
    callbackPort: 8787,
    scopes: "tweet.read users.read offline.access bookmark.read",
  },
  analyze: {
    provider: "anthropic",
    model: "claude-sonnet-4-6",
    promptFile: null,
  },
  ingest: {
    depth: 0,
    analyze: false,
    retry: 0,
    concurrency: 5,
  },
  crawl: {
    depth: 1,
  },
  export: {
    obsidian: {
      folder: "summi",
      routes: {
        rules: [],
        default_path: "",
      },
    },
  },
};

export async function init(): Promise<void> {
  mkdirSync(DOT_FILE_DIR, { recursive: true });

  if (existsSync(CONFIG_PATH)) {
    throw new Error(
      `Config already exists at ${CONFIG_PATH}\nDelete it first if you want to reinitialize.`
    );
  }

  writeFileSync(
    CONFIG_PATH,
    JSON.stringify(DEFAULT_CONFIG, null, 2) + "\n",
    "utf-8"
  );
  bus.emit("output:message", {
    text: `Created ${CONFIG_PATH}`,
    style: "success",
  });
}
