import { Types } from "mongoose";
import { AIGeneration, Branch, Message, Chat, Workspace, WorkspaceContext } from "../../models";
import { getProvider } from "./providers/ProviderFactory";
import { ChatMessage } from "./providers/AIProvider";
import { env } from "../../config/env";
import { logger } from "../../config/logger";

const SYSTEM_INSTRUCTIONS =
  "You are the AI assistant inside Nexus CollabAI, a collaborative chat platform. " +
  "Be concise, accurate, and format code in fenced code blocks.";

const MAX_HISTORY_MESSAGES = 30;

/**
 * Builds the conversation context sent to the AI provider:
 * system instructions + branch ancestry (if any) + recent history +
 * the current message. This intentionally caps history length instead
 * of sending the whole chat, per the README's context-builder guidance.
 */
async function buildContext(
  chatId: string,
  branchId: string | null,
  excludeMessageId?: Types.ObjectId | string
): Promise<ChatMessage[]> {
  const chatDoc = await Chat.findById(chatId);
  let systemPrompt = SYSTEM_INSTRUCTIONS;

  if (chatDoc) {
    const workspace = await Workspace.findById(chatDoc.workspaceId);
    if (workspace?.type === "collaborative") {
      const ctx = await WorkspaceContext.findOne({ workspaceId: chatDoc.workspaceId });
      if (ctx?.instructions) {
        systemPrompt += "\n\nWorkspace Instructions: " + ctx.instructions;
      }
      if (ctx?.knowledgeBase) {
        systemPrompt += "\n\nWorkspace Knowledge Base:\n" + ctx.knowledgeBase;
      }
    }
  }

  const messages: ChatMessage[] = [{ role: "system", content: systemPrompt }];

  // Walk the branch chain (if we're inside one) so the branch inherits
  // everything up to its fork point, without duplicating the main chat.
  const branchChain: string[] = [];
  let rootForkMessageId: any = null;
  if (branchId) {
    let current = await Branch.findById(branchId);
    while (current) {
      branchChain.unshift(String(current._id));
      if (!current.parentBranchId) {
        rootForkMessageId = current.forkMessageId;
      }
      current = current.parentBranchId ? await Branch.findById(current.parentBranchId) : null;
    }
  }

  const mainFilter: Record<string, unknown> = { chatId, branchId: null };
  if (excludeMessageId) {
    mainFilter._id = { $ne: excludeMessageId };
  }
  if (rootForkMessageId) {
    const rootForkMsg = await Message.findById(rootForkMessageId);
    if (rootForkMsg) {
      mainFilter.createdAt = { $lte: rootForkMsg.createdAt };
    }
  }
  const mainHistory = await Message.find(mainFilter)
    .sort({ createdAt: 1 })
    .limit(MAX_HISTORY_MESSAGES)
    .lean();

  const branchFilter: Record<string, unknown> = { chatId, branchId: { $in: branchChain } };
  if (excludeMessageId) {
    branchFilter._id = { $ne: excludeMessageId };
  }
  const branchHistory = branchId
    ? await Message.find(branchFilter)
        .sort({ createdAt: 1 })
        .limit(MAX_HISTORY_MESSAGES)
        .lean()
    : [];

  for (const m of [...mainHistory, ...branchHistory]) {
    if (m.role === "system") continue;
    messages.push({
      role: m.role,
      content: m.content,
      imageUrls: m.attachments?.map((a) => a.url),
      attachments: m.attachments?.map((a) => ({ url: a.url, mimeType: a.mimeType })),
    });
  }

  return messages;
}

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
  attachments?: { url: string; mimeType?: string }[];
};

export function isGroqModel(model?: string): boolean {
  if (!model) return false;
  const m = model.toLowerCase();
  return (
    m === "openai/gpt-oss-20b" ||
    m === "llama-3.1-8b-instant" ||
    m.startsWith("openai/") ||
    m.includes("gpt-oss") ||
    m.startsWith("llama") ||
    m.startsWith("groq")
  );
}

export async function generateChatReply({
  chatId,
  branchId,
  userMessage,
  model,
  excludeMessageId,
}: GenerateChatReplyParams) {
  const context = await buildContext(chatId, branchId, excludeMessageId);
  context.push({
    role: "user",
    content: userMessage.content,
    imageUrls: userMessage.imageUrls,
    attachments: userMessage.attachments,
  });

  const providerName = isGroqModel(model) ? "groq" : "gemini";
  try {
    const provider = getProvider(providerName);
    const result = await provider.generateResponse(context, { model });
    return result;
  } catch (primaryErr: any) {
    if (providerName === "gemini" && env.groqApiKey) {
      logger.warn({ primaryErr: primaryErr?.message }, "Gemini generation failed; falling back to Groq Llama 3.3");
      try {
        const fallbackProvider = getProvider("groq");
        const fallbackResult = await fallbackProvider.generateResponse(context, { model: "openai/gpt-oss-20b" });
        return fallbackResult;
      } catch (fallbackErr: any) {
        logger.error({ fallbackErr: fallbackErr?.message }, "Groq fallback also failed");
      }
    }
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
  outputTokens?: number
) {
  await AIGeneration.create({ messageId, provider, model, latencyMs, status, inputTokens, outputTokens });
}
