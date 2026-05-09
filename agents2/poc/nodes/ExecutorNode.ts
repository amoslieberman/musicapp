import {
  BrowserNode,
  ElementInfo,
  ExploredNode,
  PageStructureNode,
} from "./BrowserNode";
import { PageModel } from "./PageModel";

// Tool schema that LLM will work with
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

// LLM response structure
export interface LLMToolDecision {
  tool_name: string;
  parameters: Record<string, unknown>;
  reasoning: string;
  is_complete: boolean;
}

// Execution state that gets passed to LLM
export interface ExecutionState {
  prompt: string;
  current_url: string;
  page_title: string;
  exploration_path: string[];
  recent_discoveries: Array<{
    selector: string;
    type: string;
    text_preview: string;
    extracted: boolean;
  }>;
  actions_taken: Array<{
    tool: string;
    parameters: Record<string, unknown>;
    result: string;
    timestamp: number;
  }>;
  extracted_data: Record<string, unknown>;
  iteration: number;
  recent_failed_attempts?: Array<{
    tool: string;
    parameters: string;
    attempt_count: number;
  }>;
}

export class ExecutorNode {
  private browserNode: BrowserNode;
  private openaiApiKey: string;
  private model: string = "gpt-4o-mini"; // Cheapest model
  private state: ExecutionState;
  private toolDefinitions: ToolDefinition[] = [];
  private maxIterations: number = 20;

  constructor(browserNode: BrowserNode, openaiApiKey: string) {
    this.browserNode = browserNode;
    this.openaiApiKey = openaiApiKey;
    this.state = {
      prompt: "",
      current_url: "",
      page_title: "",
      exploration_path: ["body"],
      recent_discoveries: [],
      actions_taken: [],
      extracted_data: {},
      iteration: 0,
      recent_failed_attempts: [],
    };
  }

  // Discover available tools by reflecting on BrowserNode methods
  private discoverTools(): ToolDefinition[] {
    const tools: ToolDefinition[] = [
      {
        name: "navigate",
        description: "Navigate to a URL",
        parameters: {
          url: { type: "string", description: "URL to navigate to" },
        },
      },
      {
        name: "get_page_state",
        description: "Get current page state (URL, title, viewport)",
        parameters: {},
      },
      {
        name: "explore_node",
        description:
          "Explore immediate children of a DOM node (breadth-first). Returns preview of each child.",
        parameters: {
          selector: {
            type: "string",
            description:
              'CSS selector of the node to explore (e.g., "body", "main", ".content")',
          },
        },
      },
      {
        name: "get_node_content",
        description:
          "Get full text content of a specific DOM node (depth-first dive). Use after explore_node to get details.",
        parameters: {
          selector: {
            type: "string",
            description: "CSS selector of the node to get content from",
          },
        },
      },
      {
        name: "find_nodes",
        description:
          "Find all nodes matching a CSS selector or text pattern. Searches across the page.",
        parameters: {
          pattern: {
            type: "string",
            description:
              "CSS selector or text pattern to search for (e.g., 'h2', 'article', 'news')",
          },
          scope: {
            type: "string",
            description: "Limit search to a specific scope (default: 'body')",
          },
        },
      },
      {
        name: "get_page_structure",
        description:
          "Get the DOM structure of a section showing tags, classes, IDs, and preview text. Use when you need to understand what HTML elements are available.",
        parameters: {
          selector: {
            type: "string",
            description:
              "CSS selector of the parent element to explore (default: 'body')",
          },
        },
      },
      {
        name: "inspect_element",
        description:
          "Inspect a specific element to see its full HTML, classes, attributes, and text content. Use when you found an element but need to understand its structure.",
        parameters: {
          selector: {
            type: "string",
            description: "CSS selector of the element to inspect",
          },
        },
      },
      {
        name: "find_clickable",
        description:
          "Find all clickable elements (links, buttons) within a container element. Use this when you need to click on something nested inside another element.",
        parameters: {
          selector: {
            type: "string",
            description:
              "CSS selector of the container to search for clickable elements",
          },
        },
      },
      {
        name: "navigate_to_link",
        description:
          "Navigate to the first link found within an element. Use this when an article or container has a link you need to follow.",
        parameters: {
          selector: {
            type: "string",
            description: "CSS selector of the element containing the link",
          },
        },
      },
      {
        name: "extract_structured",
        description:
          "Extract structured data from multiple elements using a schema (e.g., extract headlines, URLs, dates from articles)",
        parameters: {
          selector: {
            type: "string",
            description:
              "CSS selector matching multiple containers (e.g., 'article', '.news-item')",
          },
          schema: {
            type: "object",
            description:
              'Field names mapped to CSS selectors (e.g., {"title": "h2", "url": "a.link", "date": ".published"})',
          },
        },
      },
      {
        name: "click",
        description: "Click on an element",
        parameters: {
          selector: {
            type: "string",
            description: "CSS selector of element to click",
          },
        },
      },
      {
        name: "type",
        description: "Type text into an input field",
        parameters: {
          selector: {
            type: "string",
            description: "CSS selector of input element",
          },
          text: { type: "string", description: "Text to type" },
        },
      },
      {
        name: "scroll",
        description: "Scroll the page",
        parameters: {
          direction: {
            type: "string",
            enum: ["up", "down"],
            description: "Direction to scroll",
          },
          amount: {
            type: "number",
            description: "Pixels to scroll (default 500)",
          },
        },
      },
      {
        name: "wait_for_text",
        description: "Wait for text to appear on the page",
        parameters: {
          text: { type: "string", description: "Text to wait for" },
          timeout: {
            type: "number",
            description: "Timeout in milliseconds (default 5000)",
          },
        },
      },
      {
        name: "complete",
        description: "Mark the task as complete with a summary of results",
        parameters: {
          summary: {
            type: "string",
            description: "Summary of what was accomplished and data extracted",
          },
        },
      },
    ];

    return tools;
  }

