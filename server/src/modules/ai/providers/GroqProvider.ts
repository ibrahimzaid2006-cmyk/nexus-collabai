import Groq from "groq-sdk";
import { env } from "../../../config/env";
import { ApiError } from "../../../utils/ApiError";
import { AIOptions, AIProvider, AIResponse, ChatMessage } from "./AIProvider";

export class GroqProvider implements AIProvider {
  public readonly name = "groq";

  async generateResponse(
    messages: ChatMessage[],
    options?: AIOptions
  ): Promise<AIResponse> {
    if (!env.groqApiKey) {
      throw ApiError.internal(
        "GROQ_API_KEY is not configured on the server"
      );
    }

    const groq = new Groq({ apiKey: env.groqApiKey });
    const model = options?.model ?? "openai/gpt-oss-20b";

    const groqMessages = messages.map((m) => ({
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    }));

    const started = Date.now();

    try {
      const completion = await groq.chat.completions.create({
        model,
        messages: groqMessages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxOutputTokens ?? 2048,
      });

      const latencyMs = Date.now() - started;
      const choice = completion.choices?.[0];
      const text = choice?.message?.content ?? "";
      const finishReason = choice?.finish_reason || undefined;

      return {
        content: text,
        provider: this.name,
        model,
        inputTokens: completion.usage?.prompt_tokens,
        outputTokens: completion.usage?.completion_tokens,
        latencyMs,
        finishReason,
      };
    } catch (err: any) {
      throw new ApiError(502, `Groq request failed: ${err?.message || "Unknown error"}`);
    }
  }
}

