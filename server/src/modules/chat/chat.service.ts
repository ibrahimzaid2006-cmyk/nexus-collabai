import { Types } from "mongoose";
import { Chat, Message } from "../../models";
import { generateChatReply, logGeneration } from "../ai/ai.service";
import { logger } from "../../config/logger";

export interface SendMessageParams {
  chatId: string;
  branchId?: string | null;
  senderId: string;
  content: string;
  attachments?: {
    name?: string;
    url: string;
    publicId?: string;
    mimeType: string;
    size: number;
    extractedText?: string;
    status?: "processed" | "scanned_or_empty" | "error";
  }[];
  model?: string;
}

/**
 * Saves the user's message, asks the AI provider for a reply, saves the
 * assistant's message, and logs generation metadata. Used by both the
 * REST message endpoint and the Socket.IO message:send handler so the
 * two paths never drift apart.
 */
export async function sendMessageAndGenerateReply(params: SendMessageParams) {
  const { chatId, branchId = null, senderId, content, attachments = [], model } = params;

  const userMessage = await Message.create({
    chatId,
    branchId,
    senderId,
    role: "user",
    content,
    attachments,
  });

  await Chat.findByIdAndUpdate(chatId, { $set: { updatedAt: new Date() } });

  try {
    const aiResult = await generateChatReply({
      chatId,
      branchId,
      userMessage: {
        content,
        imageUrls: attachments.filter((a) => a.mimeType?.startsWith("image/")).map((a) => a.url),
        attachments: attachments.map((a) => ({
          name: a.name,
          url: a.url,
          mimeType: a.mimeType,
          extractedText: a.extractedText,
          status: a.status,
          size: a.size,
        })),
      },
      model,
      excludeMessageId: userMessage._id,
    });

    const assistantMessage = await Message.create({
      chatId,
      branchId,
      senderId: null,
      role: "assistant",
      content: aiResult.content,
      aiMetadata: {
        provider: aiResult.provider,
        model: aiResult.model,
        tokensUsed: (aiResult.inputTokens ?? 0) + (aiResult.outputTokens ?? 0),
        latency: aiResult.latencyMs,
        fallbackFrom: aiResult.fallbackFrom,
        status: "success",
      },
    });

    await logGeneration(
      assistantMessage._id as Types.ObjectId,
      aiResult.provider,
      aiResult.model,
      aiResult.latencyMs,
      "success",
      aiResult.inputTokens,
      aiResult.outputTokens,
      aiResult.fallbackFrom
    );

    return { userMessage, assistantMessage };
  } catch (err: any) {
    logger.error({ err: err?.message, chatId }, "AI generation failed");

    const attemptedProvider = model && (model.startsWith("openai/") || model.includes("gpt-oss") || model.startsWith("llama") || model.startsWith("groq")) ? "groq" : "gemini";
    const attemptedModel = model || (attemptedProvider === "groq" ? "openai/gpt-oss-20b" : "gemini-3.6-flash");

    let errorContent = "Sorry, I couldn't generate a response right now. Please try again.";
    const errString = String(err?.message || "").toLowerCase();
    if (errString.includes("request too large") || errString.includes("rate_limit_exceeded") || err?.statusCode === 413) {
      errorContent = `The conversation context exceeded the token limit for ${attemptedModel === "openai/gpt-oss-20b" ? "GPT OSS 20B" : attemptedModel}. Please try switching to Gemini 3.6 Flash or starting a new thread.`;
    }

    const assistantMessage = await Message.create({
      chatId,
      branchId,
      senderId: null,
      role: "assistant",
      content: errorContent,
      aiMetadata: {
        provider: attemptedProvider,
        model: attemptedModel,
        tokensUsed: 0,
        latency: 0,
        status: "error",
      },
    });

    await logGeneration(
      assistantMessage._id as Types.ObjectId,
      attemptedProvider,
      attemptedModel,
      0,
      "error"
    );

    return { userMessage, assistantMessage, error: true };
  }
}
