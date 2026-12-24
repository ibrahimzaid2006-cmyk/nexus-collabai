import { getProvider } from "../ai/providers/ProviderFactory";
import { isGroqModel } from "../ai/context/tokenBudget";
import { logger } from "../../config/logger";
import { ApiError } from "../../utils/ApiError";
import { env } from "../../config/env";

const ENHANCER_SYSTEM_PROMPT =
  "You are an expert prompt engineer. Your task is to rewrite and enhance the user's prompt into a clear, detailed, well-structured, and highly effective prompt for an advanced AI assistant.\n\n" +
  "Guidelines:\n" +
  "1. Preserve the user's core intent, key constraints, domain, questions, and specific requirements completely.\n" +
  "2. Improve clarity, depth, context, and structural organization.\n" +
  "3. If the original prompt includes bullet points, steps, specifications, or code, retain and expand on them thoughtfully.\n" +
  "4. Never truncate or leave sentences or thoughts unfinished. Ensure the prompt has a complete, natural ending.\n" +
  "5. Return ONLY the final refined prompt text directly. Do not include any introductory remarks, preamble (e.g. 'Here is the refined prompt:'), meta-commentary, or wrapping quotation marks.";

const MAX_OUTPUT_TOKENS = 3072;
const MAX_CONTINUATION_ATTEMPTS = 2;

export interface EnhancePromptOptions {
  model?: string;
  provider?: string;
}

/**
 * Helper to smoothly stitch continuation text to previous accumulated text
 * without duplicate phrases or sentences.
 */
function mergeContinuation(prevText: string, nextText: string): string {
  const cleanPrev = prevText.trimEnd();
  const cleanNext = nextText.trimStart();

  if (!cleanPrev) return cleanNext;
  if (!cleanNext) return cleanPrev;

  // Check for duplicate sentence overlap at boundary
  const prevLines = cleanPrev.split("\n");
  const lastLine = prevLines[prevLines.length - 1].trim();

  if (lastLine.length > 20 && cleanNext.startsWith(lastLine)) {
    return cleanPrev + cleanNext.slice(lastLine.length);
  }

  // Check word overlap at the boundary
  const prevWords = cleanPrev.split(/\s+/);
  const tailSlice = prevWords.slice(-5).join(" ");
  if (tailSlice.length > 15 && cleanNext.startsWith(tailSlice)) {
    return cleanPrev + cleanNext.slice(tailSlice.length);
  }

  // If prev ends with a letter/digit and next starts with a letter/digit, add space
  const endsWithChar = /[a-zA-Z0-9]$/.test(cleanPrev);
  const startsWithChar = /^[a-zA-Z0-9]/.test(cleanNext);

  if (endsWithChar && startsWithChar) {
    return `${cleanPrev} ${cleanNext}`;
  }

  return `${cleanPrev}\n${cleanNext}`;
}

/**
 * Cleans surrounding markdown code blocks or quotes if the model wrapped the response
 */
function cleanModelOutput(text: string): string {
  let cleaned = text.trim();

  // Strip wrapping markdown code fence if present
  if (cleaned.startsWith("```") && cleaned.endsWith("```")) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, "").replace(/\n?```$/, "").trim();
  }

  // Strip wrapping double quotes if model enclosed whole response
  if (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length > 2) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
}

export async function enhancePrompt(
  rawPrompt: string,
  options?: EnhancePromptOptions
): Promise<string> {
  const trimmedInput = rawPrompt.trim();
  if (!trimmedInput) {
    throw ApiError.badRequest("Prompt cannot be empty");
  }

  const requestedProviderName =
    options?.provider ||
    (options?.model && options.model.includes("gpt-oss") ? "groq" : "gemini");

  // Determine provider candidates with automatic fallback
  const providerCandidates = [requestedProviderName];
  if (requestedProviderName === "gemini" && env.groqApiKey) {
    providerCandidates.push("groq");
  } else if (requestedProviderName === "groq" && env.geminiApiKey) {
    providerCandidates.push("gemini");
  }

  let lastError: any = null;

  for (const providerName of providerCandidates) {
    try {
      const provider = getProvider(providerName);
      // Pass only a model identifier compatible with the active candidate provider
      const model =
        providerName === "groq"
          ? isGroqModel(options?.model)
            ? options?.model
            : "openai/gpt-oss-20b"
          : options?.model?.startsWith("gemini-")
            ? options.model
            : undefined;
      const maxOutputTokens = providerName === "groq" ? Math.min(MAX_OUTPUT_TOKENS, 2048) : MAX_OUTPUT_TOKENS;

      let accumulatedContent = "";
      let attempts = 0;
      let isTruncated = true;

      while (isTruncated && attempts <= MAX_CONTINUATION_ATTEMPTS) {
        attempts++;

        const messages =
          attempts === 1
            ? [
                { role: "system" as const, content: ENHANCER_SYSTEM_PROMPT },
                { role: "user" as const, content: trimmedInput },
              ]
            : [
                { role: "system" as const, content: ENHANCER_SYSTEM_PROMPT },
                { role: "user" as const, content: trimmedInput },
                { role: "assistant" as const, content: accumulatedContent },
                {
                  role: "user" as const,
                  content:
                    "Please continue the refined prompt directly from where you left off. Do not repeat previous text. Complete the rest of the prompt thoroughly.",
                },
              ];

        const response = await provider.generateResponse(messages, {
          model,
          temperature: 0.6,
          maxOutputTokens,
        });

        const newChunk = response.content?.trim();
        if (!newChunk) break;

        accumulatedContent =
          attempts === 1
            ? newChunk
            : mergeContinuation(accumulatedContent, newChunk);

        // Check if provider reported truncation
        const finishReason = response.finishReason?.toUpperCase();
        const reportedTruncation =
          finishReason === "MAX_TOKENS" || finishReason === "LENGTH";

        // Heuristic check: does it end abruptly on an uncompleted sentence or conjunction?
        const endsAbruptly = /(?:and|or|but|with|the|in|at|to|for|such as|-)$/i.test(
          accumulatedContent.trim()
        );

        if (
          reportedTruncation ||
          (endsAbruptly && attempts <= MAX_CONTINUATION_ATTEMPTS)
        ) {
          logger.warn(
            {
              provider: providerName,
              attempts,
              finishReason,
              reportedTruncation,
              endsAbruptly,
            },
            "Prompt refinement was truncated; requesting controlled continuation"
          );
          isTruncated = true;
        } else {
          isTruncated = false;
        }
      }

      const finalPrompt = cleanModelOutput(accumulatedContent);
      if (finalPrompt.length > 0) {
        return finalPrompt;
      }
    } catch (err: any) {
      lastError = err;
      const status = err?.statusCode || err?.status;
      if (status === 400 || status === 401 || status === 403 || status === 404 || status === 413) {
        throw err;
      }
      logger.warn(
        { provider: providerName, err: err?.message },
        "Prompt enhancer attempt failed with provider, attempting fallback if available"
      );
    }
  }

  // If all providers failed, throw a clean ApiError so original prompt is preserved
  logger.error({ err: lastError?.message }, "All AI providers failed to enhance prompt");
  throw new ApiError(
    502,
    lastError?.message ||
      "Failed to refine prompt with AI provider. Your original prompt was preserved."
  );
}
