# ExecutorNode Quick Start

## What is the ExecutorNode?

A brain/executor that runs an **OODA Loop** (Observe, Orient, Decide, Act):

1. **Observe** - Look at current browser state
2. **Orient** - Ask OpenAI "What tool should I call next?"
3. **Decide** - OpenAI decides (gpt-4o-mini, cheapest model)
4. **Act** - Execute the tool, update state
5. **Loop** - Repeat until task complete or max iterations

## Setup

### 1. Get OpenAI API Key

```bash
# Set your API key
export OPENAI_API_KEY=sk-...
```

### 2. Install Dependencies

```bash
cd /Users/amoslieberman/development/agents2
npm install
```

### 3. Build

```bash
npm run build
```

## Run the Executor

### Option A: Use Tests (Easiest)

```bash
# Run executor tests
npm test -- tests/poc/executor.test.ts
```

This will:
- Open ONE persistent browser window
- Run the OODA loop
- Print detailed logs showing each iteration
- Display what the LLM decides each turn

### Option B: Use Directly in Code

```typescript
import { BrowserNode } from "./poc/nodes/BrowserNode";
import { ExecutorNode } from "./poc/nodes/ExecutorNode";

const browserNode = BrowserNode.getInstance();
const executor = new ExecutorNode(
  browserNode,
  process.env.OPENAI_API_KEY!
);

const result = await executor.execute(
  "Navigate to example.com and get all text content"
);

console.log("Final state:", result);
```

## Example Execution

### Input Prompt
```
Navigate to Wikipedia and find the Treaty of London link, then click it
```

### OODA Loop Iterations

```
═══ ITERATION 1 ═══
[ExecutorNode] Calling OpenAI...
[ExecutorNode] LLM Decision:
  Tool: navigate
  Reasoning: Need to go to Wikipedia first
[ExecutorNode] Executing: navigate
Result: Navigated to https://en.wikipedia.org/wiki/Main_Page

═══ ITERATION 2 ═══
[ExecutorNode] Calling OpenAI...
[ExecutorNode] LLM Decision:
  Tool: find_elements
  Reasoning: Need to find all links to find Treaty of London
[ExecutorNode] Executing: find_elements
Result: Found 259 elements matching "a"

═══ ITERATION 3 ═══
[ExecutorNode] Calling OpenAI...
[ExecutorNode] LLM Decision:
  Tool: click
  Reasoning: Found Treaty of London link, now click it
[ExecutorNode] Executing: click
Result: Clicked element: a:has-text("First Treaty of London")

═══ ITERATION 4 ═══
[ExecutorNode] Calling OpenAI...
[ExecutorNode] LLM Decision:
  Tool: complete
  Reasoning: Successfully navigated to Treaty of London page
  is_complete: true
[ExecutorNode] ✓ Task completed via 'complete' tool

EXECUTOR COMPLETE
Total iterations: 4
Final URL: https://en.wikipedia.org/wiki/First_Treaty_of_London
```

## Understanding the Loop

### Each Iteration Does This:

1. **Get LLM Decision**
   - Pass current state to OpenAI
   - Ask "What tool to call next?"
   - Get back: {tool_name, parameters, reasoning, is_complete}

2. **Execute Tool**
   - Call the tool (navigate, click, find_elements, etc)
   - Get result
   - Record in state

3. **Update State**
   - Save what happened
   - Refresh page structure
   - Keep action history

4. **Check Completion**
   - If `is_complete=true` → exit loop
   - If max iterations → exit loop
   - If error → exit loop
   - Otherwise → next iteration

## Available Tools

The LLM can call any of these tools:

- `navigate(url)` - Go to URL
- `get_page_state()` - Get URL, title, viewport
- `observe_page()` - Get page structure
- `find_elements(selector)` - Find all matching
- `find_element(selector)` - Find first
- `click(selector)` - Click element
- `type(selector, text)` - Type in input
- `scroll(direction, amount)` - Scroll page
- `get_page_text()` - Extract text
- `wait_for_text(text, timeout)` - Wait for text
- `complete(summary)` - Mark task done

## State Example

Here's what the LLM sees:

```json
{
  "prompt": "Navigate to Wikipedia and find treaty",
  "current_url": "https://en.wikipedia.org/wiki/Main_Page",
  "page_title": "Wikipedia, the free encyclopedia",
  "page_structure": {
    "buttons_count": 2,
    "links_count": 259,
    "button_texts": ["Search", "hide"],
    "link_texts": ["Jump to content", "Donate", ...]
  },
  "actions_taken": [
    {
      "tool": "navigate",
      "parameters": { "url": "https://en.wikipedia.org" },
      "result": "Navigated to https://en.wikipedia.org/wiki/Main_Page",
      "timestamp": 1716000000
    }
  ],
  "iteration": 1
}
```

## Troubleshooting

### Multiple Browser Windows

If two windows open, it's because:
- You're running multiple test files
- Tests aren't sharing the singleton

**Fix:** Run a single test file:
```bash
npm test -- tests/poc/executor.test.ts
```

### OpenAI API Error

```
Error: OpenAI API error: {"error": {"message": "Incorrect API key"}}
```

**Fix:** Check your API key:
```bash
echo $OPENAI_API_KEY  # Should print sk-...
```

### LLM Not Making Progress

The LLM might loop without completing. This could mean:
- The goal is too vague
- The LLM doesn't understand what's available
- The state isn't being updated properly

**Fix:** Check the logs to see what decisions the LLM is making.

### Slow Execution

Each iteration calls OpenAI which takes ~1-2 seconds. For a 5-iteration task:
- 5 × 2 seconds = 10 seconds
- Plus tool execution time

This is normal and expected.

## Cost

Using `gpt-4o-mini` (cheapest model):
- ~$0.15 per million input tokens
- ~$0.60 per million output tokens
- Typical task: 2-10 iterations × ~200 tokens = ~400 tokens = ~$0.00006

Very cheap!

## Next Steps

After POC is working:

1. **Add more tools** - Whatever else you need (email, database, etc)
2. **Better state** - Add screenshots, form detection, etc
3. **Error recovery** - Automatic retry on failures
4. **Caching** - Cache page observations
5. **Monitoring** - Track all LLM decisions
6. **Vision** - Use GPT-4V to see screenshots

## Architecture

```
BrowserNode (tool execution layer)
    ↑
    │ commands
    │
ExecutorNode (OODA loop / decision maker)
    ↑
    │ prompts
    │
OpenAI LLM (reasoning layer)
```

**Key principle:** No logic in executor. Executor just:
1. Reads state
2. Asks LLM
3. Executes result
4. Saves state
5. Repeat

All intelligence in the LLM.

## Files

- `poc/nodes/ExecutorNode.ts` - The OODA loop implementation
- `poc/nodes/BrowserNode.ts` - Browser automation tools
- `tests/poc/executor.test.ts` - Example usage
- `EXECUTOR_ARCHITECTURE.md` - Detailed design docs
