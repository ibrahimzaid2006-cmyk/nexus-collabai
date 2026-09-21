import { env } from "../../../config/env";
import { ApiError } from "../../../utils/ApiError";
import {
  AIOptions,
  AIProvider,
  AIResponse,
  ChatMessage,
} from "./AIProvider";

const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Maps our internal role names to Gemini's "user" / "model" roles and
 * folds any "system" message into a top-level systemInstruction.
 */
function toGeminiPayload(messages: ChatMessage[]) {
  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content);

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const parts: Record<string, unknown>[] = [
        { text: m.content },
      ];

      for (const url of m.imageUrls ?? []) {
        parts.push({
          file_data: {
            file_uri: url,
          },
        });
      }

      return {
        role: m.role === "assistant" ? "model" : "user",
        parts,
      };
    });

  return {
    contents,
    systemInstruction: systemParts.length
      ? {
          role: "system",
          parts: [
            {
              text: systemParts.join("\n\n"),
            },
          ],
        }
      : undefined,
  };
}

export class GeminiProvider implements AIProvider {
  public readonly name = "gemini";

  async generateResponse(
    messages: ChatMessage[],
    options?: AIOptions
  ): Promise<AIResponse> {
    if (!env.geminiApiKey) {
      throw ApiError.internal(
        "Gemini API key is not configured on the server"
      );
    }

    // Use requested gemini model or fallback to server-configured Gemini model
    const model =
      options?.model && options.model.startsWith("gemini-")
        ? options.model
        : env.geminiModel;

    const url =
      `${GEMINI_API_BASE}/${model}:generateContent?key=${env.geminiApiKey}`;

    const { contents, systemInstruction } =
      toGeminiPayload(messages);

    const started = Date.now();

    let response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents,
        systemInstruction,
        generationConfig: {
          temperature: options?.temperature ?? 0.7,
          maxOutputTokens:
            options?.maxOutputTokens ?? 2048,
        },
      }),
    });

    if (!response.ok && (response.status === 503 || response.status === 429)) {
      // Upstream transient spike — wait 1.2s and retry once
      await new Promise((r) => setTimeout(r, 1200));
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents,
          systemInstruction,
          generationConfig: {
            temperature: options?.temperature ?? 0.7,
            maxOutputTokens:
              options?.maxOutputTokens ?? 2048,
          },
        }),
      });
    }

    const latencyMs = Date.now() - started;

    if (!response.ok) {
      const errBody = await response
        .text()
        .catch(() => "");

      throw new ApiError(
        502,
        "Gemini request failed",
        {
          status: response.status,
          body: errBody,
        }
      );
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: {
          parts?: {
            text?: string;
          }[];
        };
      }[];
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";

    return {
      content: text,
      provider: this.name,
      model,
      inputTokens:
        data.usageMetadata?.promptTokenCount,
      outputTokens:
        data.usageMetadata?.candidatesTokenCount,
      latencyMs,
    };
  }
}