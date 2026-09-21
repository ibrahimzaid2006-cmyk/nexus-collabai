import { Types } from "mongoose";
import { AIGeneration, Branch, Message, Chat, Workspace, WorkspaceContext } from "../../models";
import { getProvider } from "./providers/ProviderFactory";
import { ChatMessage } from "./providers/AIProvider";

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
async function buildContext(chatId: string, branchId: string | null): Promise<ChatMessage[]> {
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
  if (branchId) {
    let current = await Branch.findById(branchId);
    while (current) {
      branchChain.unshift(String(current._id));
      current = current.parentBranchId ? await Branch.findById(current.parentBranchId) : null;
    }
  }

  const mainHistory = await Message.find({ chatId, branchId: null })
    .sort({ createdAt: 1 })
    .limit(MAX_HISTORY_MESSAGES)
    .lean();

  const branchHistory = branchId
    ? await Message.find({ chatId, branchId: { $in: branchChain } })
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
    });
  }

  return messages;
}

export interface GenerateChatReplyParams {
  chatId: string;
  branchId: string | null;
  userMessage: Message_ForContext;
  model?: string;
}

type Message_ForContext = { content: string; imageUrls?: string[] };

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

export async function generateChatReply({ chatId, branchId, userMessage, model }: GenerateChatReplyParams) {
  const context = await buildContext(chatId, branchId);
  context.push({ role: "user", content: userMessage.content, imageUrls: userMessage.imageUrls });

  const providerName = isGroqModel(model) ? "groq" : "gemini";
  const provider = getProvider(providerName);
  const result = await provider.generateResponse(context, { model });
  return result;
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
