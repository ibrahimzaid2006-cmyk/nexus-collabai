import { Types } from "mongoose";
import { TeamMessage, WorkspaceContext, ITeamMessage } from "../../models";
import { getProvider } from "../ai/providers/ProviderFactory";
import { isGroqModel } from "../ai/ai.service";
import { ChatMessage } from "../ai/providers/AIProvider";
import { formatDocumentForContext } from "../upload/documentExtractor";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { getIO } from "../../sockets";

const TEAM_SYSTEM_INSTRUCTIONS =
  "You are Nexus, an AI teammate inside the Nexus CollabAI workspace team chat. " +
  "You are collaborating directly with team members in this workspace. " +
  "Be concise, helpful, friendly, and collaborative. " +
  "Format code inside fenced markdown code blocks with language specifiers. " +
  "Always address questions directly.\n\n" +
  "DOCUMENT & FILE UNDERSTANDING:\n" +
  "When team members attach documents or code files, their extracted contents are provided within <attached_document> tags.\n" +
  "1. Analyze extracted document data carefully to answer team questions, summarize content, or inspect code.\n" +
  "2. Explicitly distinguish between facts in the uploaded documents and general knowledge.\n" +
  "3. If an answer cannot be determined from the attached document, state that clearly.\n" +
  "4. If a document is flagged as scanned or empty (lacking a text layer), notify the team clearly.";

/**
 * Lists paginated team messages for a workspace in chronological order
 */
export async function listTeamMessages(
  workspaceId: string,
  limit = 40,
  before?: string
) {
  const query: Record<string, unknown> = {
    workspaceId: new Types.ObjectId(workspaceId),
  };

  if (before) {
    const beforeDate = new Date(before);
    if (!isNaN(beforeDate.getTime())) {
      query.createdAt = { $lt: beforeDate };
    }
  }

  // Fetch limit + 1 to detect hasMore
  const rawMessages = await TeamMessage.find(query)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .populate("senderId", "_id name email profileImage");

  const hasMore = rawMessages.length > limit;
  const sliced = hasMore ? rawMessages.slice(0, limit) : rawMessages;

  // Reverse so the client receives chronological order (oldest first)
  const messages = sliced.reverse();

  return {
    messages,
    hasMore,
    oldestTimestamp: messages.length > 0 ? messages[0].createdAt : null,
  };
}

/**
 * Sends a message in workspace team chat and optionally triggers AI reply
 */
export async function sendTeamMessage(params: {
  workspaceId: string;
  senderId: string;
  content: string;
  attachments?: Array<{
    name?: string;
    url: string;
    publicId?: string;
    mimeType: string;
    size: number;
    extractedText?: string;
    status?: "processed" | "scanned_or_empty" | "error";
  }>;
  askAi?: boolean;
}) {
  const { workspaceId, senderId, content, attachments, askAi } = params;

  // 1. Persist the user's message to MongoDB
  const userMsg = await TeamMessage.create({
    workspaceId: new Types.ObjectId(workspaceId),
    senderId: new Types.ObjectId(senderId),
    role: "user",
    content: content.trim(),
    attachments: attachments || [],
    isAiResponse: false,
  });

  // Populate sender data
  await userMsg.populate("senderId", "_id name email profileImage");

  // 2. Broadcast the saved message to the authorized workspace room via Socket.IO
  try {
    const io = getIO();
    io.to(`workspace:${workspaceId}`).emit("team:message:new", { message: userMsg });
  } catch (err) {
    logger.warn({ err }, "Could not broadcast team:message:new via Socket.IO");
  }

  // 3. Check if AI response is requested (either explicit askAi flag or @Nexus mention)
  const mentionsNexus = /(?:^|\s)@Nexus(?:\s|$)/i.test(content);
  const isAiRequested = Boolean(askAi || mentionsNexus);

  if (isAiRequested) {
    // Generate AI response asynchronously so user message is not delayed
    generateTeamAiReply(workspaceId, userMsg.toObject()).catch((err) => {
      logger.error({ err, workspaceId }, "Unhandled error in generateTeamAiReply");
    });
  }

  return {
    userMessage: userMsg,
    aiTriggered: isAiRequested,
  };
}

/**
 * Generates and broadcasts an AI teammate response using workspace context and history
 */
