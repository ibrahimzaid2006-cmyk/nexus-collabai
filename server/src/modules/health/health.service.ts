import crypto from "crypto";
import { Types } from "mongoose";
import {
  Chat,
  Message,
  Branch,
  ConversationHealth,
  IConversationHealth,
  IContradiction,
  IRepeatedTopic,
  IUnresolvedItem,
  IOptimizationSummary,
  IWorkspaceAlignment,
  Workspace,
  WorkspaceContext,
  User,
} from "../../models";
import { getProvider } from "../ai/providers/ProviderFactory";
import { isGroqModel } from "../ai/ai.service";
import { logger } from "../../config/logger";
import { env } from "../../config/env";
import { ApiError } from "../../utils/ApiError";

/**
 * Robust JSON extraction from LLM response text
 */
function extractJson<T = any>(text: string): T {
  let cleaned = text.trim();
  const codeBlockMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch) {
    cleaned = codeBlockMatch[1].trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      const substring = cleaned.substring(firstBrace, lastBrace + 1);
      return JSON.parse(substring);
    }
    throw new Error(`Failed to parse AI response as JSON: ${text.slice(0, 150)}...`);
  }
}

/**
 * Validates branchId format, existence in chatId, and private branch ownership.
 */
async function resolveAndAuthorizeBranch(
  chatId: string,
  branchId: string | null,
  userId?: string
) {
  if (!branchId) return null;
  if (!Types.ObjectId.isValid(branchId)) {
    throw ApiError.badRequest("Invalid branch ID");
  }
  const branch = await Branch.findOne({ _id: branchId, chatId });
  if (!branch) {
    throw ApiError.notFound("Branch not found in this chat");
  }
  if (userId && branch.visibility === "private" && branch.createdBy.toString() !== userId) {
    throw ApiError.forbidden("This branch is private");
  }
  return branch;
}

/**
 * Builds chronological list of messages up to the current branch fork point
 */
export async function getConversationMessages(chatId: string, branchId: string | null, userId?: string) {
  if (!branchId) {
    return Message.find({ chatId, branchId: null }).sort({ createdAt: 1 });
  }

  const branch = await resolveAndAuthorizeBranch(chatId, branchId, userId);
  if (!branch) {
    return Message.find({ chatId, branchId: null }).sort({ createdAt: 1 });
  }

  const chain: any[] = [];
  let curr: any = branch;
  while (curr) {
    chain.unshift(curr);
    curr = curr.parentBranchId ? await Branch.findById(curr.parentBranchId) : null;
  }

  const rootForkMsg = await Message.findById(chain[0].forkMessageId);
  const ancestorMessages: any[] = [];
  if (rootForkMsg) {
    const mainMsgs = await Message.find({
      chatId,
      branchId: null,
      createdAt: { $lte: rootForkMsg.createdAt },
    }).sort({ createdAt: 1 });
    ancestorMessages.push(...mainMsgs);
  }

  for (let i = 0; i < chain.length - 1; i++) {
    const currentB = chain[i];
    const nextB = chain[i + 1];
    const nextForkMsg = await Message.findById(nextB.forkMessageId);
    const filter: Record<string, unknown> = {
      chatId,
      branchId: currentB._id,
    };
    if (nextForkMsg) {
      filter.createdAt = { $lte: nextForkMsg.createdAt };
    }
    const bMsgs = await Message.find(filter).sort({ createdAt: 1 });
    ancestorMessages.push(...bMsgs);
  }

  const targetBranchMessages = await Message.find({
    chatId,
    branchId: branch._id,
  }).sort({ createdAt: 1 });

  const seenIds = new Set<string>();
  const messages: any[] = [];
  for (const m of [...ancestorMessages, ...targetBranchMessages]) {
    const id = m._id.toString();
    if (!seenIds.has(id)) {
      seenIds.add(id);
      messages.push(m);
    }
  }
  return messages;
}

/**
 * Formats messages into a readable conversation transcript for AI analysis.
 * Caps each message at 1,000 chars and keeps the newest messages within a
 * 16,000-char total budget so 50–100+ message chats remain safe for fallback providers.
 */