  // Update state from page
  private async updateStateFromPage(): Promise<void> {
    try {
      const pageState = await this.browserNode.getPageState();
      this.state.current_url = pageState.url;
      this.state.page_title = pageState.title;
    } catch (error) {
      console.log("[ExecutorNode] Could not update page state:", error);
    }
  }

  // Call OpenAI to get next tool to use
  private async getNextTool(): Promise<LLMToolDecision> {
    const systemPrompt = `You are a browser automation agent that explores web pages like a tree and extracts data incrementally.

CORE STRATEGY - Tree-Based Exploration:
The page is a tree structure. You explore it strategically:
1. BREADTH-FIRST: Use explore_node() to see what's available at the current level
2. DEPTH-FIRST: Use get_node_content() to dive into specific sections you care about
3. SEARCH: Use find_nodes() to locate specific elements (headlines, buttons, links)
4. INSPECT: Use inspect_element() to understand HTML structure when extraction fails
5. STRUCTURE: Use get_page_structure() to see available classes and IDs
6. EXTRACT: Use extract_structured() to get organized data from multiple items

CRITICAL: When extraction fails (0 records):
1. Use get_page_structure() to see what elements are actually available
2. Use inspect_element() to understand the HTML structure
3. Then extract_structured() with the correct selectors
DO NOT repeatedly call extract_structured() with the same parameters!

extract_structured SCHEMA FORMAT:
The schema maps field names to CSS selectors WITHIN the container:
  CORRECT: {"title": "h2", "url": "a[href]", "date": ".published"}
  WRONG:   {"title": "text", "url": "url"}

PATTERN FOR DATA EXTRACTION TASKS (e.g., "get 5 news stories"):
1. explore_node("body") or explore_node("main") to see top-level sections
2. If you see promising sections (like "story", "article", "news"):
   - Use inspect_element() on ONE of those sections to see its internal HTML
   - This shows you what child elements (h2, span, a) exist INSIDE
3. Then use extract_structured() with the correct nested selectors based on what you found
4. Example: if inspect shows <h2> inside <section>, use {"title":"h2","url":"a[href]"}
5. If extraction returns 0 records, use inspect_element() again to verify structure
6. DO NOT repeatedly call get_page_structure() - it only shows direct children, use inspect_element() instead
7. When you have enough data, call complete() with what you found

PATTERN FOR CLICKING NESTED ELEMENTS (articles, cards, etc):
1. find_nodes() to locate the container (article, card, etc)
2. If click() fails on the container:
   - Use find_clickable() to see what's clickable inside
   - Use navigate_to_link() to follow the link
   - OR use click() on the specific clickable element selector

PATTERN FOR FORM/INTERACTION TASKS:
1. find_nodes() to locate form fields or buttons
2. click() to interact
3. type() to fill fields
4. click() to submit

RESPOND ALWAYS with valid JSON (nothing else):
{
  "tool_name": "name_of_tool",
  "parameters": { "key": "value" },
  "reasoning": "Why this tool is the next step",
  "is_complete": true_or_false
}

RULES:
- Pick EXACTLY ONE tool per turn
- Set is_complete=true ONLY when you have fully accomplished the goal
- Never call the same tool twice with identical parameters in a row
- If a tool returns 0 results, change your approach (use inspect or structure tools)
- Use get_page_structure() when you need to understand available elements
- Use inspect_element() when you need to see actual HTML structure
- Your response must be valid JSON

WHEN TO SET is_complete=true:
- You have found and extracted all requested data (if you extracted 3+ records and user asked for 3, you're done)
- You have completed all requested interactions
- You have navigated to the requested location
- NO MORE WORK IS NEEDED to fulfill the goal

CRITICAL: If you've successfully extracted data multiple times and got the same results, CALL complete() NOW!
Example: "I've extracted 7 records matching the criteria. This is enough for the goal. Call complete()."`;

    const userPrompt = `Current Goal: ${this.state.prompt}

Current State:
${JSON.stringify(this.state, null, 2)}

Available Tools:
${JSON.stringify(this.toolDefinitions, null, 2)}

What is the most important tool to call next?`;

    console.log("\n[ExecutorNode] Calling OpenAI...");
    console.log(`[ExecutorNode] Iteration: ${this.state.iteration}`);

    // Log the request being sent
    const requestBody = {
      model: this.model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    };

    console.log("\n[OpenAI Request Details]");
    console.log(`Model: ${requestBody.model}`);
    console.log(`System prompt length: ${systemPrompt.length} chars`);
    console.log(`User prompt:\n${userPrompt}\n`);
    console.log(`State summary:`);
    console.log(`  - Iteration: ${this.state.iteration}`);
    console.log(`  - Current URL: ${this.state.current_url}`);
    console.log(`  - Actions taken: ${this.state.actions_taken.length}`);
    console.log(`  - Extracted records: ${Object.keys(this.state.extracted_data).length}`);

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`OpenAI API error: ${JSON.stringify(error)}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const content = data.choices[0].message.content;

      console.log("\n[OpenAI Response]");
      console.log(content);

      // Parse JSON response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error("Could not parse JSON from LLM response");
      }

      const decision = JSON.parse(jsonMatch[0]) as LLMToolDecision;
      console.log("\n[ExecutorNode] LLM Decision Parsed:");
      console.log(`  Tool: ${decision.tool_name}`);
      console.log(`  Reasoning: ${decision.reasoning}`);
      console.log(`  Complete: ${decision.is_complete}`);

      return decision;
    } catch (error) {
      console.error("[ExecutorNode] Error getting next tool:", error);
      throw error;
    }
  }

  // Execute a tool and return result
  private async executeTool(
    toolName: string,
    parameters: Record<string, unknown>
  ): Promise<string> {
    console.log(`\n[ExecutorNode] Executing: ${toolName}`);
    console.log(`[ExecutorNode] Parameters: ${JSON.stringify(parameters)}`);

    let result: string;

    try {
      switch (toolName) {
        case "navigate": {
          const url = parameters.url as string;
          await this.browserNode.navigate(url);
          result = `Navigated to ${url}`;
          break;
        }

        case "get_page_state": {
          const state = await this.browserNode.getPageState();
          result = JSON.stringify(state);
          break;
        }

        case "explore_node": {
          const selector = parameters.selector as string;
          const nodes = await this.browserNode.exploreNode(selector);

          this.state.exploration_path = [selector];
          this.state.recent_discoveries = nodes.map((n) => ({
            selector: n.selector,
            type: n.type,
            text_preview: n.text_preview,
            extracted: false,
          }));

          const summary = nodes
            .map((n) => `${n.type}: "${n.text_preview}"`)
            .join(" | ");
          result = `Found ${nodes.length} child nodes: ${summary}`;
          break;
        }

        case "get_node_content": {
          const selector = parameters.selector as string;
          const content = await this.browserNode.getNodeContent(selector);

          this.state.extracted_data[selector] = {
            text: content.text.substring(0, 2000),
            full_length: content.text.length,
          };

          result = `Retrieved ${content.text.length} characters from ${selector} (first 2000 stored)`;
          break;
        }

        case "find_nodes": {
          const pattern = parameters.pattern as string;
          const scope = (parameters.scope as string) || "body";
          const nodes = await this.browserNode.findNodes(pattern, scope);

          this.state.recent_discoveries = nodes.map((n) => ({
            selector: n.selector,
            type: n.type,
            text_preview: n.text_preview,
            extracted: false,
          }));

          const summary = nodes
            .map((n) => `${n.type}: "${n.text_preview}"`)
            .slice(0, 5)
            .join(" | ");
          result = `Found ${nodes.length} matching nodes: ${summary}`;
          break;
        }

        case "extract_structured": {
          const selector = parameters.selector as string;
          const schema = parameters.schema as Record<string, string>;
          const extracted =
            await this.browserNode.extractWithSchema(selector, schema);

          this.state.extracted_data.structured_results = extracted;

          const recordSummary = extracted
            .slice(0, 3)
            .map((r) => `"${Object.values(r).join(" - ")}"`)
            .join(", ");

          result = `Extracted ${extracted.length} records with fields: ${Object.keys(schema).join(", ")}. Sample: ${recordSummary}`;
          break;
        }

        case "get_page_structure": {
          const selector = (parameters.selector as string) || "body";
          const structure =
            await this.browserNode.getPageStructure(selector);

          const summary = structure
            .map(
              (n) =>
                `${n.tag}${n.classes.length > 0 ? `.${n.classes[0]}` : ""}${n.id ? `#${n.id}` : ""}`
            )
            .join(" | ");

          result = `Structure of ${selector}: ${summary}`;
          break;
        }

        case "inspect_element": {
          const selector = parameters.selector as string;
          const info = await this.browserNode.inspectElement(selector);

          if (info.tag === "not-found") {
            result = `Element not found: ${selector}`;
          } else {
            result = `${info.tag}${info.id ? `#${info.id}` : ""}${info.classes.length > 0 ? `.${info.classes.join(".")}` : ""} | Text: "${info.text.substring(0, 100)}" | Classes: ${info.classes.join(", ")}`;
          }
          break;
        }

        case "find_clickable": {
          const selector = parameters.selector as string;
          const clickables =
            await this.browserNode.findClickableElements(selector);

          if (clickables.length === 0) {
            result = `No clickable elements found in ${selector}`;
          } else {
            const summary = clickables
              .slice(0, 5)
              .map((c) => `${c.type}: "${c.text}"`)
              .join(" | ");
            result = `Found ${clickables.length} clickable elements: ${summary}`;
          }
          break;
        }

        case "navigate_to_link": {
          const selector = parameters.selector as string;
          const link = await this.browserNode.getFirstClickableLink(selector);

          if (link) {
            result = `Navigated to link from ${selector}: ${link}`;
          } else {
            result = `No clickable link found in ${selector}`;
          }
          break;
        }

        case "click": {
          const selector = parameters.selector as string;
          await this.browserNode.click(selector);
          result = `Clicked element: ${selector}`;
          break;
        }

        case "type": {
          const selector = parameters.selector as string;
          const text = parameters.text as string;
          await this.browserNode.type(selector, text);
          result = `Typed "${text}" into ${selector}`;
          break;
        }

        case "scroll": {
          const direction = parameters.direction as "up" | "down";
          const amount = (parameters.amount as number) || 500;
          await this.browserNode.scroll(direction, amount);
          result = `Scrolled ${direction} ${amount}px`;
          break;
        }


        case "wait_for_text": {
          const text = parameters.text as string;
          const timeout = (parameters.timeout as number) || 5000;
          const found = await this.browserNode.waitForText(text, timeout);
          result = found
            ? `Found text: "${text}"`
            : `Text not found: "${text}"`;
          break;
        }

        case "complete": {
          const summary = parameters.summary as string;
          result = `Task completed: ${summary}`;
          break;
        }

        default:
          result = `Unknown tool: ${toolName}`;
      }
    } catch (error) {
      result = `Error executing ${toolName}: ${error}`;
    }

    console.log(`[ExecutorNode] Result: ${result}`);
    return result;
  }

  // Main execution loop
  async execute(prompt: string): Promise<ExecutionState> {
    console.log("\n========================================");
    console.log("EXECUTOR STARTING");
    console.log("========================================\n");
    console.log(`[ExecutorNode] Goal: ${prompt}\n`);

    this.state.prompt = prompt;
    this.toolDefinitions = this.discoverTools();

    // Open browser if not already open
    if (!this.browserNode.isOpen()) {
      await this.browserNode.openBrowser(false); // visible mode
    }

    // Update initial state
    await this.updateStateFromPage();

    // Main OODA loop
    let shouldContinue = true;
    while (shouldContinue && this.state.iteration < this.maxIterations) {
      this.state.iteration++;
      console.log(`\n[ExecutorNode] ═══ ITERATION ${this.state.iteration} ═══`);

      try {
        // Get next tool decision from LLM
        const decision = await this.getNextTool();

        // Execute the tool
        const toolResult = await this.executeTool(
          decision.tool_name,
          decision.parameters
        );

        // Record action
        this.state.actions_taken.push({
          tool: decision.tool_name,
          parameters: decision.parameters,
          result: toolResult,
          timestamp: Date.now(),
        });

        // Detect loops: track repeated attempts
        const paramKey = JSON.stringify(decision.parameters);
        const attemptKey = `${decision.tool_name}:${paramKey}`;
        const existingAttempt = this.state.recent_failed_attempts?.find(
          (a) => a.tool === decision.tool_name && a.parameters === paramKey
        );

        if (
          toolResult.includes("0 records") ||
          toolResult.includes("No element") ||
          toolResult.includes("Retrieved 0")
        ) {
          if (existingAttempt) {
            existingAttempt.attempt_count++;
            if (existingAttempt.attempt_count > 2) {
              console.log(
                `\n[ExecutorNode] ⚠ LOOP DETECTION: "${decision.tool_name}" has been attempted ${existingAttempt.attempt_count} times with no results. Try a different approach.`
              );
            }
          } else {
            this.state.recent_failed_attempts?.push({
              tool: decision.tool_name,
              parameters: paramKey,
              attempt_count: 1,
            });
          }
        } else {
          this.state.recent_failed_attempts = this.state.recent_failed_attempts?.filter(
            (a) => !(a.tool === decision.tool_name && a.parameters === paramKey)
          );
        }

        // Update state from page
        await this.updateStateFromPage();

        // Check termination conditions
        if (decision.is_complete) {
          console.log(
            "\n[ExecutorNode] ✓ Task marked complete by LLM (is_complete=true)"
          );
          shouldContinue = false;
          break;
        }

        if (decision.tool_name === "complete") {
          console.log(
            "\n[ExecutorNode] ✓ Task completed via 'complete' tool"
          );
          shouldContinue = false;
          break;
        }

        // Check max iterations
        if (this.state.iteration >= this.maxIterations) {
          console.log(
            `\n[ExecutorNode] ⚠ Max iterations (${this.maxIterations}) reached`
          );
          shouldContinue = false;
          break;
        }

        // Small delay between iterations
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (error) {
        console.error("[ExecutorNode] ✗ Error in loop:", error);
        shouldContinue = false;
        break;
      }
    }

    // Final check
    if (this.state.iteration >= this.maxIterations) {
      console.log(
        `\n[ExecutorNode] ⚠ Stopped: Reached max iterations (${this.maxIterations})`
      );
    }

    console.log("\n========================================");
    console.log("EXECUTOR COMPLETE");
    console.log("========================================\n");
    console.log(`[ExecutorNode] Total iterations: ${this.state.iteration}`);
    console.log(`[ExecutorNode] Final URL: ${this.state.current_url}`);
    console.log(`[ExecutorNode] Actions taken: ${this.state.actions_taken.length}\n`);

    return this.state;
  }
}
