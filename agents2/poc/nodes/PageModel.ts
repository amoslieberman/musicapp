import { ElementInfo } from "./BrowserNode";

export interface PageModelData {
  title: string;
  url: string;
  buttons: ElementInfo[];
  links: ElementInfo[];
  inputs: ElementInfo[];
  headings: ElementInfo[];
}

export class PageModel {
  title: string;
  url: string;
  buttons: ElementInfo[];
  links: ElementInfo[];
  inputs: ElementInfo[];
  headings: ElementInfo[];

  constructor(data: PageModelData) {
    this.title = data.title;
    this.url = data.url;
    this.buttons = data.buttons;
    this.links = data.links;
    this.inputs = data.inputs;
    this.headings = data.headings;
  }

  getButtonTexts(): string[] {
    return this.buttons
      .map((btn) => btn.text)
      .filter((text) => text.length > 0);
  }

  getLinkUrls(): string[] {
    return this.links
      .map((link) => link.attributes.href || "")
      .filter((url) => url.length > 0);
  }

  getLinkTexts(): string[] {
    return this.links
      .map((link) => link.text)
      .filter((text) => text.length > 0);
  }

  getHeadingTexts(): string[] {
    return this.headings
      .map((heading) => heading.text)
      .filter((text) => text.length > 0);
  }

  getInputPlaceholders(): string[] {
    return this.inputs
      .map((input) => input.attributes.placeholder || "")
      .filter((placeholder) => placeholder.length > 0);
  }

  getButtonByText(text: string): ElementInfo | undefined {
    return this.buttons.find((btn) =>
      btn.text.toLowerCase().includes(text.toLowerCase())
    );
  }

  getLinkByText(text: string): ElementInfo | undefined {
    return this.links.find((link) =>
      link.text.toLowerCase().includes(text.toLowerCase())
    );
  }

  summary(): string {
    return `
Page: ${this.title}
URL: ${this.url}
Buttons: ${this.buttons.length} (${this.getButtonTexts().join(", ")})
Links: ${this.links.length} (${this.getLinkTexts().join(", ")})
Inputs: ${this.inputs.length} (${this.getInputPlaceholders().join(", ")})
Headings: ${this.headings.length} (${this.getHeadingTexts().join(", ")})
    `.trim();
  }

  toJSON(): PageModelData {
    return {
      title: this.title,
      url: this.url,
      buttons: this.buttons,
      links: this.links,
      inputs: this.inputs,
      headings: this.headings,
    };
  }
}
