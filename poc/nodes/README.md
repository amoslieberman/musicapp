# BrowserNode POC

A mid-level control layer for browser automation using Playwright. This is a proof-of-concept implementation that provides a clean abstraction for interacting with web pages.

## Overview

BrowserNode is a TypeScript class that:

- **Manages a singleton browser instance** - Ensures only one browser is open at a time
- **Generates page models** - Creates a perception layer representing observable page elements
- **Provides high-level interactions** - Abstracts away Playwright complexity with intuitive methods

## Architecture

### BrowserNode Class
The main control layer that manages browser lifecycle and page interactions.

**Key Features:**
- Singleton pattern for browser instance management
- Navigation and page state tracking
- Element finding and interaction
- Content extraction and observation
- Wait operations for dynamic content

### PageModel Class
A perception layer that represents the observable page structure.

**Key Features:**
- Stores page metadata (title, URL)
- Caches observable elements (buttons, links, inputs, headings)
- Provides utility methods to query and find elements
- Generates summaries for debugging

## API

### BrowserNode Methods

#### Lifecycle
```typescript
// Get singleton instance
const browser = BrowserNode.getInstance();

// Open/close browser
await browser.openBrowser();
await browser.closeBrowser();
```

#### Navigation
```typescript
// Navigate to a URL
await browser.navigate("https://www.reuters.com");

// Get current page state
const state = await browser.getPageState();
// Returns: { url, title, viewportSize }
```

#### Element Finding
```typescript
// Find single element (returns first visible match or null)
const element = await browser.findElement("button");
// Returns: { selector, text, tagName, isVisible, attributes }

// Find multiple elements
const buttons = await browser.findElements("button");
// Returns: ElementInfo[]
```

#### Element Interaction
```typescript
// Click element
await browser.click("button");

// Type text (fills entire field)
await browser.type("input", "search term");

// Type incrementally (character by character)
await browser.typeIncremental("input", "search term");

// Scroll
await browser.scroll("down", 500);
await browser.scroll("up", 500);

// Scroll element into view
await browser.scrollToElement("selector");
```

#### Page Observation
```typescript
// Get page structure as a model
const pageModel = await browser.observePageStructure();

// PageModel provides:
pageModel.getButtonTexts();        // String[]
pageModel.getLinkUrls();           // String[]
pageModel.getLinkTexts();          // String[]
pageModel.getHeadingTexts();       // String[]
pageModel.getInputPlaceholders();  // String[]
pageModel.getButtonByText(text);   // ElementInfo | undefined
pageModel.getLinkByText(text);     // ElementInfo | undefined
pageModel.summary();               // String (formatted summary)
pageModel.toJSON();                // PageModelData
```

#### Content Extraction
```typescript
// Get all text content
const text = await browser.getPageText();

// Get HTML content
const html = await browser.getPageContent();

// Extract structured data from element
const data = await browser.extractStructuredData("selector");
// Returns: StructuredData (nested object representation)
```

#### Waiting
```typescript
// Wait for selector to appear
const found = await browser.waitForSelector("selector", 5000);
// Returns: boolean

// Wait for text to appear
const found = await browser.waitForText("text", 5000);
// Returns: boolean
```

## Usage Examples

### Basic Navigation and Observation
```typescript
const browser = BrowserNode.getInstance();
await browser.openBrowser();

// Navigate to a page
await browser.navigate("https://www.reuters.com");

// Get page structure
const pageModel = await browser.observePageStructure();

console.log(pageModel.summary());
// Output:
// Page: Reuters
// URL: https://www.reuters.com
// Buttons: 5 (Search, Sign In, Subscribe)
// Links: 24 (World, Markets, Business)
// Inputs: 2 (Search box, Login)
// Headings: 3 (Latest News, Markets Update, Top Stories)

await browser.closeBrowser();
```

### Finding and Clicking Elements
```typescript
const browser = BrowserNode.getInstance();
await browser.openBrowser();
await browser.navigate("https://www.reuters.com");

// Find a search button
const buttons = await browser.findElements("button");
if (buttons.length > 0) {
  await browser.click(`button:has-text("${buttons[0].text}")`);
}

// Use page model to find by text
const pageModel = await browser.observePageStructure();
const searchButton = pageModel.getButtonByText("search");
if (searchButton) {
  console.log("Found search button:", searchButton.text);
}

await browser.closeBrowser();
```

### Interacting with Forms
```typescript
const browser = BrowserNode.getInstance();
await browser.openBrowser();
await browser.navigate("https://www.reuters.com");

// Find search input
const inputs = await browser.findElements("input");
if (inputs.length > 0) {
  // Type in search box
  await browser.type("input", "technology news");
  
  // Submit (click search button)
  await browser.click("button[type='submit']");
  
  // Wait for results
  await browser.waitForSelector(".search-results", 5000);
}

await browser.closeBrowser();
```

### Scrolling and Content Extraction
```typescript
const browser = BrowserNode.getInstance();
await browser.openBrowser();
await browser.navigate("https://www.reuters.com");

// Scroll down to load more content
await browser.scroll("down", 500);

// Wait for dynamic content
const hasNewContent = await browser.waitForText("Breaking News", 5000);

// Extract page text
const pageText = await browser.getPageText();
console.log("Page length:", pageText.length);

await browser.closeBrowser();
```

## Testing

The POC includes comprehensive tests using Reuters as the sample page:

```bash
npm test -- tests/poc/browserNode.test.ts
```

### Test Coverage

- **Singleton Pattern** - Verifies single instance management
- **Browser Lifecycle** - Tests open/close and state management
- **Navigation** - Tests page navigation and state tracking
- **Page Observation** - Tests structure observation and page models
- **Element Finding** - Tests finding single and multiple elements
- **Element Interaction** - Tests clicking, typing, scrolling
- **Page Content** - Tests text and HTML extraction
- **Wait Operations** - Tests selector and text waiting
- **Page Model Utilities** - Tests element lookup and serialization
- **Structured Data Extraction** - Tests data extraction from elements
- **Integration Tests** - Tests complete workflows

## Design Decisions

1. **Singleton Pattern** - Ensures only one browser instance exists, managing resources efficiently
2. **PageModel Abstraction** - Separates page observation from interaction, creating a perception layer
3. **Selector-Based Finding** - Uses CSS selectors for flexibility and consistency with Playwright
4. **Observable Elements** - Focuses on visible, interactive elements (buttons, links, inputs, headings)
5. **Error Handling** - Throws clear errors at boundaries, returns null/false for missing elements
6. **Immutable Element Info** - Element information is captured at observation time for consistency

## Next Steps

This POC can be generalized by:

1. **Generic Selector Strategy** - Support custom selector patterns and attributes
2. **Page Model Extensions** - Add custom observable types
3. **Interaction Profiles** - Support different interaction patterns (form filling, navigation)
4. **Performance Metrics** - Track page load times, element visibility, etc.
5. **Screenshot Capture** - Capture page state at key points
6. **Session Persistence** - Save/restore browser session state

## Files

- `BrowserNode.ts` - Main browser control class
- `PageModel.ts` - Page perception layer
- `index.ts` - Public exports
- `example.ts` - Example usage
- `tests/poc/browserNode.test.ts` - Comprehensive test suite
