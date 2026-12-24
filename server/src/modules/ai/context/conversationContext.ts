import { Types } from "mongoose";
import { Branch, Chat, Message, Workspace, WorkspaceContext } from "../../../models";
import { ChatMessage } from "../providers/AIProvider";
import { getModelLimits, estimateTokenCount, estimateMessageTokens, ModelLimitConfig } from "./tokenBudget";
import { retrieveRelevantChunks, DocumentSource, IDocumentChunk } from "./documentRetrieval";

const SYSTEM_INSTRUCTIONS =
  "You are the AI assistant inside Nexus CollabAI, a collaborative chat platform. " +
  "Be concise, accurate, and format code in fenced code blocks.\n\n" +
  "DOCUMENT & FILE UNDERSTANDING GUIDELINES:\n" +
  "When the user attaches documents or files, their relevant contents are provided within <attached_document_context> tags.\n" +
  "1. Read and analyze the retrieved document excerpts thoroughly to fulfill user requests (summarization, analysis, Q&A, code inspection, etc.).\n" +
  "2. Explicitly distinguish between facts directly stated in the uploaded documents and general knowledge.\n" +
  "3. Cite specific document names, sections, pages, or slides when available in the excerpts.\n" +
  "4. If a specific question cannot be answered from the retrieved excerpts, acknowledge that the information is not found in the uploaded file rather than inventing answers.\n" +
  "5. If a document is flagged as scanned or empty (lacking a text layer), inform the user clearly and suggest uploading page screenshots for visual analysis.\n" +
  "6. Maintain context across follow-up questions in the conversation.";

export interface BuildIntelligentContextParams {
  chatId: string;
  branchId: string | null;
  currentUserMessage: {
    content: string;
    imageUrls?: string[];
    attachments?: Array<{
      name?: string;
      url: string;
      mimeType?: string;
      size?: number;
      extractedText?: string;
      chunks?: IDocumentChunk[];
      status?: "processed" | "scanned_or_empty" | "error";
    }>;
  };
  model?: string;
  excludeMessageId?: Types.ObjectId | string;
}

export interface IntelligentContextResult {
  messages: ChatMessage[];
  limits: ModelLimitConfig;
  estimatedTokens: number;
  retrievedChunksCount: number;
}

/**
 * Builds an intelligent, model-aware context that stays within provider token budgets.
 * Employs document chunk retrieval instead of raw text concatenation and maintains branch integrity.
 */