export async function generateTeamAiReply(
  workspaceId: string,
  triggeringMessage: any
) {
  let io: any = null;
  try {
    io = getIO();
    io.to(`workspace:${workspaceId}`).emit("team:ai:start", { workspaceId });
  } catch {
    // Socket not ready, continue
  }

  try {
    // Fetch workspace context (shared instructions & knowledge base)
    const ctx = await WorkspaceContext.findOne({ workspaceId });
    let systemPrompt = TEAM_SYSTEM_INSTRUCTIONS;
    if (ctx?.instructions) {
      systemPrompt += "\n\nWorkspace Instructions:\n" + ctx.instructions;
    }
    if (ctx?.knowledgeBase) {
      systemPrompt += "\n\nWorkspace Knowledge Base:\n" + ctx.knowledgeBase;
    }

    // Fetch recent messages for conversational context (up to 20)
    const recentDocs = await TeamMessage.find({
      workspaceId: new Types.ObjectId(workspaceId),
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate("senderId", "_id name");

    const recentChronological = recentDocs.reverse();

    const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }];

    for (const m of recentChronological) {
      if (m.role === "assistant") {
        messages.push({
          role: "assistant",
          content: m.content,
        });
      } else {
        const senderName = (m.senderId as any)?.name || "Team Member";
        let userContent = `${senderName}: ${m.content}`;
        if (m.attachments && m.attachments.length > 0) {
          const docSnippets = m.attachments
            .filter((a: any) => a.extractedText)
            .map((a: any) => formatDocumentForContext(a.name || "Document", a.mimeType, a.extractedText, a.size));
          if (docSnippets.length > 0) {
            userContent = `${docSnippets.join("\n\n")}\n\n${userContent}`;
          }
        }
        messages.push({
          role: "user",
          content: userContent,
          imageUrls: m.attachments?.filter((a: any) => a.mimeType?.startsWith("image/")).map((a: any) => a.url),
        });
      }
    }

    // Call AI provider with fallback resilience
    const defaultModel = env.geminiModel;
    const providerName = isGroqModel(defaultModel) ? "groq" : "gemini";
    let provider = getProvider(providerName);

    let aiRes: any = null;
    try {
      aiRes = await provider.generateResponse(messages, { model: defaultModel });
    } catch (primaryErr: any) {
      logger.warn(
        { err: primaryErr?.message, model: defaultModel },
        "Primary AI model failed in Team Chat; checking fallback options"
      );

      // If primary provider is Gemini and Groq is configured, attempt Groq fallback
      if (providerName === "gemini" && env.groqApiKey) {
        try {
          const groqFallback = getProvider("groq");
          logger.info("Attempting Groq fallback in Team Chat");
          aiRes = await groqFallback.generateResponse(messages);
        } catch (groqErr: any) {
          logger.warn(
            { err: groqErr?.message },
            "Groq fallback also failed in Team Chat"
          );
          throw primaryErr;
        }
      } else {
        throw primaryErr;
      }
    }

    const aiContent = aiRes?.content?.trim() || "I heard your request, but was unable to formulate a response.";

    // 4. Save AI response to TeamMessage collection
    const aiMessage = await TeamMessage.create({
      workspaceId: new Types.ObjectId(workspaceId),
      senderId: null,
      role: "assistant",
      content: aiContent,
      isAiResponse: true,
      aiMetadata: {
        provider: aiRes?.provider || "ai",
        model: aiRes?.model || defaultModel,
        tokensUsed: aiRes?.outputTokens,
        latency: aiRes?.latencyMs,
      },
    });

    // 5. Broadcast AI response to workspace room
    if (io) {
      io.to(`workspace:${workspaceId}`).emit("team:message:new", { message: aiMessage });
      io.to(`workspace:${workspaceId}`).emit("team:ai:complete", { workspaceId });
    }

    return aiMessage;
  } catch (err: any) {
    logger.error({ err, workspaceId }, "Failed to generate AI team response");
    if (io) {
      const errStr = String(err?.message || "");
      const isOverloaded = errStr.includes("503") || errStr.includes("high demand") || errStr.includes("UNAVAILABLE");
      const userMessage = isOverloaded
        ? "AI model is currently experiencing high demand. Please try again in a moment."
        : "AI assistance temporarily unavailable: " + (err?.message || "Provider error");

      io.to(`workspace:${workspaceId}`).emit("team:ai:error", {
        workspaceId,
        error: userMessage,
      });
      io.to(`workspace:${workspaceId}`).emit("team:ai:complete", { workspaceId });
    }
  }
}

