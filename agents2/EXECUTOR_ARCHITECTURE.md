# ExecutorNode Architecture - OODA Loop Brain

## Overview

ExecutorNode implements an **OODA Loop** (Observe, Orient, Decide, Act) that uses OpenAI to drive browser automation decisions. It's a pure orchestration layer with no tool-specific logic.

```
┌─────────────────────────────────────────────────────────────┐
│                     OODA Loop Executor                       │
│                                                               │
│  1. OBSERVE: Read current state                              │
│  2. ORIENT: Ask LLM "What's the most important tool?"       │
│  3. DECIDE: LLM returns {tool, parameters, is_complete}     │
│  4. ACT: Execute tool, update state                          │
│  └─> Repeat until is_complete = true                        │
└─────────────────────────────────────────────────────────────┘
```

## Data Flow

```
User Prompt
    ↓
ExecutorNode.execute(prompt)
    ↓
[LOOP START]
    ↓
1. observePageStructure() → Update state
    ↓
2. LLM.askQuestion(state, tools) → "What's the next tool?"
    ↓
3. Parse LLM response → {tool_name, parameters, is_complete}
    ↓
4. executeTool(tool_name, parameters) → result
    ↓
5. Update state with result
    ↓
6. Record action in state.actions_taken
    ↓
[Check is_complete or max iterations]
    ↓
[LOOP END]
    ↓
Return final ExecutionState
```

## Key Concepts

### ExecutionState
The single source of truth - contains everything the LLM needs to make decisions:

```typescript
{
  prompt: "user's goal",
  current_url: "https://...",
  page_title: "...",
  page_structure: {
    buttons_count: 5,
    links_count: 42,
    button_texts: ["Search", "Sign In"],
    link_texts: ["Home", "About"],
    // ... more
  },
  found_elements: {
    "a.treaty": [ElementInfo[], ...],
    "button.submit": [ElementInfo[], ...]
  },
  actions_taken: [
    { tool: "navigate", parameters: {...}, result: "...", timestamp: ... },
    { tool: "click", parameters: {...}, result: "...", timestamp: ... },
    // ... history of all actions
  ],
  extracted_data: {
    page_text: "...",
    // ... any extracted data
  },
  iteration: 5
}
```

### LLM Prompt Structure

Every iteration, the LLM gets the same question with different context:

```
System: "You are a browser automation agent. Given the state and available tools, 
         what is the most important tool to call next?"

User: {
  goal: "<user's prompt>",
  current_state: <ExecutionState>,
  available_tools: [<ToolDefinitions>]
}

Expected Response: {
  "tool_name": "navigate",
  "parameters": { "url": "..." },
  "reasoning": "Why this tool is important",
  "is_complete": false
}
```

### Tool Discovery

Tools are discovered by listing all available operations:

```typescript
// Each tool definition includes:
{
  name: "navigate",
  description: "Navigate to a URL",
  parameters: {
    url: { type: "string", description: "..." }
  }
}
```

**No tool-specific logic exists in ExecutorNode.** All logic is generic:
- Call this tool with these parameters
- Get result
- Put result in state
- Ask LLM again

## Architecture Principles

### 1. **Pure Orchestration**
- No business logic about what tools should do
- No conditional branching based on results
- No hardcoded sequences

### 2. **LLM as Decision Maker**
- Every decision comes from LLM
- Same question every iteration
- Context (state) changes, decisions adapt

### 3. **State-Driven**
- All decisions based on current state
- Each action updates state
- Full action history in state

### 4. **Tool Agnostic**
- Tools discovered dynamically
- Can add/remove tools without changing executor
- New tools automatically available to LLM

### 5. **Stateless Tool Execution**
- Tools don't know about executor
- Tools don't make decisions
- Tools only: execute, return result

## Usage

### Setup

```bash
# Set your OpenAI API key
export OPENAI_API_KEY=sk-...

# Install deps
npm install
```

### Running the Executor