export async function buildIntelligentContext(
  params: BuildIntelligentContextParams
): Promise<IntelligentContextResult> {
  const { chatId, branchId, currentUserMessage, model, excludeMessageId } = params;
  const limits = getModelLimits(model);

  // 1. Build System Prompt with Workspace Context (if collaborative)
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

  const systemTokens = estimateTokenCount(systemPrompt) + 4;

  // 2. Resolve Branch Ancestry Chain (root branch -> target branch)
  const branchChainDocs: any[] = [];
  if (branchId && Types.ObjectId.isValid(branchId)) {
    let current: any = await Branch.findById(branchId).lean();
    while (current) {
      branchChainDocs.unshift(current);
      current = current.parentBranchId
        ? await Branch.findById(current.parentBranchId).lean()
        : null;
    }
  }

  // 3. Query Past Messages Respecting Every Ancestor Fork Cutoff
  const mainFilter: Record<string, unknown> = { chatId, branchId: null };
  if (excludeMessageId) mainFilter._id = { $ne: excludeMessageId };
  if (branchChainDocs.length > 0 && branchChainDocs[0].forkMessageId) {
    const rootForkMsg = await Message.findById(branchChainDocs[0].forkMessageId).lean();
    if (rootForkMsg) mainFilter.createdAt = { $lte: rootForkMsg.createdAt };
  }

  // Fetch the latest 30 eligible main messages (descending) then restore chronological order
  const mainHistory = (
    await Message.find(mainFilter).sort({ createdAt: -1 }).limit(30).lean()
  ).reverse();

  const branchHistory: any[] = [];
  for (let i = 0; i < branchChainDocs.length; i++) {
    const currentB = branchChainDocs[i];
    const nextB = branchChainDocs[i + 1];
    const filter: Record<string, unknown> = {
      chatId,
      branchId: currentB._id,
    };
    if (excludeMessageId) filter._id = { $ne: excludeMessageId };
    if (nextB?.forkMessageId) {
      const nextForkMsg = await Message.findById(nextB.forkMessageId).lean();
      if (nextForkMsg) filter.createdAt = { $lte: nextForkMsg.createdAt };
    }
    const seg = (await Message.find(filter).sort({ createdAt: -1 }).limit(30).lean()).reverse();
    branchHistory.push(...seg);
  }

  // Deduplicate while preserving ancestor-to-descendant chronological order and cap at latest 30
  const seenIds = new Set<string>();
  const combinedHistory: any[] = [];
  for (const m of [...mainHistory, ...branchHistory]) {
    const id = String(m._id);
    if (!seenIds.has(id)) {
      seenIds.add(id);
      combinedHistory.push(m);
    }
  }
  const rawHistory = combinedHistory.slice(-30);

  // 4. Collect Available Documents in the Conversation
  // Scan BOTH recent messages AND eligible earlier document-bearing messages along the
  // exact same branch ancestry/fork cutoffs so documents attached 31+ messages ago remain
  // retrievable without weakening branch isolation or blowing the history turn window.
  const documentMap = new Map<string, DocumentSource>();

  const registerAttachments = (attachments?: any[], overwrite = false) => {
    if (!attachments || attachments.length === 0) return;
    for (const a of attachments) {
      if (a?.extractedText && a?.name && (overwrite || !documentMap.has(a.name))) {
        documentMap.set(a.name, {
          name: a.name,
          mimeType: a.mimeType || "application/octet-stream",
          size: a.size,
          extractedText: a.extractedText,
          chunks: a.chunks,
        });
      }
    }
  };

  // Current message attachments take highest precedence
  registerAttachments(currentUserMessage.attachments, true);

  // Recent history (newest -> oldest so latest version wins on duplicate filenames)
  for (let i = rawHistory.length - 1; i >= 0; i--) {
    registerAttachments(rawHistory[i].attachments, false);
  }

  // Older eligible document-bearing messages beyond the latest-30 window (newest -> oldest)
  const docFilters: Array<Record<string, unknown>> = [
    { ...mainFilter, "attachments.0": { $exists: true } },
  ];
  for (let i = 0; i < branchChainDocs.length; i++) {
    const currentB = branchChainDocs[i];
    const nextB = branchChainDocs[i + 1];
    const bDocFilter: Record<string, unknown> = {
      chatId,
      branchId: currentB._id,
      "attachments.0": { $exists: true },
    };
    if (excludeMessageId) bDocFilter._id = { $ne: excludeMessageId };
    if (nextB?.forkMessageId) {
      const nextForkMsg = await Message.findById(nextB.forkMessageId).lean();
      if (nextForkMsg) bDocFilter.createdAt = { $lte: nextForkMsg.createdAt };
    }
    docFilters.push(bDocFilter);
  }

  const olderDocMsgs = await Message.find({ $or: docFilters })
    .sort({ createdAt: -1 })
    .limit(20)
    .select("attachments")
    .lean();
  for (const m of olderDocMsgs) {
    registerAttachments((m as any).attachments, false);
  }

  // 5. Intelligent Document Retrieval for the Current Query
  let documentContextString = "";
  let retrievedChunksCount = 0;
  let documentTokens = 0;

  if (documentMap.size > 0) {
    const availableDocs = Array.from(documentMap.values());
    const retrieval = retrieveRelevantChunks(
      currentUserMessage.content,
      availableDocs,
      limits.maxDocumentTokens
    );
    documentContextString = retrieval.contextString;
    retrievedChunksCount = retrieval.retrievedChunksCount;
    documentTokens = retrieval.totalTokens;
  }

  // 6. Build the Current User Message Content
  let currentUserContent = currentUserMessage.content;
  if (documentContextString) {
    currentUserContent = `${documentContextString}\n\n${currentUserContent}`;
  }

  const currentMessageTokens = estimateTokenCount(currentUserContent) + 4;

  // 7. Calculate History Token Budget
  // Ensure total tokens stay comfortably within limits.safeRequestLimit
  const reservedMargin = 300;
  const usedTokens = systemTokens + currentMessageTokens + reservedMargin;
  const remainingBudgetForHistory = Math.max(0, limits.safeRequestLimit - usedTokens);
  const actualHistoryBudget = Math.min(limits.maxHistoryTokens, remainingBudgetForHistory);

  // 8. Select and Prune Conversation History (Newest to Oldest)
  const selectedHistoryMessages: ChatMessage[] = [];
  let accumulatedHistoryTokens = 0;
  let olderMessagesCount = 0;

  // Traverse backward from the latest message
  for (let i = rawHistory.length - 1; i >= 0; i--) {
    const m = rawHistory[i];
    if (m.role === "system") continue;

    // Compact attached documents in past history to prevent runaway repetition
    let historyContent = m.content;
    if (m.attachments && m.attachments.length > 0) {
      const docReferences = m.attachments
        .filter((a: any) => !a.mimeType?.startsWith("image/"))
        .map((a: any) => `[File Attachment: ${a.name || "Document"}]`);
      if (docReferences.length > 0) {
        historyContent = `${docReferences.join(" ")}\n${historyContent}`.trim();
      }
    }

    const imageAttachments = m.attachments?.filter((a: any) => a.mimeType?.startsWith("image/"));
    const msgObj: ChatMessage = {
      role: m.role as "user" | "assistant",
      content: historyContent,
      imageUrls: imageAttachments?.map((a: any) => a.url),
      attachments: imageAttachments?.map((a: any) => ({ url: a.url, mimeType: a.mimeType })),
    };

    const msgTokens = estimateMessageTokens(msgObj);

    // Keep at least the immediate preceding message pair for conversational context
    const isImmediateRecent = i >= rawHistory.length - 2;

    if (accumulatedHistoryTokens + msgTokens <= actualHistoryBudget || isImmediateRecent) {
      selectedHistoryMessages.unshift(msgObj);
      accumulatedHistoryTokens += msgTokens;
    } else {
      olderMessagesCount++;
    }
  }

  // If older messages were pruned, include a concise note to guide the assistant
  if (olderMessagesCount > 0) {
    selectedHistoryMessages.unshift({
      role: "system",
      content: `[Note: ${olderMessagesCount} earlier conversation message(s) omitted to optimize token economy]`,
    });
  }

  // 9. Assemble Final Context Messages
  const currentImageAttachments = currentUserMessage.attachments?.filter((a) => a.mimeType?.startsWith("image/"));
  const finalCurrentUserMsg: ChatMessage = {
    role: "user",
    content: currentUserContent,
    imageUrls: currentUserMessage.imageUrls,
    attachments: currentImageAttachments?.map((a) => ({ url: a.url, mimeType: a.mimeType })),
  };

  const finalMessages: ChatMessage[] = [
    { role: "system", content: systemPrompt },
    ...selectedHistoryMessages,
    finalCurrentUserMsg,
  ];

  const totalEstimatedTokens = systemTokens + accumulatedHistoryTokens + currentMessageTokens;

  return {
    messages: finalMessages,
    limits,
    estimatedTokens: totalEstimatedTokens,
    retrievedChunksCount,
  };
}
