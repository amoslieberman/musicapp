import { BrowserNode } from "./poc/nodes/BrowserNode";
import { ExecutorNode } from "./poc/nodes/ExecutorNode";

async function testSeekingAlpha() {
  const browserNode = BrowserNode.getInstance();
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.error("OPENAI_API_KEY not set");
    process.exit(1);
  }

  if (!browserNode.isOpen()) {
    await browserNode.openBrowser(false);
  }

  const executor = new ExecutorNode(browserNode, apiKey);
  
  console.log("\n=== Testing Seeking Alpha Navigation ===\n");
  console.log("Prompt: Go to Seeking Alpha, find 3 stories, and navigate to the second one");
  
  const finalState = await executor.execute(
    "Go to seekingalpha.com, find 3 news stories, list them, then navigate to the second story"
  );

  console.log("\n📊 FINAL STATE:");
  console.log(`URL: ${finalState.current_url}`);
  console.log(`Iterations: ${finalState.iteration}`);
  console.log(`Actions taken: ${finalState.actions_taken.length}`);
  console.log("\nActions:");
  finalState.actions_taken.forEach((action, i) => {
    console.log(`  ${i + 1}. ${action.tool}: ${action.result.substring(0, 100)}...`);
  });
}

testSeekingAlpha().catch(console.error);
