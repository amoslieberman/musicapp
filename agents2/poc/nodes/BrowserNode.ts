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

export interface ExploredNode {
  type: string;
  text_preview: string;
  selector: string;
  clickable: boolean;
  has_children: boolean;
}

export interface ExtractionSchema {
  [key: string]: string;
}

export interface PageStructureNode {
  selector: string;
  tag: string;
  classes: string[];
  id: string;
  text_preview: string;
  children_count: number;
  attributes: Record<string, string>;
}

export interface PageObservation {
  url: string;
  title: string;
  topSections: Array<{
    selector: string;
    tag: string;
    preview: string;
    childCount: number;
  }>;
  repeatedContainers: Array<{
    selector: string;
    count: number;
    preview: string;
  }>;
  topLinks: Array<{
    text: string;
    href: string;
  }>;
  hasForms: boolean;
}

export type PageNodeType = 'section' | 'repeated' | 'data' | 'leaf';

export interface PageNodeStructure {
  [fieldName: string]: {
    selector: string;
    sample: string;
    tag: string;
  };
}

export interface PageNode {
  id: string;
  type: PageNodeType;
  selector: string;
  depth: number;
  tag: string;
  classes: string[];
  preview: string;
  childCount: number;
  isExpanded: boolean;

  children?: PageNode[];
  fields?: Record<string, string>;
  structure?: PageNodeStructure;

  parentSelector?: string;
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

  private captchaWasWaitedFor: boolean = false;

  wasCaptchaWaitedFor(): boolean {
    return this.captchaWasWaitedFor;
  }