function formatTranscript(messages: any[], maxTotalChars = 16000): string {
  const formatted = messages
    .filter((m) => m.content && m.content.trim())
    .map((m, idx) => {
      const role = m.role === "assistant" ? "AI Assistant" : "User";
      const content = m.content.length > 1000 ? `${m.content.slice(0, 1000)}...[truncated]` : m.content;
      return `[Message ${idx + 1} - ${role}]:\n${content}`;
    });

  const selected: string[] = [];
  let total = 0;
  for (let i = formatted.length - 1; i >= 0; i--) {
    const entry = formatted[i];
    if (selected.length > 0 && total + entry.length + 7 > maxTotalChars) break;
    selected.unshift(entry);
    total += entry.length + 7;
  }
  return selected.join("\n\n---\n\n");
}

/**
 * Fetches cached conversation health if available
 */
export async function getConversationHealth(chatId: string, branchId: string | null, userId?: string) {
  if (branchId) {
    await resolveAndAuthorizeBranch(chatId, branchId, userId);
  }
  const branchObjId = branchId ? new Types.ObjectId(branchId) : null;
  return ConversationHealth.findOne({ chatId, branchId: branchObjId });
}

interface RawAnalysisResult {
  currentGoal?: string;
  isGoalClear?: boolean;
  goalShiftDetected?: boolean;
  goalExplanation?: string;
  contextClarity?: "high" | "medium" | "low";
  contextCompleteness?: "high" | "medium" | "low";
  missingContext?: string[];
  contextExplanation?: string;
  workspaceAlignment?: {
    score?: number;
    status?: "Aligned" | "Partially Aligned" | "Divergent" | "Not Applicable";
    explanation?: string;
    missingOwnerRequirements?: string[];
    conflictsWithOwnerDirectives?: string[];
  };
  repeatedTopics?: Array<{
    topic: string;
    count: number;
    explanation: string;
  }>;
  contradictions?: Array<{
    topic: string;
    earlierStatement: string;
    laterStatement: string;
    explanation: string;
  }>;
  unresolvedItems?: Array<{
    text: string;
    category: "question" | "decision" | "task" | "requirement";
    context?: string;
  }>;
}

/**
 * Retrieves workspace context provided by the owner (instructions, knowledgeBase, description)
 */
async function getOwnerContextData(workspaceId: Types.ObjectId | string) {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) return null;

  const ownerUser = await User.findById(workspace.ownerId).select("name email");
  const wsCtx = await WorkspaceContext.findOne({ workspaceId: workspace._id });
  const hasDirectives = Boolean(
    wsCtx?.instructions?.trim() ||
    wsCtx?.knowledgeBase?.trim() ||
    workspace.description?.trim()
  );

  if (!hasDirectives) return null;

  return {
    workspaceName: workspace.name,
    ownerName: ownerUser?.name || "Workspace Owner",
    description: workspace.description?.trim() || "",
    instructions: wsCtx?.instructions?.trim() || "",
    knowledgeBase: wsCtx?.knowledgeBase?.trim() || "",
    isCollaborative: workspace.type === "collaborative",
  };
}

/**
 * Analyzes conversation and computes transparent heuristics
 */
