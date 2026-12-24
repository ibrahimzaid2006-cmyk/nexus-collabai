import Groq from "groq-sdk";
import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { ApiError } from "../../../utils/ApiError";
import { AIOptions, AIProvider, AIResponse, ChatMessage } from "./AIProvider";
import { withRetry } from "../utils/retry";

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

    const timeoutMs = Number(process.env.GROQ_TIMEOUT_MS) || 30000;
    // Disable SDK built-in retries because withRetry() manages bounded retries
    const groq = new Groq({ apiKey: env.groqApiKey, timeout: timeoutMs, maxRetries: 0 });
    const model = options?.model ?? "openai/gpt-oss-20b";

    const groqMessages = messages.map((m) => ({
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    }));

    const started = Date.now();

    try {
      const completion = await withRetry(
        () =>
          groq.chat.completions.create({
            model,
            messages: groqMessages,
            temperature: options?.temperature ?? 0.7,
            max_tokens: options?.maxOutputTokens ?? 2048,
          }),
        { operationName: `Groq (${model})` }
      );

      const latencyMs = Date.now() - started;
      const choice = completion.choices?.[0];
      const text = choice?.message?.content ?? "";
      const finishReason = choice?.finish_reason || undefined;

      if (!text.trim()) {
        logger.warn({ model, finishReason }, "Groq returned an empty response");
        throw new ApiError(502, "Groq returned an empty response");
      }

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
      if (err instanceof ApiError) throw err;
      const statusCode = err?.status || err?.statusCode || 502;
      logger.error({ model, statusCode, err: err?.message }, "Groq request failed");
      throw new ApiError(
        statusCode === 429 ? 429 : statusCode === 504 ? 504 : 502,
        "Groq request failed",
        { status: statusCode }
      );
    }
  }
}

