import OpenAI from "openai";
import type { LLMProvider } from "../types.js";

export class OpenAIProvider implements LLMProvider {
  readonly name = "openai";
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI();
  }

  async analyze(
    content: string,
    prompt: string,
    model: string
  ): Promise<string> {
    const response = await this.client.chat.completions.create({
      model,
      messages: [
        {
          role: "user",
          content: `${prompt}\n\n---\n\n${content}`,
        },
      ],
    });

    const choice = response.choices[0];
    if (!choice?.message?.content) {
      throw new Error("Empty response from OpenAI");
    }
    return choice.message.content;
  }
}