export async function analyzeConversation(
  chatId: string,
  branchId: string | null,
  userId?: string
): Promise<IConversationHealth> {
  const chatDoc = await Chat.findById(chatId);
  if (!chatDoc) {
    throw ApiError.notFound("Chat not found");
  }

  // Retrieve workspace context provided by the owner (if any)
  const ownerContext = await getOwnerContextData(chatDoc.workspaceId);

  const messages = await getConversationMessages(chatId, branchId, userId);
  const branchObjId = branchId ? new Types.ObjectId(branchId) : null;
  const existingHealth = await ConversationHealth.findOne({ chatId, branchId: branchObjId });

  // Map existing unresolved items to preserve user actions (resolved/ignored)
  const existingItemStatuses = new Map<string, "open" | "resolved" | "ignored">();
  if (existingHealth?.findings?.unresolvedItems) {
    for (const item of existingHealth.findings.unresolvedItems) {
      existingItemStatuses.set(item.text.trim().toLowerCase(), item.status);
    }
  }

  // Handle case with too few messages
  if (messages.length < 2) {
    const fallbackHealth = await ConversationHealth.findOneAndUpdate(
      { chatId, branchId: branchObjId },
      {
        messageCountAtAnalysis: messages.length,
        metrics: {
          goalClarity: {
            score: 0,
            status: "Insufficient data",
            explanation: "Start having a conversation to evaluate goal clarity.",
            goalShiftDetected: false,
            currentGoal: messages[0]?.content?.slice(0, 100) || "No goal defined yet.",
          },
          contextQuality: {
            score: 0,
            status: "Insufficient data",
            explanation: "More messages are needed to assess context quality.",
          },
          workspaceAlignment: {
            score: 0,
            status: ownerContext ? "Aligned" : "Not Applicable",
            explanation: ownerContext
              ? `Awaiting chat activity to measure alignment against "${ownerContext.workspaceName}" directives provided by ${ownerContext.ownerName}.`
              : "Individual personal chat: workspace alignment not applicable.",
            ownerGuidelinesFound: Boolean(ownerContext),
            missingOwnerRequirements: [],
            conflictsWithOwnerDirectives: [],
          },
          repetitionCount: 0,
          conflictCount: 0,
          unresolvedCount: 0,
        },
        findings: {
          contradictions: [],
          repeatedTopics: [],
          unresolvedItems: [],
        },
        analyzedAt: new Date(),
      },
      { upsert: true, new: true }
    );
    return fallbackHealth;
  }

  const transcript = formatTranscript(messages);

  const ownerPromptSection = ownerContext
    ? `
=== WORKSPACE OWNER CONTEXT & DIRECTIVES ===
Workspace Name: "${ownerContext.workspaceName}"
Workspace Owner: ${ownerContext.ownerName}
${ownerContext.description ? `Workspace Description: ${ownerContext.description}\n` : ""}
${ownerContext.instructions ? `Owner AI Guidelines & Directives:\n${ownerContext.instructions}\n` : ""}
${ownerContext.knowledgeBase ? `Owner Project Architecture & Requirements Knowledge Base:\n${ownerContext.knowledgeBase}\n` : ""}
=== END OF WORKSPACE CONTEXT ===

CRITICAL EVALUATION DIRECTIVE:
This conversation is an individual member's personal chat session inside this workspace.
You MUST measure and evaluate the member's chat context directly against the workspace context, architecture, goals, and constraints provided by the workspace owner above:
1. Workspace Alignment Score (0-100): How closely do the member's requests and the AI's solutions align with the owner's goals, tech stack, and instructions?
2. Missing Owner Requirements: List any rules, architecture guidelines, or instructions from the owner's context that the member is neglecting or should be adhering to.
3. Conflicts with Owner Directives: Are there any direct contradictions or divergences between what the member is doing and the owner's explicit workspace directives?
`
    : ``;

  const systemPrompt = `You are an expert conversation analyst. Your task is to analyze the provided conversation transcript between a User and an AI Assistant.
${ownerPromptSection}
Identify:
1. Current Goal: Is the user's objective clear? Has the apparent goal changed significantly?
2. Repetition: Did the user and AI repeatedly discuss the same topic?
3. Contradictions: Did the user or AI make conflicting statements or decisions at different points in the conversation? Always describe them neutrally as "Possible contradiction" and supply both the earlier and later statements. Do not declare which one is right.
4. Unresolved Items: Identify any pending questions, unconfirmed decisions, incomplete requirements, or unassigned tasks that appear unresolved.
5. Context Quality: Assess whether the conversation contains enough clear and relevant context to continue the task.
${ownerContext ? "6. Workspace Alignment: Measure the member's conversation against the owner's directives above." : ""}

You must respond ONLY with a valid JSON object matching this exact schema:
{
  "currentGoal": "Short summary of current user objective",
  "isGoalClear": true or false,
  "goalShiftDetected": true or false,
  "goalExplanation": "Concise rationale for goal clarity and whether a shift occurred",
  "contextClarity": "high" | "medium" | "low",
  "contextCompleteness": "high" | "medium" | "low",
  "missingContext": ["Item 1", "Item 2"],
  "contextExplanation": "Concise summary of context quality",
  "workspaceAlignment": {
    "score": 85,
    "status": "Aligned" | "Partially Aligned" | "Divergent" | "Not Applicable",
    "explanation": "Concise evaluation of alignment with owner directives",
    "missingOwnerRequirements": ["List missing requirements if any"],
    "conflictsWithOwnerDirectives": ["List direct conflicts with owner rules if any"]
  },
  "repeatedTopics": [
    {
      "topic": "Name of topic",
      "count": 2,
      "explanation": "Why this is considered repeated"
    }
  ],
  "contradictions": [
    {
      "topic": "Topic of conflict",
      "earlierStatement": "Earlier statement quote or gist",
      "laterStatement": "Later statement quote or gist",
      "explanation": "Neutral description of why these statements may conflict"
    }
  ],
  "unresolvedItems": [
    {
      "text": "Specific question, decision, or task",
      "category": "question" | "decision" | "task" | "requirement",
      "context": "Brief context on where or why it remains open"
    }
  ]
}`;

  const userPrompt = `Here is the conversation transcript (${messages.length} messages):\n\n${transcript}\n\nAnalyze this conversation and return the strict JSON schema.`;

  const providerName = isGroqModel(chatDoc.model) ? "groq" : "gemini";
  let provider = getProvider(providerName);

  let rawAnalysis: RawAnalysisResult;
  try {
    let aiRes;
    try {
      aiRes = await provider.generateResponse(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        { model: chatDoc.model }
      );
    } catch (err: any) {
      logger.warn({ err: err?.message, model: chatDoc.model }, "Primary model call failed, checking fallback options");
      if (providerName === "gemini" && env.groqApiKey) {
        try {
          const groqFallback = getProvider("groq");
          logger.info("Attempting Groq fallback for conversation health analysis");
          aiRes = await groqFallback.generateResponse([
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ]);
        } catch (groqErr: any) {
          logger.warn({ err: groqErr?.message }, "Groq fallback also failed for health analysis");
          throw err;
        }
      } else {
        throw err;
      }
    }
    rawAnalysis = extractJson<RawAnalysisResult>(aiRes.content);
  } catch (err: any) {
    logger.error({ err, chatId }, "Failed to generate conversation health analysis via AI");
    if (err instanceof ApiError) throw err;
    throw ApiError.internal("Failed to analyze conversation health: " + (err.message || "AI error"));
  }

  // --- Grounded Heuristic Calculation (Transparent & Non-Arbitrary) ---

  // 1. Goal Clarity Heuristic
  let goalScore = 100;
  if (!rawAnalysis.isGoalClear) {
    goalScore -= 30; // Deduct if current objective is ambiguous
  }
  if (rawAnalysis.goalShiftDetected) {
    goalScore -= 20; // Deduct for significant goal change
  }
  goalScore = Math.max(20, Math.min(100, goalScore));

  let goalStatus: "Clear" | "Moderate" | "Unclear" | "Goal Shifted" = "Clear";
  if (rawAnalysis.goalShiftDetected && goalScore >= 70) {
    goalStatus = "Goal Shifted";
  } else if (goalScore >= 80) {
    goalStatus = "Clear";
  } else if (goalScore >= 60) {
    goalStatus = "Moderate";
  } else {
    goalStatus = "Unclear";
  }

  // 2. Context Quality Heuristic
  // Clarity: high = 45, medium = 30, low = 15
  // Completeness: high = 45, medium = 30, low = 15
  // Missing context penalty: -10 each (capped at -25)
  const clarityPoints =
    rawAnalysis.contextClarity === "high" ? 45 : rawAnalysis.contextClarity === "medium" ? 30 : 15;
  const completenessPoints =
    rawAnalysis.contextCompleteness === "high" ? 45 : rawAnalysis.contextCompleteness === "medium" ? 30 : 15;
  const missingCount = rawAnalysis.missingContext?.length || 0;
  const penalty = Math.min(25, missingCount * 10);

  let contextScore = Math.max(20, Math.min(100, clarityPoints + completenessPoints - penalty));
  let contextStatus: "Robust" | "Sufficient" | "Sparse" = "Sufficient";
  if (contextScore >= 75) {
    contextStatus = "Robust";
  } else if (contextScore >= 50) {
    contextStatus = "Sufficient";
  } else {
    contextStatus = "Sparse";
  }

  // 3. Contradictions mapping
  const contradictions: IContradiction[] = (rawAnalysis.contradictions || []).map((c, i) => ({
    id: `conflict_${Date.now()}_${i}`,
    topic: c.topic || "General",
    earlierStatement: c.earlierStatement || "",
    laterStatement: c.laterStatement || "",
    explanation: c.explanation || "Possible conflict between statements.",
  }));

  // 4. Repeated Topics mapping
  const repeatedTopics: IRepeatedTopic[] = (rawAnalysis.repeatedTopics || []).map((r, i) => ({
    id: `rep_${Date.now()}_${i}`,
    topic: r.topic || "Topic",
    count: Math.max(2, Number.isFinite(Number(r.count)) ? Math.round(Number(r.count)) : 2),
    explanation: r.explanation || "Topic discussed multiple times.",
  }));

  // 5. Unresolved Items mapping (Preserving prior user actions; skip blank items)
  const validCategories = new Set(["question", "decision", "task", "requirement"]);
  const unresolvedItems: IUnresolvedItem[] = (rawAnalysis.unresolvedItems || [])
    .filter((u) => typeof u?.text === "string" && u.text.trim().length > 0)
    .map((u, i) => {
      const normalizedKey = u.text.trim().toLowerCase();
      const existingStatus = existingItemStatuses.get(normalizedKey) || "open";
      return {
        id: `item_${crypto.randomUUID().slice(0, 8)}_${i}`,
        text: u.text.trim(),
        category: validCategories.has(u.category) ? u.category : "task",
        status: existingStatus,
        context: u.context || "",
      };
    });

  const activeUnresolvedCount = unresolvedItems.filter((item) => item.status === "open").length;

  // 6. Workspace Alignment mapping (Measured against owner directives)
  let workspaceAlignment: IWorkspaceAlignment;
  if (ownerContext) {
    const candidateScore = rawAnalysis.workspaceAlignment?.score;
    const rawScore =
      typeof candidateScore === "number" && Number.isFinite(candidateScore)
        ? Math.round(candidateScore)
        : 85;
    const rawStatus = rawAnalysis.workspaceAlignment?.status;
    const status: "Aligned" | "Partially Aligned" | "Divergent" =
      rawStatus === "Divergent"
        ? "Divergent"
        : rawStatus === "Partially Aligned" || rawScore < 80
        ? "Partially Aligned"
        : "Aligned";

    workspaceAlignment = {
      score: Math.max(0, Math.min(100, rawScore)),
      status,
      explanation:
        rawAnalysis.workspaceAlignment?.explanation ||
        `Evaluated against workspace "${ownerContext.workspaceName}" guidelines provided by ${ownerContext.ownerName}.`,
      ownerGuidelinesFound: true,
      missingOwnerRequirements: rawAnalysis.workspaceAlignment?.missingOwnerRequirements || [],
      conflictsWithOwnerDirectives: rawAnalysis.workspaceAlignment?.conflictsWithOwnerDirectives || [],
    };
  } else {
    workspaceAlignment = {
      score: 100,
      status: "Not Applicable",
      explanation: "Personal individual chat: evaluated independently without workspace owner directives.",
      ownerGuidelinesFound: false,
      missingOwnerRequirements: [],
      conflictsWithOwnerDirectives: [],
    };
  }

  const updatedDoc = await ConversationHealth.findOneAndUpdate(
    { chatId, branchId: branchObjId },
    {
      messageCountAtAnalysis: messages.length,
      metrics: {
        goalClarity: {
          score: goalScore,
          status: goalStatus,
          explanation: rawAnalysis.goalExplanation || "Goal evaluation based on conversation direction.",
          goalShiftDetected: Boolean(rawAnalysis.goalShiftDetected),
          currentGoal: rawAnalysis.currentGoal || "",
        },
        contextQuality: {
          score: contextScore,
          status: contextStatus,
          explanation: rawAnalysis.contextExplanation || "Context evaluation based on clarity and completeness.",
        },
        workspaceAlignment,
        repetitionCount: repeatedTopics.length,
        conflictCount: contradictions.length,
        unresolvedCount: activeUnresolvedCount,
      },
      findings: {
        contradictions,
        repeatedTopics,
        unresolvedItems,
      },
      analyzedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  return updatedDoc;
}

/**
 * Generates structured optimization summary without altering or deleting original messages
 */
export async function optimizeConversation(
  chatId: string,
  branchId: string | null,
  userId?: string
): Promise<IOptimizationSummary> {
  const chatDoc = await Chat.findById(chatId);
  if (!chatDoc) {
    throw ApiError.notFound("Chat not found");
  }

  const ownerContext = await getOwnerContextData(chatDoc.workspaceId);

  const messages = await getConversationMessages(chatId, branchId, userId);
  if (messages.length === 0) {
    throw ApiError.badRequest("Cannot optimize an empty conversation");
  }

  const transcript = formatTranscript(messages);

  const ownerSummaryGuidance = ownerContext
    ? `
=== WORKSPACE OWNER CONTEXT & REQUIREMENTS ===
Workspace: "${ownerContext.workspaceName}"
${ownerContext.instructions ? `Owner Instructions: ${ownerContext.instructions}\n` : ""}
${ownerContext.knowledgeBase ? `Owner Knowledge Base & Technical Requirements: ${ownerContext.knowledgeBase}\n` : ""}
=== END OF WORKSPACE CONTEXT ===

This conversation is an individual member's chat in this workspace. Synthesize the member's progress against the owner's goals and requirements.
`
    : "";

  const systemPrompt = `You are an expert conversation organizer and summarizer.
${ownerSummaryGuidance}
Synthesize the conversation into a clean, actionable, structured summary without losing critical context.
Highlight key decisions, changes in decisions, open questions, and important requirements.

Respond ONLY with a valid JSON object matching this schema:
{
  "goal": "Summary of primary goal/objective",
  "importantContext": [
    "Key context item 1",
    "Key context item 2"
  ],
  "decisions": [
    "Confirmed decision 1",
    "Confirmed decision 2"
  ],
  "changedDecisions": [
    "Earlier decision X was changed to decision Y because of Z"
  ],
  "unresolvedItems": [
    "Open question or task 1",
    "Pending requirement 2"
  ],
  "importantRequirements": [
    "Must-have requirement 1",
    "Constraint 2"
  ]
}`;

  const userPrompt = `Here is the conversation transcript to optimize (${messages.length} messages):\n\n${transcript}\n\nProduce the structured optimization summary.`;

  const providerName = isGroqModel(chatDoc.model) ? "groq" : "gemini";
  let provider = getProvider(providerName);

  try {
    let aiRes;
    try {
      aiRes = await provider.generateResponse(
        [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        { model: chatDoc.model }
      );
    } catch (err: any) {
      logger.warn({ err: err?.message, model: chatDoc.model }, "Primary model call failed, checking fallback options");
      if (providerName === "gemini" && env.groqApiKey) {
        try {
          const groqFallback = getProvider("groq");
          logger.info("Attempting Groq fallback for conversation optimization");
          aiRes = await groqFallback.generateResponse([
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ]);
        } catch (groqErr: any) {
          logger.warn({ err: groqErr?.message }, "Groq fallback also failed for conversation optimization");
          throw err;
        }
      } else {
        throw err;
      }
    }

    const summaryData = extractJson<IOptimizationSummary>(aiRes.content);
    const optimizationSummary: IOptimizationSummary = {
      goal: summaryData.goal || "Conversation Objective",
      importantContext: summaryData.importantContext || [],
      decisions: summaryData.decisions || [],
      changedDecisions: summaryData.changedDecisions || [],
      unresolvedItems: summaryData.unresolvedItems || [],
      importantRequirements: summaryData.importantRequirements || [],
      optimizedAt: new Date(),
    };

    const branchObjId = branchId ? new Types.ObjectId(branchId) : null;
    await ConversationHealth.findOneAndUpdate(
      { chatId, branchId: branchObjId },
      { optimizationSummary },
      { upsert: true }
    );

    return optimizationSummary;
  } catch (err: any) {
    logger.error({ err, chatId }, "Failed to generate conversation optimization summary");
    if (err instanceof ApiError) throw err;
    throw ApiError.internal("Failed to optimize conversation: " + (err.message || "AI error"));
  }
}

/**
 * Updates status of an unresolved item (Resolve / Ignore / Reopen)
 */
export async function updateItemStatus(
  chatId: string,
  branchId: string | null,
  itemId: string,
  action: "resolve" | "ignore" | "open",
  userId?: string
): Promise<IConversationHealth> {
  if (branchId) {
    await resolveAndAuthorizeBranch(chatId, branchId, userId);
  }
  const branchObjId = branchId ? new Types.ObjectId(branchId) : null;
  const healthDoc = await ConversationHealth.findOne({ chatId, branchId: branchObjId });

  if (!healthDoc) {
    throw ApiError.notFound("Conversation health record not found");
  }

  let found = false;
  for (const item of healthDoc.findings.unresolvedItems) {
    if (item.id === itemId) {
      item.status = action === "resolve" ? "resolved" : action === "ignore" ? "ignored" : "open";
      found = true;
      break;
    }
  }

  if (!found) {
    throw ApiError.notFound(`Finding item ${itemId} not found`);
  }

  // Recalculate unresolved count
  healthDoc.metrics.unresolvedCount = healthDoc.findings.unresolvedItems.filter(
    (item) => item.status === "open"
  ).length;

  healthDoc.updatedAt = new Date();
  await healthDoc.save();

  return healthDoc;
}
