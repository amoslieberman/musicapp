import { BrowserNode, PageNode, PageNodeType, PageNodeStructure, ExtractionSchema } from "./BrowserNode";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

export class PageTreeAnalyzer {
  private browserNode: BrowserNode;
  private cacheDir: string;
  private cacheHash: string = "";
  private tree: PageNode | null = null;

  constructor(browserNode: BrowserNode, cacheDir: string = ".cache/page-trees") {
    this.browserNode = browserNode;
    this.cacheDir = cacheDir;
    this.ensureCacheDir();
  }

  private ensureCacheDir(): void {
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true });
    }
  }

  private getCacheKey(url: string): string {
    const hash = crypto.createHash("md5").update(url).digest("hex");
    return path.join(this.cacheDir, hash);
  }

  private loadCacheIfAvailable(url: string): PageNode | null {
    const cacheKey = this.getCacheKey(url);
    const treeFile = path.join(cacheKey, "tree.json");

    if (fs.existsSync(treeFile)) {
      try {
        const data = fs.readFileSync(treeFile, "utf-8");
        console.log("[PageTreeAnalyzer] Loaded tree from cache");
        return JSON.parse(data) as PageNode;
      } catch (error) {
        console.error("[PageTreeAnalyzer] Error loading cache:", error);
      }
    }
    return null;
  }

  private saveToCache(url: string, tree: PageNode): void {
    // Don't cache blank pages
    if (url === "about:blank") {
      return;
    }

    const cacheKey = this.getCacheKey(url);
    const treeFile = path.join(cacheKey, "tree.json");

    try {
      fs.mkdirSync(cacheKey, { recursive: true });
      fs.writeFileSync(treeFile, JSON.stringify(tree, null, 2));
      console.log(`[PageTreeAnalyzer] Cached tree to ${treeFile}`);
    } catch (error) {
      console.error("[PageTreeAnalyzer] Error saving cache:", error);
    }
  }

  async buildPageTree(
    maxDepth: number = 2,
    stopCondition?: (node: PageNode) => boolean,
    waitForCaptcha: boolean = true,
    forceRebuild: boolean = false
  ): Promise<PageNode> {
    const state = await this.browserNode.getPageState();

    // Try to load from cache first (unless forced rebuild)
    if (!forceRebuild) {
      const cached = this.loadCacheIfAvailable(state.url);
      if (cached) {
        this.tree = cached;
        this.cacheHash = state.url;
        return cached;
      }
    }

    console.log(
      `[PageTreeAnalyzer] Building page tree (maxDepth: ${maxDepth})...`
    );

    const root = await this.browserNode.evaluateInPage(() => {
      const body = document.body;

      return {
        id: "root",
        type: "section",
        selector: "body",
        tag: "body",
        classes: Array.from(body.classList),
        depth: 0,
        preview: body.textContent?.substring(0, 200) || "",
        childCount: body.children.length,
        isExpanded: false,
      };
    });

    this.tree = root as PageNode;

    // Recursively build tree
    await this._buildRecursive(this.tree, maxDepth, stopCondition);

    // Save to cache
    this.saveToCache(state.url, this.tree);
    this.cacheHash = state.url;

    return this.tree;
  }

  private async _buildRecursive(
    node: PageNode,
    maxDepth: number,
    stopCondition?: (node: PageNode) => boolean
  ): Promise<void> {
    if (node.depth >= maxDepth) {
      return;
    }

    if (stopCondition?.(node)) {
      return;
    }

    // Evaluate children in the browser context - simplified to avoid __name issue
    const childRawData = await this.browserNode.evaluateInPage(
      (selector: string) => {
        const parent = document.querySelector(selector);
        if (!parent) return [];

        const children: any[] = [];
        const childElements = Array.from(parent.children).slice(0, 10);

        for (const child of childElements) {
          const el = child as HTMLElement;
          children.push({
            id: `${el.tagName}-${children.length}`,
            tagName: el.tagName.toLowerCase(),
            classNames: el.className,
            elementId: el.id,
            textPreview: el.textContent?.substring(0, 200) || "",
            childCount: el.children.length,
          });
        }

        return children;
      },
      node.selector
    );

    // If body has no children, look for main content area
    if (!Array.isArray(childRawData) || childRawData.length === 0 || (childRawData.length === 1 && (childRawData[0] as any).tagName === 'script')) {
      // Try to find main content area
      const mainContent = await this.browserNode.evaluateInPage(
        () => {
          const main = document.querySelector("main") ||
                       document.querySelector("[role='main']") ||
                       document.querySelector("article") ||
                       document.querySelector(".content") ||
                       document.querySelector("#content") ||
                       document.body;

          const children: any[] = [];
          const childElements = Array.from(main.children).slice(0, 15);

          for (const child of childElements) {
            const el = child as HTMLElement;
            if (el.textContent && el.textContent.trim().length > 0) {
              children.push({
                tagName: el.tagName.toLowerCase(),
                classNames: el.className,
                elementId: el.id,
                textPreview: el.textContent.substring(0, 200),
                childCount: el.children.length,
              });
            }
          }

          return children;
        }
      );

      if (Array.isArray(mainContent) && mainContent.length > 0) {
        const childData = (mainContent as any[]).map((rawChild, idx) => ({
          id: `${node.selector}-content-${idx}`,
          type: "section" as PageNodeType,
          selector: rawChild.elementId ?
            `#${rawChild.elementId}` :
            `${rawChild.tagName}${rawChild.classNames ? '.' + rawChild.classNames.split(' ').slice(0, 2).join('.') : ''}`,
          depth: node.depth + 1,
          tag: rawChild.tagName,
          classes: rawChild.classNames.split(' ').filter((c: string) => c),
          preview: rawChild.textPreview,
          childCount: rawChild.childCount,
          isExpanded: false,
        }));

        node.children = childData;
        this._classifyNodes(node.children);

        for (let i = 0; i < Math.min(3, node.children.length); i++) {
          const child = node.children[i];
          if (child.type === "repeated") {
            await this._analyzeRepeatedContainer(child);
          } else {
            await this._buildRecursive(child, maxDepth, stopCondition);
          }
        }
        return;
      }
      return;
    }

    // Convert raw DOM data to PageNode with selectors
    const childData = (childRawData as any[]).map((rawChild, idx) => ({
      id: `${node.selector}-child-${idx}`,
      type: "section" as PageNodeType,
      selector: `${node.selector} > ${rawChild.tagName}${rawChild.classNames ? '.' + rawChild.classNames.split(' ').slice(0, 2).join('.') : ''}`,
      depth: node.depth + 1,
      tag: rawChild.tagName,
      classes: rawChild.classNames.split(' ').filter((c: string) => c),
      preview: rawChild.textPreview,
      childCount: rawChild.childCount,
      isExpanded: false,
    }));

    if (!Array.isArray(childData) || childData.length === 0) {
      return;
    }

    node.children = childData as PageNode[];

    // Classify children (section vs repeated vs leaf)
    this._classifyNodes(node.children);

    // Recurse into children, but limit branching
    for (let i = 0; i < Math.min(3, node.children.length); i++) {
      const child = node.children[i];
      if (child.type === "repeated") {
        // For repeated containers, get structure of first item
        await this._analyzeRepeatedContainer(child);
      } else {
        // Recurse into sections
        await this._buildRecursive(child, maxDepth, stopCondition);
      }
    }
  }

  private _classifyNodes(nodes: PageNode[]): void {
    const tagCounts: Record<string, number> = {};

    for (const node of nodes) {
      tagCounts[node.tag] = (tagCounts[node.tag] || 0) + 1;
    }

    // If multiple nodes with same tag/structure, mark as repeated
    for (const node of nodes) {
      if (
        tagCounts[node.tag] >= 3 &&
        node.childCount > 0 &&
        node.tag !== "script" &&
        node.tag !== "style"
      ) {
        node.type = "repeated";
      } else if (node.childCount === 0 || node.preview.length < 50) {
        node.type = "leaf";
      } else {
        node.type = "section";
      }
    }
  }

  private async _analyzeRepeatedContainer(node: PageNode): Promise<void> {
    console.log(
      `[PageTreeAnalyzer] Analyzing repeated container: ${node.selector}`
    );

    const structure = await this.browserNode.evaluateInPage(
      (selector: string) => {
        const elements = document.querySelectorAll(selector);
        if (elements.length === 0) return null;

        const first = elements[0] as HTMLElement;
        const result: any = {
          itemCount: elements.length,
          structure: {},
          firstItemPreview: first.textContent?.substring(0, 300) || "",
        };

        // Analyze all child elements of the first repeated item
        const children = first.children;
        for (let i = 0; i < Math.min(10, children.length); i++) {
          const child = children[i] as HTMLElement;
          const text = child.textContent?.trim().substring(0, 100) || "";

          if (text.length > 0) {
            // Generate selector
            const childId = child.id;
            const childClass = (child as any).className || "";
            const childTag = child.tagName.toLowerCase();

            let childSelector = childTag;
            if (childId) {
              childSelector = `#${childId}`;
            } else if (childClass) {
              const classes = childClass
                .split(" ")
                .filter((c: string) => c)
                .slice(0, 2)
                .join(".");
              if (classes) {
                childSelector = `${childTag}.${classes}`;
              }
            }

            // Guess field name
            let fieldName = `field_${childTag}_${i}`;
            if (childClass.includes("title") || childClass.includes("headline")) {
              fieldName = "title";
            } else if (
              childClass.includes("desc") ||
              childClass.includes("summary")
            ) {
              fieldName = "description";
            } else if (
              childClass.includes("date") ||
              childClass.includes("time")
            ) {
              fieldName = "date";
            } else if (childClass.includes("author")) {
              fieldName = "author";
            } else if (childTag === "a") {
              fieldName = "url";
            } else if (text.length > 100) {
              fieldName = "description";
            } else if (text.length > 30) {
              fieldName = "title";
            }

            result.structure[fieldName] = {
              selector: childSelector,
              sample: text,
              tag: childTag,
            };
          }
        }

        return result;
      },
      node.selector
    );

    if (structure && structure.structure) {
      node.structure = structure.structure as PageNodeStructure;
      node.preview = structure.firstItemPreview;
    }
  }

  async drillDown(
    node: PageNode,
    itemIndices: number[] = [0]
  ): Promise<Record<string, string>[]> {
    if (node.type !== "repeated") {
      throw new Error(
        "Can only drill down into repeated containers"
      );
    }

    if (!node.structure) {
      await this._analyzeRepeatedContainer(node);
    }

    // Prepare data to pass to evaluate
    const structureStr = JSON.stringify(node.structure);
    const selector = node.selector;

    const results = await this.browserNode.evaluateInPage(
      (data: any) => {
        const { selector, indices, structure } = data;
        const elements = document.querySelectorAll(selector);
        const extracted: any[] = [];

        for (const idx of indices) {
          if (idx >= elements.length) break;

          const item = elements[idx] as HTMLElement;
          const record: any = {};

          for (const [fieldName, fieldInfo] of Object.entries(structure)) {
            const fieldEl = item.querySelector((fieldInfo as any).selector);
            if (fieldEl) {
              if (
                (fieldInfo as any).selector.includes("[href]") ||
                fieldEl.tagName === "A"
              ) {
                const href =
                  (fieldEl as any).href ||
                  fieldEl.getAttribute("href");
                if (href) {
                  record[fieldName] = href;
                }
              } else {
                record[fieldName] = fieldEl.textContent?.trim() || "";
              }
            }
          }

          if (Object.keys(record).length > 0) {
            extracted.push(record);
          }
        }

        return extracted;
      },
      { selector, indices: itemIndices, structure: node.structure }
    );

    return results as Record<string, string>[];
  }

  async extractFromNode(
    node: PageNode,
    schema: ExtractionSchema
  ): Promise<Record<string, string>[]> {
    return this.browserNode.extractWithSchema(node.selector, schema);
  }

  find(query: string): PageNode | null {
    if (!this.tree) return null;
    return this._findRecursive(this.tree, query);
  }

  private _findRecursive(node: PageNode, query: string): PageNode | null {
    if (
      node.selector.includes(query) ||
      node.id.includes(query) ||
      node.preview.includes(query)
    ) {
      return node;
    }

    if (node.children) {
      for (const child of node.children) {
        const result = this._findRecursive(child, query);
        if (result) return result;
      }
    }

    return null;
  }

  getTree(): PageNode | null {
    return this.tree;
  }

  private _generateSelector(el: HTMLElement): string {
    if (el.id) return `#${el.id}`;

    const classes = Array.from(el.classList).slice(0, 2).join(".");
    if (classes) return `${el.tagName.toLowerCase()}.${classes}`;

    const parent = el.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children);
      const index = siblings.indexOf(el);
      if (index > 0) {
        return `${el.tagName.toLowerCase()}:nth-child(${index + 1})`;
      }
    }

    return el.tagName.toLowerCase();
  }

  private _guessFieldName(el: HTMLElement, text: string): string {
    const classes = el.getAttribute("class") || "";
    const id = el.getAttribute("id") || "";

    if (
      classes.includes("title") ||
      classes.includes("headline") ||
      id.includes("title")
    ) {
      return "title";
    }
    if (
      classes.includes("desc") ||
      classes.includes("summary") ||
      classes.includes("excerpt")
    ) {
      return "description";
    }
    if (
      classes.includes("date") ||
      classes.includes("time") ||
      classes.includes("published")
    ) {
      return "date";
    }
    if (classes.includes("author") || id.includes("author")) {
      return "author";
    }
    if (el.tagName === "A") {
      return "url";
    }

    // Guess based on text length
    if (text.length > 100) return "description";
    if (text.length > 30) return "title";

    return `field_${el.tagName.toLowerCase()}`;
  }

  printTree(node: PageNode = this.tree!): void {
    if (!node) return;
    this._printRecursive(node, 0);
  }

  private _printRecursive(node: PageNode, indent: number): void {
    const prefix = "  ".repeat(indent);
    const marker =
      node.type === "repeated" ? "🔁" : node.type === "section" ? "📦" : "📄";

    console.log(
      `${prefix}${marker} [${node.type}] ${node.selector} (${node.childCount} children)`
    );
    console.log(`${prefix}   Preview: ${node.preview.substring(0, 60)}...`);

    if (node.structure) {
      console.log(`${prefix}   Fields: ${Object.keys(node.structure).join(", ")}`);
    }

    if (node.children && indent < 3) {
      for (const child of node.children.slice(0, 2)) {
        this._printRecursive(child, indent + 1);
      }
    }
  }
}
