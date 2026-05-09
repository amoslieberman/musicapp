import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";

describe("BrowserNode Demo - Visible Browser", () => {
  let node: BrowserNode;

  beforeAll(async () => {
    node = BrowserNode.getInstance();
    // Open with headless: false to see the browser
    await node.openBrowser(false);
  });

  afterAll(async () => {
    await node.closeBrowser();
  });

  it("should navigate to Reuters and observe page", async () => {
    console.log("\n=== Demo Test: Navigate to Reuters ===\n");

    // Navigate
    await node.navigate("https://www.reuters.com");

    // Get page state
    const state = await node.getPageState();
    console.log("\n[Test] Page State:");
    console.log(`  URL: ${state.url}`);
    console.log(`  Title: ${state.title}`);
    console.log(`  Viewport: ${state.viewportSize.width}x${state.viewportSize.height}\n`);

    // Observe page
    const pageModel = await node.observePageStructure();

    console.log("[Test] Page Model Summary:");
    console.log(pageModel.summary());
    console.log();

    // Get button texts
    const buttonTexts = pageModel.getButtonTexts();
    console.log(`[Test] Found ${buttonTexts.length} buttons:`);
    buttonTexts.slice(0, 5).forEach((text) => console.log(`  - ${text}`));
    console.log();

    // Get link texts
    const linkTexts = pageModel.getLinkTexts();
    console.log(`[Test] Found ${linkTexts.length} links:`);
    linkTexts.slice(0, 5).forEach((text) => console.log(`  - ${text}`));
    console.log();

    // Get heading texts
    const headingTexts = pageModel.getHeadingTexts();
    console.log(`[Test] Found ${headingTexts.length} headings:`);
    headingTexts.slice(0, 5).forEach((text) => console.log(`  - ${text}`));
    console.log();

    expect(state.url).toContain("reuters.com");
    expect(pageModel.buttons.length).toBeGreaterThanOrEqual(0);
    expect(pageModel.links.length).toBeGreaterThan(0);
  });

  it("should find and report on page elements", async () => {
    console.log("\n=== Demo Test: Find Page Elements ===\n");

    // Find all buttons
    const buttons = await node.findElements("button");
    console.log(`[Test] Button elements: ${buttons.length}`);
    if (buttons.length > 0) {
      console.log(`  First button text: "${buttons[0].text}"`);
      console.log(`  First button tag: ${buttons[0].tagName}`);
    }
    console.log();

    // Find all links
    const links = await node.findElements("a");
    console.log(`[Test] Link elements: ${links.length}`);
    if (links.length > 0) {
      console.log(`  First link text: "${links[0].text}"`);
      console.log(`  First link href: ${links[0].attributes.href || "no href"}`);
    }
    console.log();

    expect(buttons.length + links.length).toBeGreaterThan(0);
  });

  it("should scroll and observe content", async () => {
    console.log("\n=== Demo Test: Scroll and Observe ===\n");

    const initialText = await node.getPageText();
    console.log(`[Test] Initial page text length: ${initialText.length}\n`);

    // Scroll down
    console.log("[Test] Scrolling down 500px...");
    await node.scroll("down", 500);

    // Wait a bit for content to load
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const afterScrollText = await node.getPageText();
    console.log(`[Test] After scroll text length: ${afterScrollText.length}\n`);

    expect(afterScrollText.length).toBeGreaterThan(0);
  });

  it("should get page content", async () => {
    console.log("\n=== Demo Test: Get Page Content ===\n");

    const content = await node.getPageContent();
    console.log(`[Test] HTML content length: ${content.length}`);
    console.log(`[Test] Contains <html: ${content.includes("<html")}`);
    console.log(`[Test] Contains <body: ${content.includes("<body")}`);
    console.log();

    const text = await node.getPageText();
    console.log(`[Test] Plain text content length: ${text.length}`);
    console.log(`[Test] Text sample: "${text.substring(0, 100)}..."\n`);

    expect(content.length).toBeGreaterThan(0);
    expect(text.length).toBeGreaterThan(0);
  });
});