  async navigate(url: string, waitForCaptcha: boolean = true): Promise<void> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Navigating to ${url}`);
    this.captchaWasWaitedFor = false;

    let fullUrl = url;
    if (url.startsWith('/') || url.startsWith('.')) {
      const currentUrl = new URL(this.page!.url());
      fullUrl = new URL(url, currentUrl).href;
      console.log(`[BrowserNode] Resolved relative URL to: ${fullUrl}`);
    } else if (!url.startsWith('http')) {
      const currentUrl = new URL(this.page!.url());
      fullUrl = new URL(url, currentUrl).href;
      console.log(`[BrowserNode] Resolved relative URL to: ${fullUrl}`);
    }

    try {
      const response = await this.page!.goto(fullUrl, { waitUntil: "networkidle", timeout: 30000 });
      console.log(`[BrowserNode] Navigation response status: ${response?.status()}`);
      console.log(`[BrowserNode] Page title: ${await this.page!.title()}`);

      // Wait a bit for JavaScript to execute
      await this.page!.waitForLoadState("domcontentloaded");
      console.log("[BrowserNode] Navigation complete - DOM content loaded");

      // Wait for CAPTCHA to disappear if present
      if (waitForCaptcha) {
        const hadCaptcha = await this.detectCaptcha();
        if (hadCaptcha) {
          this.captchaWasWaitedFor = true;
          await this.waitForCaptchaDisappear();
        }
      }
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

    const attrNames = await locator.evaluate((el: Element) =>
      Array.from(el.attributes).map((attr: Attr) => attr.name)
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

      const attrNames = await locator.evaluate((el: Element) =>
        Array.from(el.attributes).map((attr: Attr) => attr.name)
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
    const data = await this.page!.locator(selector).evaluate((element: Element) => {
      const extractData = (el: Element): Record<string, unknown> => {
        const result: Record<string, unknown> = {};

        if (el.children.length === 0) {
          return { value: el.textContent?.trim() || "" };
        }

        for (const child of Array.from(el.children) as Element[]) {
          const tagName = child.tagName.toLowerCase();
          const childData = extractData(child);

          if (!result[tagName]) {
            result[tagName] = childData;
          } else if (Array.isArray(result[tagName])) {
            (result[tagName] as unknown[]).push(childData);
          } else {
            result[tagName] = [result[tagName], childData];
          }
        }

        return result;
      };

      return extractData(element) as StructuredData;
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

  async exploreNode(selector: string): Promise<ExploredNode[]> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Exploring node: ${selector}`);

    const nodes = await this.page!.evaluate((sel: string) => {
      const parent = document.querySelector(sel);
      if (!parent) return [];

      const explored: Array<{
        type: string;
        text_preview: string;
        selector: string;
        clickable: boolean;
        has_children: boolean;
      }> = [];

      const children = parent.children;
      for (let i = 0; i < Math.min(children.length, 50); i++) {
        const child = children[i] as HTMLElement;
        const isClickable =
          child.tagName === "BUTTON" ||
          child.tagName === "A" ||
          child.onclick !== null ||
          child.style.cursor === "pointer";

        const text = child.textContent?.trim() || "";
        const preview = text.substring(0, 100);

        // Generate a practical selector
        let childSelector = sel;
        if (child.id) {
          childSelector = `#${child.id}`;
        } else if (child.className) {
          childSelector = `${sel} > ${child.tagName.toLowerCase()}.${child.className.split(" ")[0]}`;
        } else {
          childSelector = `${sel} > ${child.tagName.toLowerCase()}:nth-child(${i + 1})`;
        }

        explored.push({
          type: child.tagName.toLowerCase(),
          text_preview: preview,
          selector: childSelector,
          clickable: isClickable,
          has_children: child.children.length > 0,
        });
      }

      return explored;
    }, selector);

    console.log(`[BrowserNode] Found ${nodes.length} child nodes`);
    return nodes;
  }

  async getNodeContent(selector: string): Promise<{
    text: string;
    html: string;
  }> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Getting content of node: ${selector}`);

    const content = await this.page!.evaluate((sel: string) => {
      const element = document.querySelector(sel);
      if (!element) return { text: "", html: "" };

      return {
        text: element.textContent?.trim() || "",
        html: element.innerHTML?.substring(0, 5000) || "",
      };
    }, selector);

    console.log(`[BrowserNode] Retrieved ${content.text.length} chars from ${selector}`);
    return content;
  }

  async findNodes(
    pattern: string,
    scope: string = "body"
  ): Promise<ExploredNode[]> {
    this.ensurePageOpen();
    console.log(
      `[BrowserNode] Finding nodes matching "${pattern}" in scope "${scope}"`
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const nodes = (await (this.page!.evaluate as any)(
      ({ pat, scp }: any) => {
        const scopeElement = document.querySelector(scp);
        if (!scopeElement) return [];

        const results: Array<{
          type: string;
          text_preview: string;
          selector: string;
          clickable: boolean;
          has_children: boolean;
        }> = [];

        // Try CSS selector first
        try {
          const matches = scopeElement.querySelectorAll(pat);
          for (let i = 0; i < Math.min(matches.length, 50); i++) {
            const el = matches[i] as HTMLElement;
            const isClickable =
              el.tagName === "BUTTON" ||
              el.tagName === "A" ||
              el.onclick !== null;

            const text = el.textContent?.trim() || "";
            const preview = text.substring(0, 100);

            results.push({
              type: el.tagName.toLowerCase(),
              text_preview: preview,
              selector: el.id ? `#${el.id}` : `${pat}:nth-of-type(${i + 1})`,
              clickable: isClickable,
              has_children: el.children.length > 0,
            });
          }
          if (results.length > 0) return results;
        } catch (e) {
          // Not a valid CSS selector, try text search
        }

        // Text search fallback
        const walker = document.createTreeWalker(
          scopeElement,
          NodeFilter.SHOW_TEXT,
          null
        ) as any;

        let node;
        while ((node = walker.nextNode()) && results.length < 50) {
          if (
            node.textContent &&
            node.textContent.toLowerCase().includes(pat.toLowerCase())
          ) {
            const parent = node.parentElement;
            if (parent) {
              const text = parent.textContent?.trim() || "";
              const preview = text.substring(0, 100);

              results.push({
                type: parent.tagName.toLowerCase(),
                text_preview: preview,
                selector: parent.id
                  ? `#${parent.id}`
                  : parent.tagName.toLowerCase(),
                clickable:
                  parent.tagName === "BUTTON" ||
                  parent.tagName === "A" ||
                  parent.onclick !== null,
                has_children: parent.children.length > 0,
              });
            }
          }
        }

        return results;
      },
      { pat: pattern, scp: scope }
    )) as ExploredNode[];

    console.log(`[BrowserNode] Found ${nodes.length} matching nodes`);
    return nodes;
  }


  async getPageStructure(selector: string = "body"): Promise<PageStructureNode[]> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Getting page structure from: ${selector}`);

    const nodes = (await (this.page!.evaluate as any)(
      (sel: string) => {
        const parent = document.querySelector(sel);
        if (!parent) return [];

        const structure: Array<{
          selector: string;
          tag: string;
          classes: string[];
          id: string;
          text_preview: string;
          children_count: number;
          attributes: Record<string, string>;
        }> = [];

        const children = parent.children;
        for (let i = 0; i < Math.min(children.length, 30); i++) {
          const child = children[i] as HTMLElement;
          const classes = Array.from(child.classList);
          const id = child.id || "";
          const text = child.textContent?.trim() || "";
          const preview = text.substring(0, 80);

          let childSelector = sel;
          if (child.id) {
            childSelector = `#${child.id}`;
          } else if (classes.length > 0) {
            childSelector = `${sel} > ${child.tagName.toLowerCase()}.${classes[0]}`;
          } else {
            childSelector = `${sel} > ${child.tagName.toLowerCase()}:nth-child(${i + 1})`;
          }

          const attributes: Record<string, string> = {};
          Array.from(child.attributes).forEach((attr) => {
            attributes[attr.name] = attr.value;
          });

          structure.push({
            selector: childSelector,
            tag: child.tagName.toLowerCase(),
            classes,
            id,
            text_preview: preview,
            children_count: child.children.length,
            attributes,
          });
        }

        return structure;
      },
      selector
    )) as PageStructureNode[];

    console.log(`[BrowserNode] Found ${nodes.length} structure nodes`);
    return nodes;
  }

  async inspectElement(selector: string): Promise<{
    tag: string;
    classes: string[];
    id: string;
    html: string;
    text: string;
    attributes: Record<string, string>;
  }> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Inspecting element: ${selector}`);

    const info = (await (this.page!.evaluate as any)(
      (sel: string) => {
        const element = document.querySelector(sel);
        if (!element) {
          return {
            tag: "not-found",
            classes: [],
            id: "",
            html: "",
            text: "",
            attributes: {},
          };
        }

        const classes = Array.from(element.classList);
        const attributes: Record<string, string> = {};

        Array.from(element.attributes).forEach((attr) => {
          attributes[attr.name] = attr.value;
        });

        return {
          tag: element.tagName.toLowerCase(),
          classes,
          id: element.id || "",
          html: element.innerHTML.substring(0, 800),
          text: element.textContent?.trim().substring(0, 500) || "",
          attributes,
        };
      },
      selector
    )) as any;

    console.log(`[BrowserNode] Inspected ${info.tag}${info.id ? `#${info.id}` : ""}`);
    return info;
  }

  async findClickableElements(
    selector: string
  ): Promise<
    Array<{
      type: string;
      text: string;
      selector: string;
      href?: string;
    }>
  > {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Finding clickable elements within: ${selector}`);

    const clickables = (await (this.page!.evaluate as any)(
      (sel: string) => {
        const container = document.querySelector(sel);
        if (!container) return [];

        const results: Array<{
          type: string;
          text: string;
          selector: string;
          href?: string;
        }> = [];

        // Find all clickable elements
        const clickables = container.querySelectorAll(
          "a, button, [role='button'], [onclick], input[type='submit'], input[type='button']"
        );

        clickables.forEach((el, i) => {
          const text = el.textContent?.trim().substring(0, 80) || "";
          const tag = el.tagName.toLowerCase();
          const href = (el as any).href || (el as any).getAttribute("href") || "";

          results.push({
            type: tag,
            text: text || "[empty]",
            selector: el.id
              ? `${sel} #${el.id}`
              : `${sel} > ${tag}:nth-of-type(${i + 1})`,
            href: href || undefined,
          });
        });

        return results;
      },
      selector
    )) as any;

    console.log(`[BrowserNode] Found ${clickables.length} clickable elements`);
    return clickables;
  }

  async getFirstClickableLink(selector: string): Promise<string | null> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Getting first clickable link in: ${selector}`);

    const link = (await (this.page!.evaluate as any)(
      (sel: string) => {
        const container = document.querySelector(sel);
        if (!container) return null;

        const link = container.querySelector("a");
        if (!link) return null;

        return (
          link.getAttribute("href") ||
          (link as any).href ||
          null
        );
      },
      selector
    )) as any;

    if (link) {
      console.log(`[BrowserNode] Found link: ${link}`);
      // Navigate to the link
      await this.navigate(link);
      return link;
    }

    console.log(`[BrowserNode] No clickable link found in ${selector}`);
    return null;
  }

  async autoObservePage(): Promise<PageObservation> {
    this.ensurePageOpen();
    console.log("[BrowserNode] Auto-observing page structure...");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const observation = (await (this.page!.evaluate as any)(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      function() {
        const mainContent: any =
          document.querySelector("main") ||
          document.querySelector("[role='main']") ||
          document.querySelector("article") ||
          document.body;

        const topSections: any[] = [];
        const sectionParent = mainContent === document.body ? document.body : mainContent;
        const children = Array.from(sectionParent.children);

        for (let i = 0; i < Math.min(10, children.length); i++) {
          const child: any = children[i];
          const text = child.textContent ? child.textContent.trim().substring(0, 80) : "";
          topSections.push({
            selector: child.id ? "#" + child.id : child.tagName.toLowerCase(),
            tag: child.tagName.toLowerCase(),
            preview: text.replace(/\n/g, " "),
            childCount: child.children.length,
          });
        }

        const tagCounts: any = {};
        const allElements = document.querySelectorAll("*");
        for (let i = 0; i < allElements.length; i++) {
          const el: any = allElements[i];
          const tag = el.tagName.toLowerCase();
          if (!tagCounts[tag]) tagCounts[tag] = [];
          tagCounts[tag].push(el);
        }

        const repeatedContainers: any[] = [];
        for (const tag in tagCounts) {
          const elements: any[] = tagCounts[tag];
          if (elements.length >= 3 && elements.length <= 50) {
            if (["article", "section", "li", "tr"].indexOf(tag) !== -1) {
              const first: any = elements[0];
              if (first.offsetHeight > 50 && first.offsetWidth > 100) {
                const preview = first.textContent ? first.textContent.trim().substring(0, 80) : "";
                repeatedContainers.push({
                  selector: tag,
                  count: Math.min(elements.length, 20),
                  preview: preview.replace(/\n/g, " "),
                });
              }
            }
          }
        }

        const topLinks: any[] = [];
        const links = mainContent.querySelectorAll("a");
        for (let i = 0; i < Math.min(8, links.length); i++) {
          const link: any = links[i];
          const href = link.getAttribute("href") || link.href;
          if (href) {
            const text = link.textContent ? link.textContent.trim().substring(0, 60) : "";
            topLinks.push({
              text: text,
              href: href,
            });
          }
        }

        const hasForms = document.querySelector("form") !== null;

        return {
          url: window.location.href,
          title: document.title,
          topSections: topSections,
          repeatedContainers: repeatedContainers,
          topLinks: topLinks,
          hasForms: hasForms,
        };
      }
    )) as PageObservation;

    console.log(
      `[BrowserNode] Observed page: ${observation.repeatedContainers.length} repeated container types, ${observation.topLinks.length} links`
    );
    return observation;
  }

  async evaluateInPage<T>(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fn: (arg: any) => T,
    arg?: any
  ): Promise<T> {
    this.ensurePageOpen();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.page!.evaluate as any)(fn, arg);
  }

  async detectCaptcha(): Promise<boolean> {
    this.ensurePageOpen();
    const hasCaptcha = await this.evaluateInPage(() => {
      const captchaIndicators = [
        document.querySelector('[data-cfasync]'),
        document.querySelector('iframe[src*="captcha"]'),
        document.querySelector('iframe[src*="challenge"]'),
        document.querySelector('[class*="captcha"]'),
        document.querySelector('[id*="captcha"]'),
        document.querySelector('script[src*="captcha-delivery"]'),
        document.querySelector('script[src*="challenge"]'),
      ];

      return captchaIndicators.some((el) => el !== null);
    });

    return hasCaptcha;
  }

  async waitForCaptchaDisappear(
    maxWaitMs: number = 30000,
    pollIntervalMs: number = 500
  ): Promise<boolean> {
    console.log("[BrowserNode] Detecting CAPTCHA...");
    try {
      const hasCaptcha = await this.detectCaptcha();
      if (!hasCaptcha) {
        console.log("[BrowserNode] No CAPTCHA detected");
        return true;
      }
    } catch (error) {
      console.log("[BrowserNode] Could not detect CAPTCHA (context issue), will wait anyway...");
    }

    console.log(
      "[BrowserNode] CAPTCHA detected! Waiting for it to disappear..."
    );
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitMs) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));

      try {
        const stillPresent = await this.detectCaptcha();
        if (!stillPresent) {
          const waitedMs = Date.now() - startTime;
          console.log(
            `[BrowserNode] CAPTCHA disappeared after ${waitedMs}ms. Waiting for content...`
          );
          // Wait for actual content to render - check body has children
          const contentLoaded = await this.waitForContentToLoad(maxWaitMs - (Date.now() - startTime));
          if (contentLoaded) {
            console.log("[BrowserNode] Content loaded successfully");
            return true;
          } else {
            console.log("[BrowserNode] Content did not load after CAPTCHA disappeared");
            return false;
          }
        }
      } catch (error) {
        // Ignore context errors during CAPTCHA detection
        // The page might be reloading
      }
    }

    console.log(
      `[BrowserNode] CAPTCHA still present after ${maxWaitMs}ms. Giving up.`
    );
    return false;
  }

  private async waitForContentToLoad(timeoutMs: number = 10000): Promise<boolean> {
    const startTime = Date.now();
    const checkIntervalMs = 250;
    console.log(`[BrowserNode] Waiting for content to load (timeout: ${timeoutMs}ms)...`);

    while (Date.now() - startTime < timeoutMs) {
      try {
        const result = await this.evaluateInPage(() => {
          const bodyChildren = document.body.children.length;
          const nonScriptChildren = Array.from(document.body.children).filter(
            (el) => el.tagName !== 'SCRIPT' && el.tagName !== 'STYLE'
          ).length;
          return { bodyChildren, nonScriptChildren };
        });

        const elapsed = Date.now() - startTime;
        console.log(`[BrowserNode] Content check at ${elapsed}ms: body=${result.bodyChildren} children, non-script=${result.nonScriptChildren}`);

        if (result.nonScriptChildren > 0) {
          console.log(`[BrowserNode] Content loaded with ${result.nonScriptChildren} non-script elements`);
          return true;
        }
      } catch (error) {
        console.log(`[BrowserNode] Error checking content: ${error}`);
      }

      await new Promise((resolve) => setTimeout(resolve, checkIntervalMs));
    }

    console.log(`[BrowserNode] Content load timeout after ${timeoutMs}ms`);
    return false;
  }

  async extractWithSchema(
    selector: string,
    schema: ExtractionSchema
  ): Promise<Record<string, string>[]> {
    this.ensurePageOpen();
    console.log(`[BrowserNode] Extracting data from "${selector}" with schema`);

    // Try primary selector
    let results = await this._extractInternal(selector, schema);
    if (results.length > 0) {
      console.log(`[BrowserNode] Extracted ${results.length} records`);
      return results;
    }

    // Fallback: try generic selectors if primary failed
    const fallbackSelectors = [
      "article",
      "[role='article']",
      ".article",
      ".story",
      ".post",
      "[data-testid*='article']",
      "[data-testid*='story']",
    ];

    for (const fallback of fallbackSelectors) {
      console.log(`[BrowserNode] Primary selector failed, trying fallback: ${fallback}`);
      results = await this._extractInternal(fallback, schema);
      if (results.length > 0) {
        console.log(`[BrowserNode] Extracted ${results.length} records with fallback`);
        return results;
      }
    }

    console.log("[BrowserNode] Extracted 0 records");
    return [];
  }

  private async _extractInternal(
    selector: string,
    schema: ExtractionSchema
  ): Promise<Record<string, string>[]> {
    try {
      return await this.page!.locator(selector).all().then(async (locators) => {
        const results: Record<string, string>[] = [];
        for (const locator of locators) {
          const record: Record<string, string> = {};
          for (const [fieldName, fieldSelector] of Object.entries(schema)) {
            try {
              const fieldLocator = locator.locator(fieldSelector);
              if (await fieldLocator.count() > 0) {
                const value = await fieldLocator.textContent();
                if (value) {
                  record[fieldName] = value.trim();
                }
              }
            } catch {
              // Field not found, skip
            }
          }
          if (Object.keys(record).length > 0) {
            results.push(record);
          }
        }
        return results;
      });
    } catch (error) {
      return [];
    }
  }
}
