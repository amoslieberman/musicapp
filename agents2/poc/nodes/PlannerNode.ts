import { PageNode } from "./BrowserNode";

export type PlanStep =
  | { step: 'navigate'; url: string; reason: string }
  | { step: 'extract'; selector: string; schema: Record<string, string>; reason: string }
  | { step: 'click'; target: string; reason: string }
  | { step: 'scroll'; direction: 'up' | 'down'; amount?: number; reason: string };

export class PlannerNode {
  private openaiApiKey: string;
  private model: string = "gpt-4o-mini";

  constructor(openaiApiKey: string) {
    this.openaiApiKey = openaiApiKey;
  }

  async plan(goal: string, tree: PageNode): Promise<PlanStep[]> {
    const repeatedNodes = this._findRepeatedNodes(tree);
    const treeDescription = this._describeTree(tree, repeatedNodes);

    const systemPrompt = `You are a browser automation planner. Given a page tree structure and a goal,
generate a JSON array of steps to accomplish the goal.

IMPORTANT: Before navigating to a new URL, check if the goal can be accomplished on the current page.
- If the goal mentions content ("article about X", "find Y", "visit Z"), search the page tree for matching items
- Use extract to find items matching the goal, then click on them
- Only navigate if the goal explicitly requires a new URL

The page tree shows the hierarchy of elements on the page. "repeated" nodes contain multiple similar items
(like articles, products, search results). When extracting data from repeated nodes:
- selector: the CSS selector for the repeated container (provided in the tree)
- schema: map field names to their sub-selectors within each item

Available step types:
- navigate: {step: "navigate", url: "...", reason: "..."} — only if goal requires a new URL
- extract: {step: "extract", selector: "...", schema: {...}, reason: "..."} — to find items
- click: {step: "click", target: "...", reason: "..."} — to interact with found items
- scroll: {step: "scroll", direction: "up"|"down", amount: 500, reason: "..."} — to load more

Return ONLY a valid JSON array of steps. No explanation.`;

    const userPrompt = `Page Tree Structure:
${treeDescription}

Goal: ${goal}

Generate the complete execution plan as a JSON array.`;

    console.log("[Planner] Planning with page tree (gpt-4o-mini)...");
    console.log(`[Planner] Tree description size: ${treeDescription.length} chars`);

    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 1000,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI error: ${response.statusText}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const content = data.choices[0].message.content;

      console.log("[Planner] Response:", content);

      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error("Could not parse JSON array from Planner response");
      }

      const plan = JSON.parse(jsonMatch[0]) as PlanStep[];
      return plan;
    } catch (error) {
      console.error("[Planner] Planning error:", error);
      throw error;
    }
  }

  private _findRepeatedNodes(node: PageNode, repeated: PageNode[] = []): PageNode[] {
    if (node.type === "repeated") {
      repeated.push(node);
    }
    if (node.children) {
      for (const child of node.children) {
        this._findRepeatedNodes(child, repeated);
      }
    }
    return repeated;
  }

  private _describeTree(tree: PageNode, repeatedNodes: PageNode[]): string {
    let desc = this._describeNode(tree, 0);

    if (repeatedNodes.length > 0) {
      desc += "\n\nRepeated Containers (likely data items like articles, products):\n";
      for (const node of repeatedNodes) {
        desc += `\n- Selector: ${node.selector}`;
        if (node.structure) {
          desc += `\n  Available fields: ${Object.keys(node.structure).join(", ")}`;
          desc += `\n  Structure: ${JSON.stringify(node.structure, null, 2)}`;
        }
      }
    }

    return desc;
  }

  private _describeNode(node: PageNode, depth: number): string {
    const indent = "  ".repeat(depth);
    let desc = `${indent}${node.type.toUpperCase()} - ${node.selector}\n`;
    desc += `${indent}  Preview: ${node.preview.substring(0, 80)}...\n`;

    if (node.children && depth < 3) {
      for (const child of node.children.slice(0, 3)) {
        desc += this._describeNode(child, depth + 1);
      }
    }

    return desc;
  }
}
