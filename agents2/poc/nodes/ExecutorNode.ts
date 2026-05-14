import {
  BrowserNode,
  PageObservation,
  PageNode,
} from "./BrowserNode";
import { PageTreeAnalyzer } from "./PageTreeAnalyzer";

// Plan step (Phase 2: Planning)
export type PlanStep =
  | { step: 'navigate'; url: string; reason: string }
  | { step: 'extract'; selector: string; schema: Record<string, string>; reason: string }
  | { step: 'click'; target: string; reason: string }
  | { step: 'scroll'; direction: 'up' | 'down'; amount?: number; reason: string };

// Final result returned to user
export interface TaskResult {
  goal: string;
  success: boolean;
  summary: string;
  data: Record<string, string>[];
  currentUrl: string;
  stepsExecuted: number;
  llmCallsMade: number;
}

export class ExecutorNode {
  private browserNode: BrowserNode;
  private openaiApiKey: string;
  private model: string = "gpt-4o-mini";
  private treeAnalyzer: PageTreeAnalyzer;

  constructor(browserNode: BrowserNode, openaiApiKey: string) {
    this.browserNode = browserNode;
    this.openaiApiKey = openaiApiKey;
    this.treeAnalyzer = new PageTreeAnalyzer(browserNode);
  }

  async execute(prompt: string): Promise<TaskResult> {
    console.log("\n========================================");
    console.log("EXECUTOR STARTING - PLAN-EXECUTE MODE");
    console.log("========================================\n");
    console.log(`Goal: ${prompt}\n`);

    let llmCallsMade = 0;
    let stepsExecuted = 0;
    let extractedData: Record<string, string>[] = [];
    let currentUrl = "";

    try {
      // Open browser if needed
      if (!this.browserNode.isOpen()) {
        await this.browserNode.openBrowser(false);
      }

      // Extract URL from prompt if present
      let targetUrl: string | null = null;
      const urlMatch = prompt.match(
        /(?:https?:\/\/[^\s]+|(?:www\.|[a-z]+\.)[a-z0-9.-]+(?:\.[a-z]{2,})?)/i
      );
      if (urlMatch) {
        targetUrl = urlMatch[0];
        if (!targetUrl.startsWith("http")) {
          targetUrl = "https://" + targetUrl;
        }
      }

      // Phase 1: Build page tree
      if (targetUrl) {
        await this.browserNode.navigate(targetUrl);
        stepsExecuted++;
      }

      // Force rebuild tree if CAPTCHA was waited for (page changed)
      const forceRebuild = this.browserNode.wasCaptchaWaitedFor();
      const pageTree = await this.treeAnalyzer.buildPageTree(2, undefined, true, forceRebuild);
      currentUrl = (await this.browserNode.getPageState()).url;

      console.log("\n[Phase 1 Complete] Page tree built");
      this.treeAnalyzer.printTree(pageTree);

      // Phase 2: Plan execution using tree
      console.log("\n[Phase 2] Generating plan with LLM...");
      llmCallsMade++;

      const plan = await this.planExecutionWithTree(pageTree, prompt);
      console.log(`Plan generated: ${plan.length} steps`);
      plan.forEach((step, i) => {
        console.log(
          `  ${i + 1}. ${step.step.toUpperCase()} - ${step.reason}`
        );
      });

      // Phase 3: Execute plan
      console.log("\n[Phase 3] Executing plan...");
      for (const step of plan) {
        const result = await this.executeStep(step);
        if (result.success) {
          stepsExecuted++;
          if (result.data && Array.isArray(result.data)) {
            extractedData = result.data;
          }
          console.log(`  ✓ ${step.step}: ${result.message}`);
        } else {
          console.log(`  ✗ ${step.step}: ${result.message}`);
        }
      }

      // Phase 4: Retry if extraction failed (without navigation)
      if (extractedData.length === 0 && plan.some((s) => s.step === "extract")) {
        console.log("\n[Phase 4] Retrying with refined selectors (no reload)...");
        llmCallsMade++;

        // Rebuild tree (may have changed since content loaded)
        const updatedTree = await this.treeAnalyzer.buildPageTree(2, undefined, false);
        const retryPlan = await this.planExecutionWithTree(updatedTree, prompt);

        for (const step of retryPlan) {
          // Skip navigate steps on retry - we're already on the page
          if (step.step === "navigate") {
            console.log(`  ⊘ Skipping navigate (already on page)`);
            continue;
          }

          const result = await this.executeStep(step);
          if (result.success && result.data) {
            extractedData = result.data;
            stepsExecuted++;
          }
        }
      }

      // Phase 5: Format result
      const summary = this.formatMarkdown(prompt, extractedData, currentUrl, stepsExecuted, llmCallsMade);
      currentUrl = (await this.browserNode.getPageState()).url;

      return {
        goal: prompt,
        success: extractedData.length > 0 || stepsExecuted > 0,
        summary,
        data: extractedData,
        currentUrl,
        stepsExecuted,
        llmCallsMade,
      };
    } catch (error) {
      console.error("[ExecutorNode] Error:", error);
      currentUrl = (await this.browserNode.getPageState()).url;
      return {
        goal: prompt,
        success: false,
        summary: `Error: ${String(error)}`,
        data: extractedData,
        currentUrl,
        stepsExecuted,
        llmCallsMade,
      };
    }
  }

