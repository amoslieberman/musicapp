# BrowserNode POC - agents2

A proof-of-concept browser automation framework using Playwright with TypeScript, featuring a singleton BrowserNode class for controlling web interactions and a PageModel perception layer.

## Quick Start

### Install Dependencies
```bash
npm install
```

### Run Tests

**All browser tests:**
```bash
npm test
```

**Specific test suite:**
```bash
# Detailed test showing all page data at each step
npm test -- tests/poc/browserNode.treaty-detailed.test.ts

# Interactive test with real page interactions
npm test -- tests/poc/browserNode.interactive.test.ts

# Treaty of London Wikipedia test
npm test -- tests/poc/browserNode.treaty.test.ts

# All POC tests
npm test -- tests/poc/
```

## Project Structure

```
agents2/
├── poc/nodes/
│   ├── BrowserNode.ts          # Main singleton browser control class
│   ├── PageModel.ts            # Page perception/structure model
│   ├── example.ts              # Usage examples
│   └── index.ts                # Public exports
├── tests/poc/
│   ├── browserNode.treaty-detailed.test.ts   # Shows detailed data output
│   ├── browserNode.treaty.test.ts            # Navigate & click on Wikipedia
│   ├── browserNode.interactive.test.ts       # Interactive page interactions
│   ├── browserNode.persistent.test.ts        # Persistent browser session
│   └── browserNode.test.ts                   # Comprehensive test suite
├── package.json                # Dependencies & scripts
├── tsconfig.json               # TypeScript configuration
└── vitest.config.ts            # Test runner configuration
```

## What is BrowserNode?

A mid-level control layer for Playwright that provides:

- **Singleton Browser Instance** - One persistent browser window
- **Anti-Detection Headers** - Stealth mode to avoid detection
- **Element Finding** - Find and interact with page elements
- **Content Extraction** - Get text, HTML, and structured data
- **Page Observation** - Generate page models for perception
- **Logging** - Detailed console output for debugging

## Key Features

### BrowserNode Methods

```typescript
// Lifecycle
await node.openBrowser(false);  // false = visible, true = headless
await node.closeBrowser(true);  // true = keep open, false = close
await node.kill();              // Kill and reset singleton

// Navigation
await node.navigate("https://example.com");
const state = await node.getPageState();  // { url, title, viewportSize }

// Element Interaction
await node.findElement(selector);         // Find first visible element
await node.findElements(selector);        // Find all visible elements
await node.click(selector);                // Click element
await node.type(selector, text);           // Fill input with text
await node.typeIncremental(selector, text); // Type character by character

// Page Observation
const pageModel = await node.observePageStructure(); // Get PageModel
const buttons = pageModel.getButtonTexts();
const links = pageModel.getLinkUrls();
const headings = pageModel.getHeadingTexts();

// Content Extraction
const text = await node.getPageText();     // Plain text
const html = await node.getPageContent();  // HTML
const data = await node.extractStructuredData(selector); // JSON

// Scrolling
await node.scroll("down", 500);
await node.scrollToElement(selector);

// Waiting
await node.waitForSelector(selector, 5000);
await node.waitForText(text, 5000);
```

### PageModel

Represents the observable page structure:

```typescript
const pageModel = await node.observePageStructure();

pageModel.title;           // Page title
pageModel.url;             // Current URL
pageModel.buttons;         // Array of button ElementInfo
pageModel.links;           // Array of link ElementInfo
pageModel.inputs;          // Array of input ElementInfo
pageModel.headings;        // Array of heading ElementInfo

// Utilities
pageModel.getButtonTexts();      // String[]
pageModel.getLinkUrls();         // String[]
pageModel.getLinkTexts();        // String[]
pageModel.getHeadingTexts();     // String[]
pageModel.getButtonByText(text); // ElementInfo | undefined
pageModel.getLinkByText(text);   // ElementInfo | undefined
pageModel.summary();             // Formatted string
pageModel.toJSON();              // PageModelData
```

## Example: Navigate & Click Link

```typescript
import { BrowserNode } from "./poc/nodes/BrowserNode";

const node = BrowserNode.getInstance();
await node.openBrowser(false);  // Open visible browser

// Navigate to page
await node.navigate("https://en.wikipedia.org/wiki/Main_Page");

// Get page structure
const pageModel = await node.observePageStructure();
console.log(pageModel.summary());

// Find a link
const links = await node.findElements("a");
const targetLink = links.find(link => 
  link.text.includes("First Treaty")
);

// Click it
if (targetLink) {
  await node.click(`a:has-text("${targetLink.text}")`);
}

// Observe new page
const newState = await node.getPageState();
console.log(newState.url);
console.log(newState.title);

// Keep browser open or close
// await node.closeBrowser(true);  // Keep open
// await node.kill();              // Kill browser
```

## Test Examples

### Treaty of London Test
Navigates to Wikipedia Main Page, finds the "First Treaty of London" link, and clicks it:
```bash
npm test -- tests/poc/browserNode.treaty-detailed.test.ts
```

Shows detailed output:
- Page state at each step (URL, title, viewport)
- Links found with full data (text, href, attributes)
- PageModel structure (buttons, links, inputs, headings)
- Page content (text and HTML)
- Element counts after interactions

### Interactive Test
Tests page interactions with delays so you can watch:
```bash
npm test -- tests/poc/browserNode.interactive.test.ts
```

### Persistent Session
Uses a persistent browser window across multiple tests:
```bash
npm test -- tests/poc/browserNode.persistent.test.ts
```

## Build

```bash
npm run build        # Build TypeScript
npm run dev          # Watch mode
```

## Configuration

### Playwright Options
Edit `poc/nodes/BrowserNode.ts`:
- `headless: false` - Show browser window
- `headless: true` - Run in background

### Anti-Detection
Built-in stealth features:
- Disables `navigator.webdriver` detection
- Sets realistic user agent
- Includes Chrome plugin objects
- Custom locale and language

## Notes

- Tests use real websites (example.com, wikipedia.org)
- All tests run with visible browser window
- Singleton instance persists across test runs
- Each test has extended timeouts (15-20 seconds)
- HTML content can be large (300KB+) depending on page

## Architecture Goals

1. **Simplicity** - Easy-to-use API for browser automation
2. **Observability** - Detailed logging at each step
3. **Perception** - PageModel as a perception layer
4. **Extensibility** - Can be generalized for different use cases
5. **Testing** - Comprehensive test coverage with real interactions
