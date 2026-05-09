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

      const result = await executor.execute(prompt);

      console.log("\n📊 RESULT SUMMARY:");
      console.log(`  URL: ${result.currentUrl}`);
      console.log(`  Steps: ${result.stepsExecuted}`);
      console.log(`  LLM calls: ${result.llmCallsMade}`);
      console.log(`  Success: ${result.success}`);
      console.log("\n📝 Summary:\n");
      console.log(result.summary);
      console.log();

      expect(result.currentUrl).toBeDefined();
      expect(result.stepsExecuted).toBeGreaterThan(0);
    }, 180000); // 3 minutes max

    it("should search and extract data from a page", async () => {
      console.log("\n--- Test 2: Extract Page Data ---\n");

      const prompt =
        "Go to example.com, observe the page structure, and extract all text content";

      const result = await executor.execute(prompt);

      console.log("\n📊 RESULT:");
      console.log(`  URL: ${result.currentUrl}`);
      console.log(`  Records extracted: ${result.data.length}`);
      console.log(`  Success: ${result.success}`);
      console.log();

      expect(result.currentUrl).toContain("example.com");
      expect(result.data).toBeDefined();
    }, 120000); // 2 minutes max
  });

  describe("Result Formatting", () => {
    it("should return a well-formatted TaskResult", async () => {
      console.log("\n--- Test 3: Result Formatting ---\n");

      const prompt = "Navigate to example.com";

      const result = await executor.execute(prompt);

      // Check result structure
      expect(result.goal).toBe(prompt);
      expect(result.currentUrl).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(typeof result.success).toBe("boolean");
      expect(typeof result.stepsExecuted).toBe("number");
      expect(typeof result.llmCallsMade).toBe("number");
      expect(Array.isArray(result.data)).toBe(true);

      console.log("\n✓ Result structure verified\n");
      console.log("Summary:\n", result.summary);
    }, 120000);
  });
});
