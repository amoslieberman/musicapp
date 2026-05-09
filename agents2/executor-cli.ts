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

    // Print the formatted markdown summary
    console.log(result.summary);

    console.log(`\nFinal URL: ${result.currentUrl}`);
    console.log(`Steps executed: ${result.stepsExecuted}`);
    console.log(`LLM calls: ${result.llmCallsMade}`);
    console.log(`Records extracted: ${result.data.length}`);

    if (result.data.length > 0) {
      console.log("\nExtracted records:");
      result.data.forEach((record, i) => {
        console.log(`  ${i + 1}. ${JSON.stringify(record)}`);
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
