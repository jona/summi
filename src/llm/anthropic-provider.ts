import Anthropic from "@anthropic-ai/sdk";
import type { LLMProvider } from "../types.js";

export class AnthropicProvider implements LLMProvider {
  readonly name = "anthropic";
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic();
  }

  async analyze(
    content: string,
    prompt: string,
    model: string
  ): Promise<string> {
    const response = await this.client.messages.create({
      model,
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: `${prompt}\n\n---\n\n${content}`,
        },
      ],
    });

    const block = response.content[0];
    if (block.type !== "text") {
      throw new Error("Unexpected response type from Anthropic");
    }
    return block.text;
  }
}
