import { Schema, model, Types, Document } from "mongoose";

export interface IContradiction {
  id: string;
  topic: string;
  earlierStatement: string;
  laterStatement: string;
  explanation: string;
}

export interface IWorkspaceAlignment {
  score: number;
  status: "Aligned" | "Partially Aligned" | "Divergent" | "Not Applicable";
  explanation: string;
  ownerGuidelinesFound: boolean;
  missingOwnerRequirements: string[];
  conflictsWithOwnerDirectives: string[];
}

export interface IRepeatedTopic {
  id: string;
  topic: string;
  count: number;
  explanation: string;
}

export interface IUnresolvedItem {
  id: string;
  text: string;
  category: "question" | "decision" | "task" | "requirement";
  status: "open" | "resolved" | "ignored";
  context?: string;
}

export interface IOptimizationSummary {
  goal: string;
  importantContext: string[];
  decisions: string[];
  changedDecisions: string[];
  unresolvedItems: string[];
  importantRequirements: string[];
  optimizedAt?: Date;
}

export interface IConversationHealth extends Document {
  _id: Types.ObjectId;
  chatId: Types.ObjectId;
  branchId: Types.ObjectId | null;
  messageCountAtAnalysis: number;
  metrics: {
    goalClarity: {
      score: number;
      status: "Clear" | "Moderate" | "Unclear" | "Goal Shifted" | "Insufficient data";
      explanation: string;
      goalShiftDetected: boolean;
      currentGoal?: string;
    };
    contextQuality: {
      score: number;
      status: "Robust" | "Sufficient" | "Sparse" | "Insufficient data";
      explanation: string;
    };
    workspaceAlignment?: IWorkspaceAlignment;
    repetitionCount: number;
    conflictCount: number;
    unresolvedCount: number;
  };
  findings: {
    contradictions: IContradiction[];
    repeatedTopics: IRepeatedTopic[];
    unresolvedItems: IUnresolvedItem[];
  };
  optimizationSummary?: IOptimizationSummary | null;
  analyzedAt: Date;
  updatedAt: Date;
}

const conversationHealthSchema = new Schema<IConversationHealth>(
  {
    chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true, index: true },
    branchId: { type: Schema.Types.ObjectId, ref: "Branch", default: null, index: true },
    messageCountAtAnalysis: { type: Number, default: 0 },
    metrics: {
      goalClarity: {
        score: { type: Number, required: true },
        status: { type: String, required: true },
        explanation: { type: String, default: "" },
        goalShiftDetected: { type: Boolean, default: false },
        currentGoal: { type: String, default: "" },
      },
      contextQuality: {
        score: { type: Number, required: true },
        status: { type: String, required: true },
        explanation: { type: String, default: "" },
      },
      workspaceAlignment: {
        score: { type: Number, default: 100 },
        status: { type: String, default: "Not Applicable" },
        explanation: { type: String, default: "" },
        ownerGuidelinesFound: { type: Boolean, default: false },
        missingOwnerRequirements: [{ type: String }],
        conflictsWithOwnerDirectives: [{ type: String }],
      },
      repetitionCount: { type: Number, default: 0 },
      conflictCount: { type: Number, default: 0 },
      unresolvedCount: { type: Number, default: 0 },
    },
    findings: {
      contradictions: [
        {
          id: { type: String, required: true },
          topic: { type: String, required: true },
          earlierStatement: { type: String, required: true },
          laterStatement: { type: String, required: true },
          explanation: { type: String, required: true },
        },
      ],
      repeatedTopics: [
        {
          id: { type: String, required: true },
          topic: { type: String, required: true },
          count: { type: Number, required: true },
          explanation: { type: String, required: true },
        },
      ],
      unresolvedItems: [
        {
          id: { type: String, required: true },
          text: { type: String, required: true },
          category: {
            type: String,
            enum: ["question", "decision", "task", "requirement"],
            default: "task",
          },
          status: {
            type: String,
            enum: ["open", "resolved", "ignored"],
            default: "open",
          },
          context: { type: String, default: "" },
        },
      ],
    },
    optimizationSummary: {
      goal: { type: String, default: "" },
      importantContext: [{ type: String }],
      decisions: [{ type: String }],
      changedDecisions: [{ type: String }],
      unresolvedItems: [{ type: String }],
      importantRequirements: [{ type: String }],
      optimizedAt: { type: Date },
    },
    analyzedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

conversationHealthSchema.index({ chatId: 1, branchId: 1 }, { unique: true });

export const ConversationHealth = model<IConversationHealth>(
  "ConversationHealth",
  conversationHealthSchema
);
