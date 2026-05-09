import { BrowserNode } from "./BrowserNode";

/**
 * Example usage of BrowserNode for interacting with web pages
 */

async function exampleUsage() {
  // Get the singleton instance
  const browser = BrowserNode.getInstance();

  try {
    // Open the browser
    await browser.openBrowser();

    // Navigate to Reuters
    await browser.navigate("https://www.reuters.com");

    // Observe the page structure
    const pageModel = await browser.observePageStructure();

    // Print the page structure summary
    console.log(pageModel.summary());

    // Get all button texts
    const buttonTexts = pageModel.getButtonTexts();
    console.log("Available buttons:", buttonTexts);

    // Get all link texts
    const linkTexts = pageModel.getLinkTexts();
    console.log("Available links:", linkTexts.slice(0, 5)); // First 5

    // Get all headings
    const headingTexts = pageModel.getHeadingTexts();
    console.log("Page headings:", headingTexts.slice(0, 5));

    // Find a specific button
    const button = pageModel.getButtonByText("search");
    if (button) {
      console.log("Found search button:", button);
    }

    // Find elements by selector
    const allButtons = await browser.findElements("button");
    console.log(`Found ${allButtons.length} buttons on the page`);

    // Get page state
    const state = await browser.getPageState();
    console.log("Page state:", state);

    // Get text content
    const pageText = await browser.getPageText();
    console.log("Page text length:", pageText.length);

    // Wait for specific text
    const hasText = await browser.waitForText("World", 5000);
    console.log("Page contains 'World':", hasText);

    // Scroll down
    await browser.scroll("down", 500);
    console.log("Scrolled down");

    // Extract structured data from a container
    const data = await browser.extractStructuredData("body");
    console.log("Extracted data type:", typeof data);

    // Get page HTML
    const html = await browser.getPageContent();
    console.log("HTML content length:", html.length);
  } catch (error) {
    console.error("Error:", error);
  } finally {
    // Always close the browser
    await browser.closeBrowser();
  }
}

// Uncomment to run the example:
// exampleUsage().catch(console.error);
