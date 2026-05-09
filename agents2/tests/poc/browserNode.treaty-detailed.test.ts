import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";

let globalNode: BrowserNode | null = null;

describe("BrowserNode Wikipedia Treaty Test - Detailed Data", () => {
  beforeAll(async () => {
    console.log("\n========================================");
    console.log("OPENING PERSISTENT BROWSER WINDOW");
    console.log("========================================\n");

    if (!globalNode) {
      globalNode = BrowserNode.getInstance();
      if (!globalNode.isOpen()) {
        await globalNode.openBrowser(false);
        console.log("✓ Browser window opened (non-headless mode)\n");
      }
    } else {
      console.log("✓ Using existing browser window\n");
    }
  });

  afterAll(async () => {
    console.log("\n========================================");
    console.log("TEST COMPLETE - WINDOW REMAINS OPEN");
    console.log("========================================\n");
  });

  describe("Wikipedia Treaty of London - Detailed", () => {
    it("STEP 1: Navigate to Wikipedia and get page state", async () => {
      console.log("\n--- STEP 1: Navigate to Wikipedia ---\n");

      await globalNode!.navigate("https://en.wikipedia.org/wiki/Main_Page");

      // Get and display page state
      const state = await globalNode!.getPageState();
      console.log("📍 PAGE STATE:");
      console.log(JSON.stringify(state, null, 2));
      console.log();

      expect(state.url).toContain("wikipedia.org");
    }, 15000);

    it("STEP 2: Find all links and filter treaty-related", async () => {
      console.log("--- STEP 2: Find All Links ---\n");

      // Find all links
      const links = await globalNode!.findElements("a");
      console.log(`📊 TOTAL LINKS FOUND: ${links.length}\n`);

      // Filter treaty-related links
      const treatyLinks = links.filter(
        (link) =>
          link.text.toLowerCase().includes("treaty") ||
          link.text.toLowerCase().includes("london")
      );

      console.log(`🎯 TREATY-RELATED LINKS: ${treatyLinks.length}\n`);
      console.log("Treaty Link Details:");
      treatyLinks.forEach((link, i) => {
        console.log(`\n  ${i + 1}. Link Object:`);
        console.log(JSON.stringify(link, null, 4));
      });
      console.log();

      expect(treatyLinks.length).toBeGreaterThan(0);
    }, 15000);

    it("STEP 3: Get page structure using PageModel", async () => {
      console.log("--- STEP 3: Observe Page Structure ---\n");

      const pageModel = await globalNode!.observePageStructure();

      console.log("📄 PAGE MODEL DATA:");
      console.log(JSON.stringify(pageModel.toJSON(), null, 2));
      console.log();

      console.log("📋 PAGE MODEL SUMMARY:");
      console.log(pageModel.summary());
      console.log();

      expect(pageModel.links.length).toBeGreaterThan(0);
    }, 15000);

    it("STEP 4: Click on First Treaty of London link", async () => {
      console.log("--- STEP 4: Find and Click Treaty Link ---\n");

      // Find the treaty link
      const links = await globalNode!.findElements("a");
      const treatyLink = links.find((link) =>
        link.text.toLowerCase().includes("first") &&
        link.text.toLowerCase().includes("treaty")
      );

      if (!treatyLink) {
        throw new Error("Treaty link not found");
      }

      console.log("🔗 FOUND LINK:");
      console.log(JSON.stringify(treatyLink, null, 2));
      console.log();

      console.log("👆 Clicking link...\n");
      await globalNode!.click(
        `a:has-text("${treatyLink.text.substring(0, 15)}")`
      );

      // Wait for page to load
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const newState = await globalNode!.getPageState();
      console.log("📍 NEW PAGE STATE:");
      console.log(JSON.stringify(newState, null, 2));
      console.log();

      expect(newState.url).toContain("Treaty_of_London");
    }, 20000);

    it("STEP 5: Get treaty page content and structure", async () => {
      console.log("--- STEP 5: Treaty Page Details ---\n");

      // Get page state
      const state = await globalNode!.getPageState();
      console.log("📍 CURRENT PAGE STATE:");
      console.log(JSON.stringify(state, null, 2));
      console.log();

      // Get page model
      const pageModel = await globalNode!.observePageStructure();
      console.log("📄 PAGE MODEL:");
      console.log(JSON.stringify(pageModel.toJSON(), null, 2));
      console.log();

      // Get page text
      const pageText = await globalNode!.getPageText();
      console.log("📖 PAGE TEXT SAMPLE (first 500 chars):");
      console.log(`"${pageText.substring(0, 500)}..."\n`);
      console.log(`Total text length: ${pageText.length} bytes\n`);

      // Get HTML content
      const html = await globalNode!.getPageContent();
      console.log(`📄 HTML CONTENT SIZE: ${html.length} bytes\n`);

      expect(state.url).toContain("First_Treaty_of_London");
    }, 20000);

    it("STEP 6: Scroll and get updated page data", async () => {
      console.log("--- STEP 6: Scroll and Get Updated Data ---\n");

      console.log("Scrolling down 500px...\n");
      await globalNode!.scroll("down", 500);
      await new Promise((resolve) => setTimeout(resolve, 800));

      // Get page text after scroll
      const pageText = await globalNode!.getPageText();
      console.log("📖 PAGE TEXT AFTER SCROLL (first 500 chars):");
      console.log(`"${pageText.substring(0, 500)}..."\n`);
      console.log(`Total text length: ${pageText.length} bytes\n`);

      // Get page state after scroll
      const state = await globalNode!.getPageState();
      console.log("📍 PAGE STATE AFTER SCROLL:");
      console.log(JSON.stringify(state, null, 2));
      console.log();

      expect(pageText.length).toBeGreaterThan(0);
    }, 20000);

    it("STEP 7: Final summary with all page data", async () => {
      console.log("--- STEP 7: Final Page Data Summary ---\n");

      // Get all data
      const state = await globalNode!.getPageState();
      const pageModel = await globalNode!.observePageStructure();
      const pageText = await globalNode!.getPageText();
      const links = await globalNode!.findElements("a");
      const buttons = await globalNode!.findElements("button");
      const headings = await globalNode!.findElements(
        "h1, h2, h3, h4, h5, h6"
      );

      console.log("=".repeat(50));
      console.log("FINAL PAGE DATA SUMMARY");
      console.log("=".repeat(50));
      console.log();

      console.log("🌐 NAVIGATION:");
      console.log(`  URL: ${state.url}`);
      console.log(`  Title: ${state.title}`);
      console.log(`  Viewport: ${state.viewportSize.width}x${state.viewportSize.height}`);
      console.log();

      console.log("📊 ELEMENT COUNTS:");
      console.log(`  Links: ${links.length}`);
      console.log(`  Buttons: ${buttons.length}`);
      console.log(`  Headings: ${headings.length}`);
      console.log();

      console.log("📖 CONTENT:");
      console.log(`  Page text: ${pageText.length} bytes`);
      console.log(`  First 300 chars: "${pageText.substring(0, 300)}..."`);
      console.log();

      console.log("🔗 LINKS SAMPLE (first 5):");
      links.slice(0, 5).forEach((link, i) => {
        console.log(`  ${i + 1}. ${link.text} -> ${link.attributes.href}`);
      });
      console.log();

      console.log("📝 HEADINGS:");
      headings.forEach((heading, i) => {
        console.log(`  ${i + 1}. [${heading.tagName}] ${heading.text}`);
      });
      console.log();

      console.log("=".repeat(50));
      console.log();

      expect(state.url).toBeDefined();
      expect(pageText.length).toBeGreaterThan(0);
    }, 20000);
  });
});

export async function getNode(): Promise<BrowserNode> {
  if (!globalNode) {
    globalNode = BrowserNode.getInstance();
    if (!globalNode.isOpen()) {
      await globalNode.openBrowser(false);
    }
  }
  return globalNode;
}
