import { Types } from "mongoose";
import { AIGeneration } from "../../models";
import { getProvider } from "./providers/ProviderFactory";
import { AIResponse } from "./providers/AIProvider";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { buildIntelligentContext } from "./context/conversationContext";
import { isGroqModel, getModelLimits } from "./context/tokenBudget";
import { ApiError } from "../../utils/ApiError";
import { IDocumentChunk } from "./context/documentRetrieval";

export { isGroqModel };

export interface GenerateChatReplyParams {
  chatId: string;
  branchId: string | null;
  userMessage: Message_ForContext;
  model?: string;
  excludeMessageId?: Types.ObjectId | string;
}

type Message_ForContext = {
  content: string;
  imageUrls?: string[];
  attachments?: {
    name?: string;
    url: string;
    mimeType?: string;
    extractedText?: string;
    chunks?: IDocumentChunk[];
    status?: "processed" | "scanned_or_empty" | "error";
    size?: number;
  }[];
};

export async function generateChatReply({
  chatId,
  branchId,
  userMessage,
  model,
  excludeMessageId,
}: GenerateChatReplyParams): Promise<AIResponse> {
  // 1. Build intelligent, model-aware context with document chunk retrieval
  const { messages, limits, estimatedTokens } = await buildIntelligentContext({
    chatId,
    branchId,
    currentUserMessage: userMessage,
    model,
    excludeMessageId,
  });

  const primaryProviderName = isGroqModel(model) ? "groq" : "gemini";
  const primaryModel = model || (primaryProviderName === "groq" ? "openai/gpt-oss-20b" : "gemini-3.6-flash");
  const currentTurnHasImages = Boolean(
    (userMessage.imageUrls && userMessage.imageUrls.length > 0) ||
      userMessage.attachments?.some((a) => a.mimeType?.startsWith("image/"))
  );

  // Never silently discard image attachments when a text-only model is explicitly selected
  if (primaryProviderName === "groq" && currentTurnHasImages) {
    throw ApiError.badRequest(
      "Selected model (GPT OSS 20B) does not support image attachments. Please switch to Gemini 3.6 Flash."
    );
  }

  // Check whether request safe limit is respected
  if (estimatedTokens > limits.safeRequestLimit) {
    logger.warn(
      { estimatedTokens, safeLimit: limits.safeRequestLimit, model: primaryModel },
      "Request size exceeds provider safe ceiling before dispatch"
    );
  }

  const enableFallback = process.env.ENABLE_AI_FALLBACK !== "false";

  // 2. Dispatch to primary provider
  try {
    const provider = getProvider(primaryProviderName);
    const result = await provider.generateResponse(messages, {
      model: primaryModel,
      maxOutputTokens: limits.maxOutputTokens,
    });
    return result;
  } catch (primaryErr: any) {
    logger.warn(
      {
        primaryProvider: primaryProviderName,
        primaryModel,
        status: primaryErr?.statusCode || primaryErr?.status,
        message: primaryErr?.message,
      },
      "Primary AI provider call failed"
    );

    // 3. Fallback Handling — do not fall back on permanent client/auth/payload errors
    const primaryStatus = primaryErr?.statusCode || primaryErr?.status;
    const isPermanentError =
      primaryStatus === 400 ||
      primaryStatus === 401 ||
      primaryStatus === 403 ||
      primaryStatus === 404 ||
      primaryStatus === 413;

    if (isPermanentError) {
      throw primaryErr;
    }

    // Case A: Groq failed -> fallback to Gemini 3.6 Flash (large context & generous limits)
    if (primaryProviderName === "groq" && enableFallback && env.geminiApiKey) {
      logger.info(
        { primaryModel, fallbackTo: "gemini-3.6-flash" },
        "Attempting fallback from Groq to Gemini 3.6 Flash"
      );
      try {
        const fallbackProvider = getProvider("gemini");
        const fallbackResult = await fallbackProvider.generateResponse(messages, {
          model: "gemini-3.6-flash",
          maxOutputTokens: 2048,
        });

        return {
          ...fallbackResult,
          provider: "gemini",
          model: "gemini-3.6-flash",
          fallbackFrom: primaryModel,
          isFallback: true,
        };
      } catch (fallbackErr: any) {
        logger.error(
          { fallbackErr: fallbackErr?.message },
          "Gemini fallback also failed after Groq failure"
        );
      }
    }

    // Case B: Gemini failed -> fallback to Groq (only for text-only turns within Groq limits)
    if (primaryProviderName === "gemini" && enableFallback && env.groqApiKey) {
      if (currentTurnHasImages) {
        logger.warn(
          { primaryModel },
          "Skipping Groq fallback because the current message contains image attachments unsupported by Groq"
        );
        throw primaryErr;
      }

      const groqLimits = getModelLimits("openai/gpt-oss-20b");

      // Verify that context does not exceed Groq's safe budget before attempting fallback
      if (estimatedTokens <= groqLimits.safeRequestLimit) {
        logger.info(
          { primaryModel, fallbackTo: "openai/gpt-oss-20b", estimatedTokens },
          "Attempting fallback from Gemini to Groq (GPT OSS 20B)"
        );
        try {
          const fallbackProvider = getProvider("groq");
          const fallbackResult = await fallbackProvider.generateResponse(messages, {
            model: "openai/gpt-oss-20b",
            maxOutputTokens: groqLimits.maxOutputTokens,
          });

          return {
            ...fallbackResult,
            provider: "groq",
            model: "openai/gpt-oss-20b",
            fallbackFrom: primaryModel,
            isFallback: true,
          };
        } catch (fallbackErr: any) {
          logger.error(
            { fallbackErr: fallbackErr?.message },
            "Groq fallback also failed after Gemini failure"
          );
        }
      } else {
        logger.warn(
          { estimatedTokens, groqLimit: groqLimits.safeRequestLimit },
          "Skipping Groq fallback because context size exceeds Groq token limit"
        );
      }
    }

    // If fallback is disabled or unsuccessful, throw primary error
    throw primaryErr;
  }
}

export async function logGeneration(
  messageId: Types.ObjectId,
  provider: string,
  model: string,
  latencyMs: number,
  status: "success" | "error",
  inputTokens?: number,
  outputTokens?: number,
  fallbackFrom?: string
) {
  await AIGeneration.create({
    messageId,
    provider,
    model,
    latencyMs,
    status,
    inputTokens,
    outputTokens,
    fallbackFrom,
  });
}
