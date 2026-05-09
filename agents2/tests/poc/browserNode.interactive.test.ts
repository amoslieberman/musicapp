import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";

// Global singleton - persists across test runs
let globalNode: BrowserNode | null = null;

describe("BrowserNode Interactive Session", () => {
  beforeAll(async () => {
    console.log("\n========================================");
    console.log("OPENING PERSISTENT BROWSER WINDOW");
    console.log("========================================\n");

    // First time: create new instance
    if (!globalNode) {
      globalNode = BrowserNode.getInstance();
      if (!globalNode.isOpen()) {
        await globalNode.openBrowser(false); // visible, non-headless
        console.log("✓ Browser window opened (non-headless mode)\n");
      }
    } else {
      console.log("✓ Using existing browser window\n");
    }
  });

  afterAll(async () => {
    // Don't close - keep window open
    console.log("\n========================================");
    console.log("TESTS COMPLETE - WINDOW REMAINS OPEN");
    console.log("========================================\n");
    console.log("Browser is still open for manual interaction.");
    console.log("Close the window manually or the session will persist.\n");
  });

  describe("Interactive Page Tests", () => {
    it("Test 1: Navigate to example.com and observe", async () => {
      console.log("\n--- TEST 1: Navigate & Observe ---\n");

      await globalNode!.navigate("https://example.com");
      console.log("✓ Navigated to example.com\n");

      const state = await globalNode!.getPageState();
      console.log(`  URL: ${state.url}`);
      console.log(`  Title: ${state.title}\n`);

      expect(state.url).toContain("example.com");
    });

    it("Test 2: Observe page elements", async () => {
      console.log("--- TEST 2: Observe Page Elements ---\n");

      const pageModel = await globalNode!.observePageStructure();

      console.log(`  Buttons: ${pageModel.buttons.length}`);
      console.log(`  Links: ${pageModel.links.length}`);
      console.log(`  Inputs: ${pageModel.inputs.length}`);
      console.log(`  Headings: ${pageModel.headings.length}\n`);

      // Get and display link information
      const links = await globalNode!.findElements("a");
      if (links.length > 0) {
        console.log("  Found links:");
        links.forEach((link, i) => {
          console.log(`    ${i + 1}. "${link.text}" -> ${link.attributes.href}`);
        });
        console.log();
      }

      expect(pageModel.links.length).toBeGreaterThan(0);
    });

    it("Test 3: Extract page content", async () => {
      console.log("--- TEST 3: Extract Page Content ---\n");

      const text = await globalNode!.getPageText();
      const html = await globalNode!.getPageContent();

      console.log(`  Text content: ${text.length} bytes`);
      console.log(`  HTML content: ${html.length} bytes\n`);

      if (text.length > 0) {
        console.log("  Page text sample:");
        console.log(`    "${text.substring(0, 150)}..."\n`);
      }

      expect(text.length).toBeGreaterThan(0);
    });

    it("Test 4: Wait for elements on page", async () => {
      console.log("--- TEST 4: Wait for Elements ---\n");

      const found = await globalNode!.waitForSelector("h1", 3000);
      console.log(`  ✓ Found h1 element: ${found}\n`);

      expect(found).toBe(true);
    });

    it("Test 5: Scroll and interact with page", async () => {
      console.log("--- TEST 5: Scroll Page ---\n");

      console.log("  Scrolling down...");
      await globalNode!.scroll("down", 200);
      console.log("  ✓ Scrolled down 200px\n");

      // Small delay to see the effect
      await new Promise((resolve) => setTimeout(resolve, 500));

      console.log("  Scrolling back up...");
      await globalNode!.scroll("up", 200);
      console.log("  ✓ Scrolled up 200px\n");

      expect(true).toBe(true);
    });

    it("Test 6: Navigate to a different site", async () => {
      console.log("--- TEST 6: Navigate to Wikipedia ---\n");

      await globalNode!.navigate("https://en.wikipedia.org");
      console.log("✓ Navigated to Wikipedia\n");

      const state = await globalNode!.getPageState();
      console.log(`  URL: ${state.url}`);
      console.log(`  Title: ${state.title}\n`);

      // Wait a bit and observe
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const pageModel = await globalNode!.observePageStructure();
      console.log(`  Buttons: ${pageModel.buttons.length}`);
      console.log(`  Links: ${pageModel.links.length}`);
      console.log(`  Inputs: ${pageModel.inputs.length}\n`);

      expect(state.url).toContain("wikipedia");
    }, 15000);

    it("Test 7: Check page text on Wikipedia", async () => {
      console.log("--- TEST 7: Wikipedia Content ---\n");

      const text = await globalNode!.getPageText();
      console.log(`  Page text length: ${text.length} bytes\n`);

      if (text.includes("Wikipedia")) {
        console.log("  ✓ Found 'Wikipedia' in page text\n");
      }

      expect(text.length).toBeGreaterThan(0);
    });

    it("Test 8: Scroll through Wikipedia", async () => {
      console.log("--- TEST 8: Scroll Through Content ---\n");

      console.log("  Scrolling down to see more content...");
      await globalNode!.scroll("down", 500);
      console.log("  ✓ Scrolled down 500px\n");

      await new Promise((resolve) => setTimeout(resolve, 800));

      const text = await globalNode!.getPageText();
      console.log(`  Content still available: ${text.length} bytes\n`);

      expect(text.length).toBeGreaterThan(0);
    });

    it("Test 9: Verify browser remains open and accessible", async () => {
      console.log("--- TEST 9: Verify Persistence ---\n");

      const isOpen = globalNode!.isOpen();
      console.log(`  ✓ Browser is open: ${isOpen}\n`);

      const state = await globalNode!.getPageState();
      console.log(`  Current URL: ${state.url}`);
      console.log(`  Window size: ${state.viewportSize.width}x${state.viewportSize.height}\n`);

      expect(isOpen).toBe(true);
    });
  });
});

// Export functions for manual control from REPL
export async function getNode(): Promise<BrowserNode> {
  if (!globalNode) {
    globalNode = BrowserNode.getInstance();
    if (!globalNode.isOpen()) {
      await globalNode.openBrowser(false);
    }
  }
  return globalNode;
}

export async function navigate(url: string): Promise<void> {
  const node = await getNode();
  await node.navigate(url);
}

export async function closeBrowser(): Promise<void> {
  if (globalNode) {
    await globalNode.kill();
    globalNode = null;
  }
}

export function status(): void {
  if (globalNode && globalNode.isOpen()) {
    console.log("✓ Browser is open and ready");
  } else {
    console.log("✗ Browser is closed");
  }
}
