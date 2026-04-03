# summi

Retrieve, analyze, and store your digital life. Ingests content from data sources, follows links, analyzes via LLM, and exports to knowledge bases.

## Install

```bash
npm install
```

Requires Node.js 22+.

## Setup

```bash
# Initialize config and credentials files
summi init

# Add your X Developer App client ID to ~/.summi/credentials.json
# (or set X_APP_CLIENT_ID env var)

# Login via OAuth 2.0
summi login

# Clear credentials
summi logout
```

## Commands

### Primitives

Small, focused commands that return structured data. An agent can compose these.

```bash
# Fetch a single post
summi get x post https://x.com/dharmesh/status/2029611903547252849

# Fetch your bookmarks
summi get x bookmarks --limit 10 --since 3d

# Extract content from a URL (requires agent-browser)
summi crawl https://example.com/article

# Write a document to storage (from stdin or file)
echo '{"id":"x:123", ...}' | summi store
summi store --input artifact.json

# Run LLM analysis on a markdown file
summi analyze ~/.summi/docs/x/bookmarks/123/raw.md
```

### Orchestrators

Chain primitives into workflows with threaded execution.

```bash
# Ingest bookmarks (fetch -> store, threaded)
summi ingest x bookmarks --limit 20

# Ingest with link crawling and LLM analysis
summi ingest x bookmarks --limit 10 --depth 1 --analyze

# Ingest and delete bookmarks from source after storing
summi ingest x bookmarks --limit 10 --delete

# Dry run
summi ingest x bookmarks --limit 5 --dry-run

# Control concurrency and retries
summi ingest x bookmarks --concurrency 3 --retry 2
```

### Delete

```bash
# Delete bookmarks from X (max 50 per run)
summi delete x bookmarks --limit 10
summi delete x bookmarks --since 7d
```

### Export

```bash
# JSON dump
summi export json
summi export json --output docs.json

# Obsidian vault with wikilinks
summi export obsidian --vault ~/notes

# Notion (stub - not yet implemented)
summi export notion --token ntn_xxx --database db_xxx
```

### Utilities

```bash
# List all documents
summi list

# Show a document
summi show x/bookmarks/2035517012647272689
summi show x/bookmarks/2035517012647272689 --meta
summi show x/bookmarks/2035517012647272689 --analysis

# List/inspect runs
summi runs
summi runs run_1711468800_abc12
```

## Architecture

Three layers:

1. **Core functions** -- pure, composable, take explicit args, return data
2. **Orchestration** -- chains core functions with threading (`ingestBookmarks`)
3. **CLI** -- Ink-based interactive UI in TTY mode, plain text when piped

All commands emit typed events through a central event bus, enabling both the interactive terminal UI and plain-text fallback.

### Storage

Documents stored at `~/.summi/docs/{source}/{resource}/{id}/`:

```
~/.summi/docs/x/bookmarks/2035517012647272689/
  raw.md          # original content
  meta.json       # metadata (author, dates, metrics, tags, links)
  analysis.md     # LLM analysis (optional)
  refs/           # crawled external links (optional, depth >= 1)
    substack-com-article.md
```

### LLM Analysis

Supports Anthropic and OpenAI. Add your API key to `~/.summi/credentials.json` (created by `summi init`):

```jsonc
// ~/.summi/credentials.json
{
  "ANTHROPIC_API_KEY": "sk-ant-...",
  // or
  "OPENAI_API_KEY": "sk-..."
}
```

Configure the provider and model in `~/.summi/config.json`:

```json
{
  "analyze": {
    "provider": "anthropic",
    "model": "claude-sonnet-4-6"
  }
}
```

Custom prompts: `summi analyze raw.md --prompt-file my-prompt.md`

## Development

```bash
npm run dev -- ingest x bookmarks --limit 3
npm run build
npm run format
npm test
```
