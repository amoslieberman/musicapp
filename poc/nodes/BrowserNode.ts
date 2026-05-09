import {
  Browser,
  BrowserContext,
  Page,
  Locator,
  ElementHandle,
} from "playwright";
import { chromium } from "playwright";
import { PageModel } from "./PageModel";

export interface ElementInfo {
  selector: string;
  text: string;
  tagName: string;
  isVisible: boolean;
  attributes: Record<string, string>;
}

export interface StructuredData {
  [key: string]: string | string[] | number | boolean | StructuredData;
}

export class BrowserNode {
  private static instance: BrowserNode | null = null;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private headless: boolean = true;

  private constructor() {}

  static getInstance(): BrowserNode {
    if (!BrowserNode.instance) {
      BrowserNode.instance = new BrowserNode();
    }
    return BrowserNode.instance;
  }

  static resetInstance(): void {
    BrowserNode.instance = null;
  }

  async openBrowser(headless: boolean = true): Promise<void> {
    if (this.browser) {
      console.log("[BrowserNode] Browser already open");
      return;
    }
    this.headless = headless;
    console.log(`[BrowserNode] Opening browser (headless: ${headless})`);
    this.browser = await chromium.launch({
      headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-gpu',
      ]
    });
    this.context = await this.browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1920, height: 1080 },
      locale: 'en-US',
      extraHTTPHeaders: {
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      },
    });
    this.page = await this.context.newPage();

    // Inject stealth scripts before any page loads
    await this.page.addInitScript(`
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });
      Object.defineProperty(navigator, 'plugins', {
        get: () => [
          {name: 'Chrome PDF Plugin'},
          {name: 'Chrome PDF Viewer'},
          {name: 'Native Client Executable'},
        ],
      });
      Object.defineProperty(navigator, 'languages', {
        get: () => ['en-US', 'en'],
      });
      window.chrome = {
        runtime: {},
        loadTimes: function() {},
        csi: function() {},
      };
    `);

    console.log("[BrowserNode] Browser opened successfully with stealth headers and anti-detection measures");
  }

  async closeBrowser(keepOpen: boolean = false): Promise<void> {
    if (keepOpen) {
      console.log("[BrowserNode] Keeping browser window open");
      return;
    }

    console.log("[BrowserNode] Closing browser");
    if (this.page) {
      await this.page.close();
      this.page = null;
    }
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    console.log("[BrowserNode] Browser closed");
  }

  async kill(): Promise<void> {
    console.log("[BrowserNode] Killing browser");
    if (this.page) {
      await this.page.close();
      this.page = null;
    }
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    BrowserNode.resetInstance();
    console.log("[BrowserNode] Browser killed and instance reset");
  }

  isOpen(): boolean {
    return this.browser !== null && this.page !== null;
  }

  private ensurePageOpen(): void {
    if (!this.page) {
      throw new Error("Browser is not open. Call openBrowser() first.");
    }
  }

  async ensureBrowserOpen(headless: boolean = true): Promise<void> {
    if (!this.isOpen()) {
      await this.openBrowser(headless);
    }
  }

  async navigate(url: string): Promise<void> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Navigating to ${url}`);
    try {
      const response = await this.page!.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      console.log(`[BrowserNode] Navigation response status: ${response?.status()}`);
      console.log(`[BrowserNode] Page title: ${await this.page!.title()}`);

      // Wait a bit for JavaScript to execute
      await this.page!.waitForLoadState("domcontentloaded");
      console.log("[BrowserNode] Navigation complete - DOM content loaded");
    } catch (error) {
      console.log(`[BrowserNode] Navigation error: ${error}`);
      throw error;
    }
  }

  async findElement(selector: string): Promise<ElementInfo | null> {
    this.ensurePageOpen();
    const locator = this.page!.locator(selector);

    if (!(await locator.isVisible())) {
      return null;
    }

    const text = await locator.textContent();
    const tagName = await locator.evaluate((el) => el.tagName);
    const attributes: Record<string, string> = {};

    const attrNames = await locator.evaluate((el) =>
      Array.from(el.attributes).map((attr) => attr.name)
    );

    for (const attrName of attrNames) {
      const attrValue = await locator.getAttribute(attrName);
      if (attrValue !== null) {
        attributes[attrName] = attrValue;
      }
    }

    return {
      selector,
      text: text?.trim() || "",
      tagName,
      isVisible: true,
      attributes,
    };
  }

  async findElements(selector: string): Promise<ElementInfo[]> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Finding elements: ${selector}`);
    const locators = await this.page!.locator(selector).all();
    const elements: ElementInfo[] = [];

    for (const locator of locators) {
      const isVisible = await locator.isVisible();
      if (!isVisible) continue;

      const text = await locator.textContent();
      const tagName = await locator.evaluate((el) => el.tagName);
      const attributes: Record<string, string> = {};

      const attrNames = await locator.evaluate((el) =>
        Array.from(el.attributes).map((attr) => attr.name)
      );

      for (const attrName of attrNames) {
        const attrValue = await locator.getAttribute(attrName);
        if (attrValue !== null) {
          attributes[attrName] = attrValue;
        }
      }

      elements.push({
        selector,
        text: text?.trim() || "",
        tagName,
        isVisible: true,
        attributes,
      });
    }

    console.log(`[BrowserNode] Found ${elements.length} visible elements matching "${selector}"`);
    return elements;
  }

  async click(selector: string): Promise<void> {
    this.ensurePageOpen();
    const locator = this.page!.locator(selector);
    await locator.click();
  }

  async type(selector: string, text: string): Promise<void> {
    this.ensurePageOpen();
    const locator = this.page!.locator(selector);
    await locator.fill(text);
  }

  async typeIncremental(selector: string, text: string): Promise<void> {
    this.ensurePageOpen();
    const locator = this.page!.locator(selector);
    await locator.type(text);
  }

  async scroll(direction: "up" | "down", amount: number = 500): Promise<void> {
    this.ensurePageOpen();
    const distance = direction === "down" ? amount : -amount;
    await this.page!.evaluate((dist) => {
      window.scrollBy(0, dist);
    }, distance);
  }

  async scrollToElement(selector: string): Promise<void> {
    this.ensurePageOpen();
    await this.page!.locator(selector).scrollIntoViewIfNeeded();
  }

  async waitForText(
    text: string,
    timeout: number = 5000
  ): Promise<boolean> {
    this.ensurePageOpen();
    try {
      await this.page!.waitForSelector(
        `text=${text.replace(/"/g, '\\"')}`,
        { timeout }
      );
      return true;
    } catch {
      return false;
    }
  }

  async waitForSelector(
    selector: string,
    timeout: number = 5000
  ): Promise<boolean> {
    this.ensurePageOpen();
    try {
      await this.page!.waitForSelector(selector, { timeout });
      return true;
    } catch {
      return false;
    }
  }

  async getPageContent(): Promise<string> {
    this.ensurePageOpen();
    return await this.page!.content();
  }

  async observePageStructure(): Promise<PageModel> {
    this.ensurePageOpen();
    console.log("[BrowserNode] Observing page structure");
    const buttons = await this.getObservableElements("button");
    const links = await this.getObservableElements("a");
    const inputs = await this.getObservableElements("input");
    const headings = await this.getObservableElements("h1, h2, h3, h4, h5, h6");

    const title = await this.page!.title();
    const url = this.page!.url();

    console.log(`[BrowserNode] Page structure: ${buttons.length} buttons, ${links.length} links, ${inputs.length} inputs, ${headings.length} headings`);

    return new PageModel({
      title,
      url,
      buttons,
      links,
      inputs,
      headings,
    });
  }

  private async getObservableElements(
    selector: string
  ): Promise<ElementInfo[]> {
    const elements = await this.findElements(selector);
    return elements.filter((el) => el.isVisible);
  }

  async extractStructuredData(selector: string): Promise<StructuredData> {
    this.ensurePageOpen();
    const data = await this.page!.locator(selector).evaluate((element) => {
      const extractData = (el: Element): StructuredData => {
        const result: StructuredData = {};

        if (el.children.length === 0) {
          return { value: el.textContent?.trim() || "" };
        }

        for (const child of Array.from(el.children)) {
          const tagName = child.tagName.toLowerCase();
          const text = child.textContent?.trim() || "";
          const childData = extractData(child);

          if (!result[tagName]) {
            result[tagName] = childData;
          } else if (Array.isArray(result[tagName])) {
            (result[tagName] as StructuredData[]).push(childData);
          } else {
            result[tagName] = [result[tagName], childData];
          }
        }

        return result;
      };

      return extractData(element);
    });

    return data;
  }

  async getPageText(): Promise<string> {
    this.ensurePageOpen();
    return await this.page!.evaluate(() => document.body.innerText);
  }

  async getPageState(): Promise<{
    url: string;
    title: string;
    viewportSize: { width: number; height: number };
  }> {
    this.ensurePageOpen();
    return {
      url: this.page!.url(),
      title: await this.page!.title(),
      viewportSize: this.page!.viewportSize() || { width: 0, height: 0 },
    };
  }

  getPage(): Page | null {
    return this.page;
  }
}
