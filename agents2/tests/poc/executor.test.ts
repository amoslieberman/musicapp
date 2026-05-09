import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";
import { ExecutorNode } from "../../poc/nodes/ExecutorNode";

describe("ExecutorNode - OODA Loop Brain", () => {
  let browserNode: BrowserNode;
  let executor: ExecutorNode;
  let isFirstTest = true;

  beforeAll(async () => {
    console.log("\n========================================");
    console.log("EXECUTOR TEST SETUP");
    console.log("========================================\n");

    browserNode = BrowserNode.getInstance();

    // Check for OpenAI API key
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error(
        "OPENAI_API_KEY environment variable not set. Run: export OPENAI_API_KEY=sk-..."
      );
    }

    executor = new ExecutorNode(browserNode, apiKey);

    // Open browser ONLY once per test suite
    if (!browserNode.isOpen()) {
      await browserNode.openBrowser(false);
      console.log("✓ Browser opened in non-headless mode (single instance)\n");
    } else {
      console.log("✓ Using existing browser instance\n");
    }
  });

  afterAll(async () => {
    console.log("\n========================================");
    console.log("EXECUTOR TEST CLEANUP");
    console.log("========================================\n");
    console.log("Browser window remains open for inspection\n");
  });

  describe("OODA Loop Execution", () => {
    it("should navigate to Wikipedia and find treaty link", async () => {
      console.log("\n--- Test 1: Navigate & Find Treaty Link ---\n");

      const prompt =
        "Navigate to Wikipedia main page and find a link about the Treaty of London, then click on it";

      const finalState = await executor.execute(prompt);

      console.log("\n📊 FINAL STATE SUMMARY:");
      console.log(`  URL: ${finalState.current_url}`);
      console.log(`  Title: ${finalState.page_title}`);
      console.log(`  Iterations: ${finalState.iteration}`);
      console.log(`  Actions taken: ${finalState.actions_taken.length}`);
      console.log(`  Actions:`);
      finalState.actions_taken.forEach((action, i) => {
        console.log(`    ${i + 1}. ${action.tool} - ${action.result}`);
      });
      console.log();

      expect(finalState.current_url).toBeDefined();
      expect(finalState.iteration).toBeGreaterThan(0);
      expect(finalState.iteration).toBeLessThanOrEqual(20);
    }, 180000); // 3 minutes max

    it("should search and extract data from a page", async () => {
      console.log("\n--- Test 2: Extract Page Data ---\n");

      const prompt =
        "Go to example.com, observe the page structure, and extract all text content";

      const finalState = await executor.execute(prompt);

      console.log("\n📊 FINAL STATE:");
      console.log(`  URL: ${finalState.current_url}`);
      console.log(`  Actions: ${finalState.actions_taken.length}`);
      console.log(`  Extracted data keys: ${Object.keys(finalState.extracted_data)}`);
      console.log();

      expect(finalState.current_url).toContain("example.com");
      expect(finalState.extracted_data).toBeDefined();
    }, 120000); // 2 minutes max
  });

  describe("State Management", () => {
    it("should maintain execution state across iterations", async () => {
      console.log("\n--- Test 3: State Maintenance ---\n");

      const prompt = "Navigate to example.com and observe the page";

      const finalState = await executor.execute(prompt);

      // Check state structure
      expect(finalState.prompt).toBe(prompt);
      expect(finalState.current_url).toBeDefined();
      expect(finalState.page_title).toBeDefined();
      expect(Array.isArray(finalState.actions_taken)).toBe(true);
      expect(Array.isArray(finalState.exploration_path)).toBe(true);
      expect(Array.isArray(finalState.recent_discoveries)).toBe(true);

      console.log("\n✓ State structure verified\n");
    }, 120000);
  });
});
