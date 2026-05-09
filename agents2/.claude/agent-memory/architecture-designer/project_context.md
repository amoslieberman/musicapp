---
name: Project Context — Browser Automation Agent Architecture
description: Core architecture of browser automation system using OODA loops, considering shift from full-page extraction to tree-based DOM exploration
type: project
---

## Current System Architecture

Browser automation agent with three main layers:
1. **BrowserNode** — Wrapper around Playwright/Chrome, provides low-level browser operations
2. **ExecutorNode** — OODA loop orchestration that queries LLM for next tool, executes it, updates state
3. **PageModel** — Observation of current page structure (buttons, links, inputs, headings)

Current tools include: navigate, click, type, find_elements, get_page_text, scroll, etc.

## Identified Problem

**Full-page extraction token bloat**: When LLM calls `get_page_text()`, it receives all 13KB+ of page content in ExecutionState. State is then passed back to LLM for next decision, creating massive context overhead.

Similar issue with page observations: PageModel summary can be verbose for large pages.

## Proposed Alternative

User proposes **tree-based DOM exploration** instead of "extract everything at once":
- Treat page as explorable tree structure
- New tools: `explore_node()` (BFS—immediate children), `get_node_content()` (DFS—full content of specific section)
- New tool: `find_nodes()`, `extract_structured()` for pattern-based extraction
- State tracks exploration path and breadcrumbs, not full content
- LLM navigates incrementally, pulling only needed data chunks

## Key Design Question

Is tree-based chunking the right fundamental pattern for general-purpose browser automation, or are there use cases where it doesn't fit?

## Context for Review

User is asking for architectural assessment of:
1. Whether tree exploration (BFS/DFS tools) solves the problem better than alternatives
2. Tool design (return plain text vs. structured data)
3. State representation (breadcrumbs vs. full content)
4. Coverage (does it work for news extraction, form filling, tables, data waiting)
5. Implementation effort (major rewrite vs. layered on existing tools)