  private async planExecution(
    obs: PageObservation,
    goal: string
  ): Promise<PlanStep[]> {
    const systemPrompt = `You are a browser automation planner. Given a page observation and a goal,
generate a JSON array of steps to accomplish the goal.

Available step types:
- navigate: {step: "navigate", url: "...", reason: "..."}
- extract: {step: "extract", selector: "...", schema: {...}, reason: "..."}
- click: {step: "click", target: "...", reason: "..."}
- scroll: {step: "scroll", direction: "up"|"down", amount: 500, reason: "..."}

For extract steps:
- selector: CSS selector matching containers (e.g., "article", ".story-card")
- schema: Object mapping field names to CSS sub-selectors (e.g., {"title": "h2", "url": "a[href]", "date": ".date"})
- Use "a[href]" or "a" in schema to extract link URLs

Return ONLY a valid JSON array of steps. No explanation.`;

    const userPrompt = `Page Observation:
${JSON.stringify(obs, null, 2)}

Goal: ${goal}

Generate the complete execution plan as a JSON array.`;

    console.log("[LLM] Planning with gpt-4o-mini...");
    console.log(`[LLM] Observation size: ${JSON.stringify(obs).length} chars`);

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI error: ${response.statusText}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const content = data.choices[0].message.content;

      console.log("[LLM] Response:", content);

      // Parse JSON array from response
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error("Could not parse JSON array from LLM response");
      }

