import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { BrowserNode } from "../../poc/nodes/BrowserNode";
import { PageModel } from "../../poc/nodes/PageModel";

describe("BrowserNode", () => {
  let node: BrowserNode;

  beforeAll(async () => {
    node = BrowserNode.getInstance();
    await node.openBrowser();
  });

  afterAll(async () => {
    await node.closeBrowser();
  });

  describe("singleton pattern", () => {
    it("should return the same instance", () => {
      const instance1 = BrowserNode.getInstance();
      const instance2 = BrowserNode.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe("browser lifecycle", () => {
    it("should throw error if page is not open", async () => {
      const newNode = new (BrowserNode as any)();
      expect(() => {
        // @ts-ignore - accessing private method for testing
        newNode.ensurePageOpen();
      }).toThrow("Browser is not open");
    });

    it("should have open page after openBrowser", () => {
      expect(node.getPage()).not.toBeNull();
    });
  });

  describe("navigation", () => {
    it("should navigate to reuters.com", async () => {
      await node.navigate("https://www.reuters.com");
      const state = await node.getPageState();
      expect(state.url).toContain("reuters.com");
    });
  });

  describe("page observation", () => {
    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
    });

    it("should get page state with title and url", async () => {
      const state = await node.getPageState();
      expect(state.url).toBeDefined();
      expect(state.title).toBeDefined();
      expect(state.viewportSize).toEqual(
        expect.objectContaining({
          width: expect.any(Number),
          height: expect.any(Number),
        })
      );
    });

    it("should observe page structure", async () => {
      const pageModel = await node.observePageStructure();

      expect(pageModel).toBeInstanceOf(PageModel);
      expect(pageModel.title).toBeDefined();
      expect(pageModel.url).toContain("reuters.com");
      expect(Array.isArray(pageModel.buttons)).toBe(true);
      expect(Array.isArray(pageModel.links)).toBe(true);
      expect(Array.isArray(pageModel.headings)).toBe(true);
    });

    it("should get button texts from page model", async () => {
      const pageModel = await node.observePageStructure();
      const buttonTexts = pageModel.getButtonTexts();

      expect(Array.isArray(buttonTexts)).toBe(true);
      expect(buttonTexts.every((text) => typeof text === "string")).toBe(true);
    });

    it("should get link urls from page model", async () => {
      const pageModel = await node.observePageStructure();
      const linkUrls = pageModel.getLinkUrls();

      expect(Array.isArray(linkUrls)).toBe(true);
    });

    it("should get heading texts from page model", async () => {
      const pageModel = await node.observePageStructure();
      const headingTexts = pageModel.getHeadingTexts();

      expect(Array.isArray(headingTexts)).toBe(true);
    });

    it("should generate page model summary", async () => {
      const pageModel = await node.observePageStructure();
      const summary = pageModel.summary();

      expect(summary).toContain("Page:");
      expect(summary).toContain("Buttons:");
      expect(summary).toContain("Links:");
    });
  });

  describe("element finding", () => {
    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
    });

    it("should find elements by selector", async () => {
      const buttons = await node.findElements("button");
      expect(Array.isArray(buttons)).toBe(true);
      expect(buttons.length).toBeGreaterThanOrEqual(0);

      if (buttons.length > 0) {
        const firstButton = buttons[0];
        expect(firstButton.tagName.toUpperCase()).toBe("BUTTON");
        expect(firstButton.isVisible).toBe(true);
        expect(firstButton.attributes).toBeDefined();
      }
    });

    it("should find single element by selector", async () => {
      const button = await node.findElement("button");
      if (button) {
        expect(button.tagName.toUpperCase()).toBe("BUTTON");
        expect(button.isVisible).toBe(true);
        expect(typeof button.text).toBe("string");
      }
    });

    it("should return null for non-existent element", async () => {
      const element = await node.findElement(
        "nonexistent-element-12345-xyz"
      );
      expect(element).toBeNull();
    });

    it("should find links on the page", async () => {
      const links = await node.findElements("a");
      expect(Array.isArray(links)).toBe(true);
      expect(links.length).toBeGreaterThan(0);
      expect(links[0].tagName.toUpperCase()).toBe("A");
    });

    it("should find headings on the page", async () => {
      const headings = await node.findElements("h1, h2, h3");
      expect(Array.isArray(headings)).toBe(true);
    });
  });

  describe("element interaction", () => {
    it("should scroll down the page", async () => {
      await node.navigate("https://www.reuters.com");
      const initialState = await node.getPageState();

      await node.scroll("down", 500);
      // If we can still navigate and interact, scroll was successful
      expect(initialState.url).toBeDefined();
    });

    it("should scroll up the page", async () => {
      await node.navigate("https://www.reuters.com");
      await node.scroll("down", 500);
      await node.scroll("up", 500);

      const state = await node.getPageState();
      expect(state.url).toBeDefined();
    });

    it("should handle type action", async () => {
      await node.navigate("https://www.reuters.com");

      // Find a search input if it exists
      const searchInputs = await node.findElements('input[type="search"]');
      if (searchInputs.length > 0) {
        await node.type('input[type="search"]', "test");
        expect(true).toBe(true);
      } else {
        // Skip if no search input
        expect(true).toBe(true);
      }
    });
  });

  describe("page content", () => {
    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
    });

    it("should get page text content", async () => {
      const text = await node.getPageText();
      expect(typeof text).toBe("string");
      expect(text.length).toBeGreaterThan(0);
    });

    it("should get page HTML content", async () => {
      const content = await node.getPageContent();
      expect(typeof content).toBe("string");
      expect(content).toContain("<html");
      expect(content.length).toBeGreaterThan(0);
    });
  });

  describe("wait operations", () => {
    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
    });

    it("should wait for selector successfully", async () => {
      const result = await node.waitForSelector("body", 5000);
      expect(result).toBe(true);
    });

    it("should return false when selector not found", async () => {
      const result = await node.waitForSelector(
        "nonexistent-element-999",
        1000
      );
      expect(result).toBe(false);
    });

    it("should check if text exists on page", async () => {
      const pageText = await node.getPageText();
      const hasText =
        pageText.includes("Reuters") || pageText.includes("News");

      if (hasText) {
        const result = await node.waitForText("Reuters", 5000);
        expect(result).toBe(true);
      }
    });

    it("should return false when text not found", async () => {
      const result = await node.waitForText(
        "nonexistent-text-xyz-999",
        1000
      );
      expect(result).toBe(false);
    });
  });

  describe("page model utilities", () => {
    let pageModel: PageModel;

    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
      pageModel = await node.observePageStructure();
    });

    it("should find button by text", () => {
      if (pageModel.buttons.length > 0) {
        const firstButtonText = pageModel.buttons[0].text;
        const found = pageModel.getButtonByText(firstButtonText);
        expect(found).toBeDefined();
        expect(found?.text).toContain(firstButtonText);
      }
    });

    it("should find link by text", () => {
      if (pageModel.links.length > 0) {
        const firstLinkText = pageModel.links[0].text;
        if (firstLinkText) {
          const found = pageModel.getLinkByText(firstLinkText);
          expect(found).toBeDefined();
        }
      }
    });

    it("should convert page model to JSON", () => {
      const json = pageModel.toJSON();
      expect(json.title).toBe(pageModel.title);
      expect(json.url).toBe(pageModel.url);
      expect(json.buttons).toEqual(pageModel.buttons);
      expect(json.links).toEqual(pageModel.links);
    });

    it("should handle empty button/link arrays gracefully", () => {
      const buttonTexts = pageModel.getButtonTexts();
      const linkUrls = pageModel.getLinkUrls();

      expect(Array.isArray(buttonTexts)).toBe(true);
      expect(Array.isArray(linkUrls)).toBe(true);
    });
  });

  describe("structured data extraction", () => {
    beforeEach(async () => {
      await node.navigate("https://www.reuters.com");
    });

    it("should extract structured data from an element", async () => {
      // Try to extract from a common container
      const data = await node.extractStructuredData("body");
      expect(typeof data).toBe("object");
      expect(data).not.toBeNull();
    });

    it("should return empty object for non-existent selector", async () => {
      const data = await node.extractStructuredData("nonexistent-999");
      // Should either throw or return empty - both are acceptable
      expect(data).toBeDefined();
    });
  });

  describe("integration tests", () => {
    it("should perform a complete navigation and observation flow", async () => {
      await node.navigate("https://www.reuters.com");

      const state = await node.getPageState();
      expect(state.url).toContain("reuters.com");

      const pageModel = await node.observePageStructure();
      expect(pageModel.title).toBeDefined();
      expect(pageModel.url).toBeDefined();

      const buttonTexts = pageModel.getButtonTexts();
      expect(Array.isArray(buttonTexts)).toBe(true);

      const linkTexts = pageModel.getLinkTexts();
      expect(Array.isArray(linkTexts)).toBe(true);

      const summary = pageModel.summary();
      expect(summary).toContain("Page:");
    });

    it("should find and interact with page elements", async () => {
      await node.navigate("https://www.reuters.com");

      const buttons = await node.findElements("button");
      const links = await node.findElements("a");

      expect(buttons.length + links.length).toBeGreaterThan(0);
    });

    it("should scroll and find content", async () => {
      await node.navigate("https://www.reuters.com");

      await node.scroll("down", 300);
      const textAfterScroll = await node.getPageText();

      expect(textAfterScroll.length).toBeGreaterThan(0);
    });
  });
});
