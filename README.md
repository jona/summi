# sumi

CLI tool that ingests content from data sources, follows links, analyzes via LLM, and exports to knowledge bases.

## Install

```bash
npm install
```

Requires Node.js 22+.

## Auth

```bash
# Set your X Developer App client ID
export X_APP_CLIENT_ID=your_client_id

# Login via OAuth 2.0
sumi login
```

## Commands

### Primitives

Small, focused commands that return structured data. An agent can compose these.

```bash
# Fetch a single post
sumi get x post https://x.com/dharmesh/status/2029611903547252849

# Fetch your bookmarks
sumi get x bookmarks --limit 10 --since 3d

# Extract content from a URL (requires agent-browser)
sumi crawl https://example.com/article

# Write a document to storage
echo '{"id":"x:123", ...}' | sumi store

# Run LLM analysis on a markdown file
sumi analyze ~/.sumi/docs/x/bookmarks/123/raw.md
```

### Orchestrators

Chain primitives into workflows with threaded execution.

```bash
# Ingest bookmarks (fetch -> store, threaded)
sumi ingest x bookmarks --limit 20

# Ingest with link crawling and LLM analysis
sumi ingest x bookmarks --limit 10 --depth 1 --analyze

# Dry run
sumi ingest x bookmarks --limit 5 --dry-run

# Control concurrency and retries
sumi ingest x bookmarks --concurrency 3 --retry 2
```

### Export

```bash
# JSON dump
sumi export json
sumi export json --output docs.json

# Obsidian vault with wikilinks
sumi export obsidian --vault ~/notes

# Notion (stub - not yet implemented)
sumi export notion --token ntn_xxx --database db_xxx
```

### Utilities

```bash
# List all documents
sumi list

# Show a document
sumi show x/bookmarks/2035517012647272689
sumi show x/bookmarks/2035517012647272689 --meta
sumi show x/bookmarks/2035517012647272689 --analysis
sumi show x/bookmarks/2035517012647272689 --refs

# List/inspect runs
sumi runs
sumi runs run_1711468800_abc12
```

## Architecture

Three layers:

1. **Core functions** -- pure, composable, take explicit args, return data
2. **Orchestration** -- chains core functions with threading (`ingestBookmarks`)
3. **CLI** -- loads credentials, calls functions, formats output

### Storage

Documents stored at `~/.sumi/docs/{source}/{resource}/{id}/`:

```
~/.sumi/docs/x/bookmarks/2035517012647272689/
  raw.md          # original content
  meta.json       # metadata (author, dates, metrics, tags, links)
  analysis.md     # LLM analysis (optional)
  refs/           # crawled external links (optional, depth >= 1)
    substack-com-article.md
```

### LLM Analysis

Supports Anthropic and OpenAI. Configure via env vars or `~/.sumi/config.json`:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
# or
export OPENAI_API_KEY=sk-...
```

```json
// ~/.sumi/config.json
{
  "analyze": {
    "provider": "anthropic",
    "model": "claude-sonnet-4-6"
  }
}
```

Custom prompts: `sumi analyze raw.md --prompt-file my-prompt.md`

## Development

```bash
npm run dev -- ingest x bookmarks --limit 3
npm run build
npm run format
```