      const plan = JSON.parse(jsonMatch[0]) as PlanStep[];
      return plan;
    } catch (error) {
      console.error("[ExecutorNode] Planning error:", error);
      throw error;
    }
  }

  private async planExecutionWithTree(
    tree: PageNode,
    goal: string
  ): Promise<PlanStep[]> {
    // Find repeated containers (likely data containers like articles, products)
    const repeatedNodes = this._findRepeatedNodes(tree);

    const treeDescription = this._describeTree(tree, repeatedNodes);

    const systemPrompt = `You are a browser automation planner. Given a page tree structure and a goal,
generate a JSON array of steps to accomplish the goal.

The page tree shows the hierarchy of elements on the page. "repeated" nodes contain multiple similar items
(like articles, products, search results). When extracting data from repeated nodes:
- selector: the CSS selector for the repeated container (provided in the tree)
- schema: map field names to their sub-selectors within each item
  The structure object shows you what fields are available and which CSS selectors find them.

Available step types:
- navigate: {step: "navigate", url: "...", reason: "..."}
- extract: {step: "extract", selector: "...", schema: {...}, reason: "..."}
- click: {step: "click", target: "...", reason: "..."}
- scroll: {step: "scroll", direction: "up"|"down", amount: 500, reason: "..."}

For extract steps targeting repeated containers:
- Use the selector from the tree (e.g., "article.article-container")
- Use the structure field names and selectors provided in the tree
- Create schema that maps desired fields to their selectors

Return ONLY a valid JSON array of steps. No explanation.`;

    const userPrompt = `Page Tree Structure:
${treeDescription}

Goal: ${goal}

Generate the complete execution plan as a JSON array.`;

    console.log("[LLM] Planning with page tree (gpt-4o-mini)...");
    console.log(`[LLM] Tree description size: ${treeDescription.length} chars`);

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI error: ${response.statusText}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const content = data.choices[0].message.content;

      console.log("[LLM] Response:", content);

      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error("Could not parse JSON array from LLM response");
      }

      const plan = JSON.parse(jsonMatch[0]) as PlanStep[];
      return plan;
    } catch (error) {
      console.error("[ExecutorNode] Tree planning error:", error);
      throw error;
    }
  }

  private _findRepeatedNodes(node: PageNode, repeated: PageNode[] = []): PageNode[] {
    if (node.type === "repeated") {
      repeated.push(node);
    }
    if (node.children) {
      for (const child of node.children) {
        this._findRepeatedNodes(child, repeated);
      }
    }
    return repeated;
  }

  private _describeTree(tree: PageNode, repeatedNodes: PageNode[]): string {
    let description = `Page Tree:\n`;
    description += `- URL: ${tree.selector}\n`;
    description += `- Root: ${tree.tag} (${tree.childCount} children)\n\n`;

    if (repeatedNodes.length > 0) {
      description += `Repeated Containers (likely data sources):\n`;
      for (const node of repeatedNodes) {
        description += `\n  Selector: "${node.selector}"\n`;
        description += `  Preview: ${node.preview.substring(0, 100)}\n`;

        if (node.structure) {
          description += `  Available Fields:\n`;
          for (const [fieldName, fieldInfo] of Object.entries(node.structure)) {
            description += `    - ${fieldName}: ${fieldInfo.selector}\n`;
            description += `      Sample: "${fieldInfo.sample}"\n`;
          }
        }
      }
    }

    description += `\n\nPage Structure (top 3 levels):\n`;
    description += this._formatTreeForLLM(tree, 0, 3);

    return description;
  }

  private _formatTreeForLLM(
    node: PageNode,
    indent: number,
    maxDepth: number
  ): string {
    if (indent > maxDepth) return "";

    const prefix = "  ".repeat(indent);
    const marker =
      node.type === "repeated"
        ? "🔁"
        : node.type === "section"
          ? "📦"
          : "📄";

    let result = `${prefix}${marker} ${node.selector} [${node.type}]\n`;

    if (node.children && indent < maxDepth) {
      for (const child of node.children.slice(0, 2)) {
        result += this._formatTreeForLLM(child, indent + 1, maxDepth);
      }
    }

    return result;
  }

  private async executeStep(
    step: PlanStep
  ): Promise<{ success: boolean; message: string; data?: Record<string, string>[] }> {
    try {
      switch (step.step) {
        case "navigate": {
          await this.browserNode.navigate(step.url);
          return { success: true, message: `Navigated to ${step.url}` };
        }

        case "extract": {
          const results = await this.browserNode.extractWithSchema(
            step.selector,
            step.schema
          );
          if (results.length === 0) {
            return { success: false, message: "Extraction returned 0 records" };
          }
          return {
            success: true,
            message: `Extracted ${results.length} records`,
            data: results,
          };
        }

        case "click": {
          await this.browserNode.click(step.target);
          return { success: true, message: `Clicked ${step.target}` };
        }

        case "scroll": {
          await this.browserNode.scroll(step.direction, step.amount || 500);
          return { success: true, message: `Scrolled ${step.direction}` };
        }

        default: {
          return { success: false, message: "Unknown step type" };
        }
      }
    } catch (error) {
      return { success: false, message: `Error: ${String(error)}` };
    }
  }

  private formatMarkdown(
    goal: string,
    data: Record<string, string>[],
    url: string,
    stepsExecuted: number,
    llmCalls: number
  ): string {
    let markdown = `## ${goal}\n\n`;
    markdown += `**Navigated to:** ${url}\n\n`;

    if (data.length === 0) {
      markdown += `*No data extracted*\n\n`;
    } else {
      data.forEach((record, i) => {
        markdown += `${i + 1}. `;

        // Try to find a title-like field
        const title =
          record.title ||
          record.headline ||
          record.name ||
          record.subject ||
          Object.values(record)[0];

        markdown += `**${title}**`;

        // Add other fields as a list
        Object.entries(record).forEach(([key, value]) => {
          if (key !== "title" && key !== "headline" && key !== "name") {
            if (value.startsWith("http")) {
              markdown += ` — [Link](${value})`;
            } else if (key.toLowerCase().includes("date") ||
              key.toLowerCase().includes("time")) {
              markdown += ` — ${value}`;
            }
          }
        });

        markdown += "\n";
      });
    }

    markdown += `\n---\n`;
    markdown += `✓ Completed in ${stepsExecuted} steps · ${llmCalls} LLM call${llmCalls !== 1 ? "s" : ""}\n`;

    return markdown;
  }
}
