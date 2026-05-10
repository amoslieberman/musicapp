import { BrowserNode } from "./poc/nodes/BrowserNode";
import { PageTreeAnalyzer } from "./poc/nodes/PageTreeAnalyzer";

async function testReuters() {
  const browserNode = BrowserNode.getInstance();

  try {
    console.log("Opening browser...");
    await browserNode.openBrowser(false);

    console.log("Navigating to Reuters...");
    await browserNode.navigate("https://www.reuters.com");
    const state = await browserNode.getPageState();
    console.log(`Page title: ${state.title}`);
    console.log(`Current URL: ${state.url}\n`);

    console.log("=".repeat(80));
    console.log("EVALUATING PAGE STRUCTURE");
    console.log("=".repeat(80) + "\n");

    // Get the raw page content
    const rawStructure = await browserNode.evaluateInPage(() => {
      const body = document.body;
      const html = document.documentElement;

      return {
        bodyChildren: body.children.length,
        htmlChildren: html.children.length,
        bodyClassList: Array.from(body.classList),
        bodyId: body.id,
        documnetTitle: document.title,
        allElements: document.querySelectorAll("*").length,
      };
    });

    console.log("Raw page structure:", JSON.stringify(rawStructure, null, 2));

    // Try to find articles/stories
    const articleSearch = await browserNode.evaluateInPage(() => {
      const selectors = [
        "article",
        "[data-article]",
        ".article",
        ".story",
        ".news-item",
        "[role='article']",
        ".card",
        "[data-testid*='article']",
        "[data-testid*='story']",
        "div[data-testid]",
      ];

      const results: any = {};

      for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        results[selector] = elements.length;

        if (elements.length > 0 && elements.length <= 20) {
          const first = elements[0] as HTMLElement;
          results[`${selector}_sample`] = {
            html: first.outerHTML.substring(0, 500),
            text: first.textContent?.substring(0, 200),
            classes: first.className,
            id: first.id,
          };
        }
      }

      return results;
    });

    console.log("\nArticle selectors found:");
    console.log(JSON.stringify(articleSearch, null, 2));

    // Look at main content areas
    console.log("\n" + "=".repeat(80));
    console.log("SEARCHING FOR CONTENT CONTAINERS");
    console.log("=".repeat(80) + "\n");

    const contentSearch = await browserNode.evaluateInPage(() => {
      const main = document.querySelector("main");
      const primary = document.querySelector("[role='main']");
      const feed = document.querySelector("[data-testid='feed']");
      const container = document.querySelector(".container");

      return {
        main: {
          exists: !!main,
          children: main?.children.length || 0,
          preview: main?.textContent?.substring(0, 300),
        },
        primary: {
          exists: !!primary,
          children: primary?.children.length || 0,
          preview: primary?.textContent?.substring(0, 300),
        },
        feed: {
          exists: !!feed,
          children: feed?.children.length || 0,
          preview: feed?.textContent?.substring(0, 300),
        },
        container: {
          exists: !!container,
          children: container?.children.length || 0,
          preview: container?.textContent?.substring(0, 300),
        },
      };
    });

    console.log("Content containers:");
    console.log(JSON.stringify(contentSearch, null, 2));

    // Try the PageTreeAnalyzer
    console.log("\n" + "=".repeat(80));
    console.log("BUILDING PAGE TREE");
    console.log("=".repeat(80) + "\n");

    const treeAnalyzer = new PageTreeAnalyzer(browserNode);
    const tree = await treeAnalyzer.buildPageTree(3);

    console.log("Tree built. Printing structure:");
    treeAnalyzer.printTree();

    // Try common news selectors
    console.log("\n" + "=".repeat(80));
    console.log("ATTEMPTING DATA EXTRACTION");
    console.log("=".repeat(80) + "\n");

    const extractionTests: Array<{
      selector: string;
      schema: Record<string, string>;
    }> = [
      {
        selector: "article",
        schema: { title: "h2", description: "p", url: "a[href]" },
      },
      {
        selector: "[data-testid='card']",
        schema: { title: "a", description: "span", url: "a[href]" },
      },
      {
        selector: "a[data-testid*='Link']",
        schema: { title: "span", url: "a[href]" },
      },
    ];

    for (const test of extractionTests) {
      console.log(`\nTrying selector: "${test.selector}"`);
      try {
        const results = await browserNode.extractWithSchema(
          test.selector,
          test.schema
        );
        console.log(`  Found: ${results.length} records`);
        if (results.length > 0) {
          console.log(`  First record:`, JSON.stringify(results[0], null, 2));
        }
      } catch (error) {
        console.log(`  Error: ${error}`);
      }
    }

    // Get raw HTML of first few body children
    console.log("\n" + "=".repeat(80));
    console.log("FIRST FEW BODY ELEMENTS (HTML)");
    console.log("=".repeat(80) + "\n");

    const bodyHTML = await browserNode.evaluateInPage(() => {
      const elements = Array.from(document.body.children).slice(0, 5);
      return elements.map((el: any, idx: number) => ({
        index: idx,
        tag: el.tagName,
        classes: el.className,
        id: el.id,
        childCount: el.children.length,
        html: el.outerHTML.substring(0, 300),
      }));
    });

    console.log(JSON.stringify(bodyHTML, null, 2));

    console.log("\n" + "=".repeat(80));
    console.log("TEST COMPLETE");
    console.log("=".repeat(80));
  } catch (error) {
    console.error("Error:", error);
  } finally {
    await browserNode.closeBrowser(false);
    BrowserNode.resetInstance();
  }
}

testReuters();
