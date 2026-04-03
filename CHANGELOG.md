# Changelog

## 0.1.0 (2026-03-31)

Initial release of nvelop — a CLI tool that retrieves, analyzes, and stores your digital life.

### Features

- **Core types, config, and event bus** — typed document model, environment-based config loader, and a central event bus for inter-module communication
- **Auth module** — OAuth 2.0 PKCE flow for X (Twitter), with `login`, `logout`, and `init` commands; improved login UX with step-by-step progress and auth URL passthrough
- **Document store** — file-based storage at `~/.nvelop/docs/{source}/{resource}/{id}/` with raw content, metadata, and optional analysis
- **Content route matcher** — classification-based routing that maps URLs to content types
- **URL crawler** — fetches and extracts content from URLs with link resolution
- **LLM analysis** — Anthropic and OpenAI provider support with configurable models and custom prompts
- **Thread pool and run tracking** — concurrent work item execution with run history
- **X (Twitter) source** — fetch bookmarks and individual posts via the X API
- **Exporters** — JSON dump, Obsidian vault (folder-per-document with wikilinks), and Notion (stub)
- **CLI commands** — `ingest`, `get`, `crawl`, `store`, `analyze`, `export`, `list`, `show`, `runs`
- **Interactive CLI** — Ink-based terminal UI in TTY mode, plain text when piped
- **Delete command** — remove bookmarks from X after ingestion
- **Ingest orchestration** — chains fetch → store → crawl → analyze with `--depth`, `--analyze`, `--delete`, `--dry-run`, concurrency, and retry options

### Refactors

- Replaced dotenv with `credentials.json`-based config — secrets (API keys, X client ID) now live in `~/.nvelop/credentials.json` with JSONC support and env var fallback; `init` creates a commented template
- Restructured Obsidian export to folder-per-document layout

### Tests

- Unit tests for CLI commands

### Docs

- README with setup, commands, architecture, and development instructions
