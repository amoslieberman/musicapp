import * as readline from "readline";
import { BrowserNode } from "./poc/nodes/BrowserNode";
import { ExecutorNode } from "./poc/nodes/ExecutorNode";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

async function runExecutor(prompt: string): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("❌ Error: OPENAI_API_KEY not set");
    console.error("Run: export OPENAI_API_KEY=sk-...");
    process.exit(1);
  }

  const browserNode = BrowserNode.getInstance();
  const executor = new ExecutorNode(browserNode, apiKey);

  console.log("\n⏳ Executing prompt...\n");

  try {
    const result = await executor.execute(prompt);

    console.log("\n════════════════════════════════════════");
    console.log("RESULTS");
    console.log("════════════════════════════════════════\n");

    console.log(`✓ Final URL: ${result.current_url}`);
    console.log(`✓ Title: ${result.page_title}`);
    console.log(`✓ Iterations: ${result.iteration}`);
    console.log(`✓ Total actions: ${result.actions_taken.length}`);

    if (result.actions_taken.length > 0) {
      console.log("\nActions taken:");
      result.actions_taken.forEach((action, i) => {
        console.log(
          `  ${i + 1}. ${action.tool.padEnd(20)} → ${action.result}`
        );
      });
    }

    if (Object.keys(result.extracted_data).length > 0) {
      console.log("\nExtracted data:");
      Object.entries(result.extracted_data).forEach(([key, value]) => {
        const strValue =
          typeof value === "string"
            ? value.substring(0, 100)
            : JSON.stringify(value).substring(0, 100);
        console.log(`  ${key}: ${strValue}...`);
      });
    }

    console.log("\n════════════════════════════════════════\n");
  } catch (error) {
    console.error("\n❌ Error:", error);
  }

  askForPrompt();
}

function askForPrompt(): void {
  rl.question("🤖 Enter prompt (or 'quit' to exit): ", (input) => {
    if (input.toLowerCase() === "quit") {
      console.log("\n👋 Goodbye!");
      rl.close();
      process.exit(0);
    }

    if (!input.trim()) {
      console.log("❌ Prompt cannot be empty\n");
      askForPrompt();
      return;
    }

    runExecutor(input).catch((error) => {
      console.error("Error:", error);
      askForPrompt();
    });
  });
}

console.log("\n════════════════════════════════════════");
console.log("EXECUTOR TERMINAL");
console.log("════════════════════════════════════════");
console.log("\nA browser window will open for automation.");
console.log("Type your prompt and hit Enter.\n");

askForPrompt();