```typescript
import { BrowserNode } from "./poc/nodes/BrowserNode";
import { ExecutorNode } from "./poc/nodes/ExecutorNode";

const browserNode = BrowserNode.getInstance();
const executor = new ExecutorNode(browserNode, process.env.OPENAI_API_KEY!);

const finalState = await executor.execute(
  "Navigate to Wikipedia and click on the Treaty of London link"
);

console.log(`Final URL: ${finalState.current_url}`);
console.log(`Actions: ${finalState.actions_taken.length}`);
console.log(`Iterations: ${finalState.iteration}`);
```

### Running Tests

```bash
# With OpenAI API key set
npm test -- tests/poc/executor.test.ts
```

## Available Tools

The executor automatically makes these tools available to the LLM:

- `navigate` - Go to a URL
- `get_page_state` - Get URL, title, viewport
- `observe_page` - Get page structure
- `find_elements` - Find all matching elements
- `find_element` - Find first matching element
- `click` - Click an element
- `type` - Type text into input
- `scroll` - Scroll page
- `get_page_text` - Extract all text
- `wait_for_text` - Wait for text to appear
- `complete` - Mark task complete

## State Updates

### After Each Tool Execution

```typescript
// 1. Record the action
state.actions_taken.push({
  tool: decision.tool_name,
  parameters: decision.parameters,
  result: toolResult,
  timestamp: Date.now(),
});

// 2. Update page structure
const pageState = await browserNode.getPageState();
state.current_url = pageState.url;
state.page_title = pageState.title;

const pageModel = await browserNode.observePageStructure();
state.page_structure = {
  buttons_count: pageModel.buttons.length,
  links_count: pageModel.links.length,
  // ... etc
};
```

## Loop Termination

The loop terminates when:

1. LLM sets `is_complete: true` (normal completion)
2. LLM uses `complete` tool (explicit completion)
3. Max iterations reached (safety limit)
4. Error occurs (logs and breaks)

## Cost Optimization

- Uses `gpt-4o-mini` (cheapest OpenAI model)
- State includes only necessary information
- Minimal token usage per iteration

## Example Execution Flow

### Prompt
"Navigate to Wikipedia and find the Treaty of London link, then click it"

### Iteration 1
```
State: empty
LLM: "navigate" to Wikipedia
Execute: navigate(url)
State: {url: https://en.wikipedia.org, page_structure: {...}}

Iteration 2
State: on Wikipedia main page
LLM: "find_elements" to get treaty links
Execute: find_elements("a") 
State: {found_elements: {a: [...]}, ...}

Iteration 3
State: have all links
LLM: "click" First Treaty of London
Execute: click(selector)
State: {current_url: /wiki/First_Treaty, ...}

Iteration 4
State: on treaty page
LLM: "complete" the task
Execute: complete()
State: {is_complete: true}
```

## Productionalization Roadmap

Current POC → Production system:

1. **State Persistence** - Save state to database
2. **Tool Registry** - External tool definition registry
3. **Error Recovery** - Retry logic, fallback strategies
4. **Monitoring** - Log all LLM decisions and costs
5. **Caching** - Cache page observations
6. **Parallelization** - Multiple parallel executors
7. **Custom Tools** - User-defined tools
8. **Vision Support** - Screenshot analysis with GPT-4V
9. **Multi-page** - Coordinate across multiple pages
10. **Human Review** - Require approval for certain actions

## Design Rationale

### Why OODA Loop?
- Mimics human decision-making
- Adapts to changing conditions
- Handles unexpected states
- Simple to understand and extend

### Why Separate BrowserNode?
- Clean separation of concerns
- BrowserNode is reusable for other executors
- No coupling between browser and decision logic

### Why State-Based?
- LLM context is clear and complete
- Easy to debug (see full history)
- Can implement undo/redo
- Enables state validation

### Why No Tool Logic?
- Single responsibility principle
- Easy to add new tools
- LLM can discover and use tools without modification
- Tools remain generic and reusable

## Testing

```bash
# Run all executor tests
npm test -- tests/poc/executor.test.ts

# Run with detailed output
npm test -- tests/poc/executor.test.ts --reporter=verbose
```

Browser window opens during tests so you can watch the automation in real-time.
