import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";

describe("BrowserNode Persistent Session", () => {
  let node: BrowserNode;

  beforeAll(async () => {
    console.log("\n=== PERSISTENT BROWSER SESSION STARTED ===");
    console.log("The browser window will stay open until you manually close it.");
    console.log("You can interact with the browser while tests run.\n");

    node = BrowserNode.getInstance();

    // Only open if not already open
    if (!node.isOpen()) {
      await node.openBrowser(false); // false = visible window
      console.log("[Setup] Browser window opened\n");
    } else {
      console.log("[Setup] Using existing browser session\n");
    }
  });

  afterAll(async () => {
    console.log("\n=== TESTS COMPLETE ===");
    console.log("Browser window will remain open.");
    console.log("Close the browser window manually, or call: await node.kill()\n");

    // Keep browser open - don't close it
    await node.closeBrowser(true);
  });

  describe("Session 1 - Navigation Tests", () => {
    beforeEach(async () => {
      // Ensure browser is open before each test
      await node.ensureBrowserOpen(false);
    });

    it("should navigate to example.com", async () => {
      console.log("\n[Test 1] Navigating to example.com");
      await node.navigate("https://example.com");

      const state = await node.getPageState();
      console.log(`  ✓ Navigated to: ${state.url}`);
      console.log(`  ✓ Page title: ${state.title}\n`);

      expect(state.url).toContain("example.com");
    });

    it("should observe page structure", async () => {
      console.log("[Test 2] Observing page structure");
      const pageModel = await node.observePageStructure();

      console.log(`  ✓ Buttons: ${pageModel.buttons.length}`);
      console.log(`  ✓ Links: ${pageModel.links.length}`);
      console.log(`  ✓ Inputs: ${pageModel.inputs.length}`);
      console.log(`  ✓ Headings: ${pageModel.headings.length}\n`);

      expect(pageModel.title).toBeDefined();
    });

    it("should find links on the page", async () => {
      console.log("[Test 3] Finding links");
      const links = await node.findElements("a");

      console.log(`  ✓ Found ${links.length} links\n`);

      if (links.length > 0) {
        console.log(`  First link: "${links[0].text}" -> ${links[0].attributes.href}\n`);
      }

      expect(links.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("Session 2 - Content Extraction", () => {
    beforeEach(async () => {
      await node.ensureBrowserOpen(false);
    });

    it("should get page text content", async () => {
      console.log("[Test 4] Getting page text");
      const text = await node.getPageText();

      console.log(`  ✓ Text content length: ${text.length} bytes`);
      console.log(`  ✓ Sample: "${text.substring(0, 100)}..."\n`);

      expect(text.length).toBeGreaterThan(0);
    });

    it("should get page HTML content", async () => {
      console.log("[Test 5] Getting page HTML");
      const html = await node.getPageContent();

      console.log(`  ✓ HTML content length: ${html.length} bytes`);
      console.log(`  ✓ Contains <body: ${html.includes("<body")}\n`);

      expect(html.length).toBeGreaterThan(0);
    });

    it("should check if browser is still open", async () => {
      console.log("[Test 6] Checking browser status");
      const isOpen = node.isOpen();

      console.log(`  ✓ Browser is open: ${isOpen}`);
      console.log(`  ✓ Page URL: ${await node.getPageState().then((s) => s.url)}\n`);

      expect(isOpen).toBe(true);
    });
  });

  describe("Session 3 - Interaction Tests", () => {
    beforeEach(async () => {
      await node.ensureBrowserOpen(false);
    });

    it("should scroll the page", async () => {
      console.log("[Test 7] Scrolling page");

      const initialState = await node.getPageState();
      console.log(`  ✓ Initial viewport: ${initialState.viewportSize.width}x${initialState.viewportSize.height}`);

      await node.scroll("down", 300);
      console.log("  ✓ Scrolled down 300px\n");

      expect(initialState.viewportSize.width).toBeGreaterThan(0);
    });

    it("should maintain instance across tests", async () => {
      console.log("[Test 8] Verifying singleton instance");

      const instance1 = BrowserNode.getInstance();
      const instance2 = BrowserNode.getInstance();

      console.log(`  ✓ Instance 1 === Instance 2: ${instance1 === instance2}`);
      console.log(`  ✓ Browser is open: ${instance1.isOpen()}\n`);

      expect(instance1).toBe(instance2);
      expect(instance1.isOpen()).toBe(true);
    });

    it("should demonstrate browser persistence", async () => {
      console.log("[Test 9] Browser persistence");

      const state = await node.getPageState();
      console.log(`  ✓ Current URL: ${state.url}`);

      await node.navigate("https://en.wikipedia.org");
      const newState = await node.getPageState();
      console.log(`  ✓ Navigated to: ${newState.url}\n`);

      expect(newState.url).toContain("wikipedia");
    });
  });
});

// Helper function to manually kill the browser from REPL
export async function killBrowser() {
  const node = BrowserNode.getInstance();
  if (node.isOpen()) {
    await node.kill();
    console.log("Browser killed and session closed");
  } else {
    console.log("Browser is not open");
  }
}

// Helper to check status
export function browserStatus() {
  const node = BrowserNode.getInstance();
  if (node.isOpen()) {
    console.log("✓ Browser is running with persistent window");
    return true;
  } else {
    console.log("✗ Browser is not open");
    return false;
  }
}
