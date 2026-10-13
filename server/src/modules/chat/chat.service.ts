import { Types } from "mongoose";
import { Chat, Message } from "../../models";
import { generateChatReply, logGeneration } from "../ai/ai.service";
import { logger } from "../../config/logger";

export interface SendMessageParams {
  chatId: string;
  branchId?: string | null;
  senderId: string;
  content: string;
  attachments?: { url: string; publicId: string; mimeType: string; size: number }[];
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
        imageUrls: attachments.map((a) => a.url),
        attachments: attachments.map((a) => ({ url: a.url, mimeType: a.mimeType })),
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
      },
    });

    await logGeneration(
      assistantMessage._id as Types.ObjectId,
      aiResult.provider,
      aiResult.model,
      aiResult.latencyMs,
      "success",
      aiResult.inputTokens,
      aiResult.outputTokens
    );

    return { userMessage, assistantMessage };
  } catch (err) {
    logger.error({ err, chatId }, "AI generation failed");
    const assistantMessage = await Message.create({
      chatId,
      branchId,
      senderId: null,
      role: "assistant",
      content: "Sorry, I couldn't generate a response right now. Please try again.",
    });
    return { userMessage, assistantMessage, error: true };
  }
}
