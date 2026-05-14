import {
  BrowserNode,
  PageObservation,
  PageNode,
} from "./BrowserNode";
import { PageTreeAnalyzer } from "./PageTreeAnalyzer";
import { PlannerNode, PlanStep } from "./PlannerNode";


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
  private planner: PlannerNode;
  private treeAnalyzer: PageTreeAnalyzer;

  constructor(browserNode: BrowserNode, openaiApiKey: string) {
    this.browserNode = browserNode;
    this.planner = new PlannerNode(openaiApiKey);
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

      const plan = await this.planner.plan(prompt, pageTree);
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
        const retryPlan = await this.planner.plan(prompt, updatedTree);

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
