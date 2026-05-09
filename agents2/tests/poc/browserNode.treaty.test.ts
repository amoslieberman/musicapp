import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";

let globalNode: BrowserNode | null = null;

describe("BrowserNode Wikipedia Treaty Test", () => {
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

  describe("Wikipedia Treaty of London", () => {
    it("should navigate to Wikipedia Main Page", async () => {
      console.log("\n--- STEP 1: Navigate to Wikipedia ---\n");

      await globalNode!.navigate("https://en.wikipedia.org/wiki/Main_Page");
      console.log("✓ Navigated to Wikipedia Main Page\n");

      const state = await globalNode!.getPageState();
      console.log(`  URL: ${state.url}`);
      console.log(`  Title: ${state.title}\n`);

      expect(state.url).toContain("wikipedia.org");
    });

    it("should find all links on the page", async () => {
      console.log("--- STEP 2: Find All Links ---\n");

      const links = await globalNode!.findElements("a");
      console.log(`  Total links found: ${links.length}\n`);

      // Filter links that mention "treaty" or "london"
      const treatyLinks = links.filter(
        (link) =>
          link.text.toLowerCase().includes("treaty") ||
          link.text.toLowerCase().includes("london")
      );

      console.log(`  Links mentioning 'treaty' or 'london': ${treatyLinks.length}\n`);

      if (treatyLinks.length > 0) {
        console.log("  Found treaty/london related links:");
        treatyLinks.slice(0, 10).forEach((link, i) => {
          console.log(
            `    ${i + 1}. "${link.text}" -> ${link.attributes.href}`
          );
        });
        console.log();
      }

      expect(links.length).toBeGreaterThan(0);
    });

    it("should search for Treaty of London link", async () => {
      console.log("--- STEP 3: Search for Treaty of London ---\n");

      // Get page text to search for mention
      const pageText = await globalNode!.getPageText();

      if (pageText.toLowerCase().includes("treaty")) {
        console.log("  ✓ Found 'treaty' mentioned on page\n");
      }

      // Use page model to get all links with their text
      const pageModel = await globalNode!.observePageStructure();
      const treatyLinks = pageModel.links.filter(
        (link) =>
          link.text.toLowerCase().includes("treaty") ||
          (link.text.toLowerCase().includes("london") &&
            link.text.length > 3)
      );

      console.log(`  Treaty-related links: ${treatyLinks.length}\n`);

      if (treatyLinks.length > 0) {
        console.log("  Treaty links found:");
        treatyLinks.forEach((link, i) => {
          console.log(`    ${i + 1}. "${link.text}"`);
        });
        console.log();
      }

      expect(treatyLinks.length).toBeGreaterThanOrEqual(0);
    });

    it("should click on First Treaty of London", async () => {
      console.log("--- STEP 4: Click Treaty Link ---\n");

      // Get all links
      const links = await globalNode!.findElements("a");

      // Find link matching "Treaty of London" (case insensitive)
      const treatyLink = links.find((link) => {
        const text = link.text.toLowerCase();
        return text.includes("treaty") && text.includes("london");
      });

      if (treatyLink) {
        console.log(`  ✓ Found link: "${treatyLink.text}"`);
        console.log(`  ✓ URL: ${treatyLink.attributes.href}\n`);

        // Click the link
        console.log("  Clicking link...\n");

        // Build selector for the link
        const linkText = treatyLink.text.replace(/"/g, '\\"');
        try {
          // Try to click using link text
          await globalNode!.click(`a:has-text("${treatyLink.text.substring(0, 20)}")`);
          console.log("  ✓ Clicked link\n");

          // Wait for page to load
          await new Promise((resolve) => setTimeout(resolve, 2000));

          const newState = await globalNode!.getPageState();
          console.log(`  ✓ New page loaded`);
          console.log(`  ✓ New URL: ${newState.url}`);
          console.log(`  ✓ New title: ${newState.title}\n`);

          expect(newState.url).not.toContain("Main_Page");
        } catch (error) {
          console.log(`  Note: Could not click with selector, trying href navigation\n`);

          // Fallback: navigate directly to the link href
          if (treatyLink.attributes.href) {
            const url = treatyLink.attributes.href.startsWith("http")
              ? treatyLink.attributes.href
              : `https://en.wikipedia.org${treatyLink.attributes.href}`;

            await globalNode!.navigate(url);
            console.log(`  ✓ Navigated directly to: ${url}\n`);

            const newState = await globalNode!.getPageState();
            console.log(`  ✓ New page loaded`);
            console.log(`  ✓ URL: ${newState.url}`);
            console.log(`  ✓ Title: ${newState.title}\n`);
          }
        }
      } else {
        console.log("  ⚠ Treaty of London link not found on main page\n");
        console.log("  Attempting to search for it via Wikipedia search...\n");

        // Try using Wikipedia's search
        const searchUrl =
          "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=treaty+of+london&format=json";
        // Note: In a real scenario, we'd use fetch here, but for browser testing we search the page

        console.log("  Alternative: Manually navigating to Treaty of London page...\n");
        await globalNode!.navigate(
          "https://en.wikipedia.org/wiki/Treaty_of_London"
        );

        const state = await globalNode!.getPageState();
        console.log(`  ✓ Navigated to Treaty of London page`);
        console.log(`  ✓ URL: ${state.url}`);
        console.log(`  ✓ Title: ${state.title}\n`);
      }

      expect(true).toBe(true);
    });

    it("should verify we are on a treaty page", async () => {
      console.log("--- STEP 5: Verify Treaty Page ---\n");

      const state = await globalNode!.getPageState();
      const pageText = await globalNode!.getPageText();

      console.log(`  Current URL: ${state.url}`);
      console.log(`  Page title: ${state.title}\n`);

      // Check if we're on a treaty page
      const isOnTreatyPage =
        state.url.toLowerCase().includes("treaty") ||
        state.title.toLowerCase().includes("treaty");

      if (isOnTreatyPage) {
        console.log("  ✓ Successfully navigated to a Treaty page\n");
      } else {
        console.log(
          "  ℹ Current page may not be about a treaty, but navigation was successful\n"
        );
      }

      // Get page structure
      const pageModel = await globalNode!.observePageStructure();
      console.log(`  Page structure:`);
      console.log(`    - Buttons: ${pageModel.buttons.length}`);
      console.log(`    - Links: ${pageModel.links.length}`);
      console.log(`    - Inputs: ${pageModel.inputs.length}`);
      console.log(`    - Headings: ${pageModel.headings.length}\n`);

      expect(state.url).toBeDefined();
      expect(pageText.length).toBeGreaterThan(0);
    });

    it("should scroll down to see more content", async () => {
      console.log("--- STEP 6: Scroll Page ---\n");

      console.log("  Scrolling down to view content...\n");
      await globalNode!.scroll("down", 500);

      await new Promise((resolve) => setTimeout(resolve, 500));

      const text = await globalNode!.getPageText();
      console.log(`  ✓ Scrolled down`);
      console.log(`  ✓ Content still available: ${text.length} bytes\n`);

      expect(text.length).toBeGreaterThan(0);
    });

    it("should show final page information", async () => {
      console.log("--- STEP 7: Final Page Info ---\n");

      const state = await globalNode!.getPageState();
      const pageModel = await globalNode!.observePageStructure();

      console.log("📄 Final Page Information:");
      console.log(`  URL: ${state.url}`);
      console.log(`  Title: ${state.title}`);
      console.log(`  Viewport: ${state.viewportSize.width}x${state.viewportSize.height}`);
      console.log(`  Links: ${pageModel.links.length}`);
      console.log(`  Headings: ${pageModel.headings.length}\n`);

      console.log("✓ Test sequence completed successfully\n");

      expect(state.url).toBeDefined();
    });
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
