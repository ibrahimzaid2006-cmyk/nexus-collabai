export interface UserPreferences {
  theme: "dark" | "light" | "system";
  notifications: { email: boolean; inApp: boolean };
  language: string;
  defaultModel: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  bio?: string;
  preferences?: UserPreferences;
}

export type WorkspaceType = "personal" | "collaborative";
export type WorkspaceRole = "owner" | "admin" | "member";

export interface Workspace {
  _id: string;
  name: string;
  ownerId: string;
  type: WorkspaceType;
  description?: string;
  myRole?: WorkspaceRole;
  memberCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  _id: string;
  workspaceId: string;
  userId: User | { _id: string; name: string; email: string; profileImage?: string; isDeactivated?: boolean } | string | null;
  role: WorkspaceRole;
  joinedAt: string;
  isOrphaned?: boolean;
}

export interface Chat {
  _id: string;
  workspaceId: string;
  createdBy: string;
  title: string;
  model: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MessageRole = "user" | "assistant" | "system";

export interface MessageAttachment {
  name?: string;
  url: string;
  publicId?: string;
  mimeType: string;
  size: number;
  extractedText?: string;
  status?: "processed" | "scanned_or_empty" | "error";
}

export interface AIMetadata {
  provider?: string;
  model?: string;
  tokensUsed?: number;
  latency?: number;
  fallbackFrom?: string;
  status?: string;
}

export interface Message {
  _id: string;
  chatId: string;
  branchId: string | null;
  senderId: string | null;
  role: MessageRole;
  content: string;
  attachments: MessageAttachment[];
  aiMetadata?: AIMetadata;
  createdAt: string;
}

export type BranchVisibility = "private" | "shared";

export interface Branch {
  _id: string;
  chatId: string;
  parentBranchId: string | null;
  forkMessageId: string;
  createdBy: string;
  name: string;
  description?: string;
  visibility: BranchVisibility;
  createdAt: string;
}

export interface BranchNode {
  branch: Branch;
  children: BranchNode[];
}

export interface Invitation {
  _id?: string;
  id?: string;
  workspaceId?: string | { _id: string; name: string; type: WorkspaceType };
  workspace?: { id: string; name: string; type: WorkspaceType; description?: string };
  invitedBy?: string | { _id: string; name: string; email: string };
  email: string;
  role: WorkspaceRole;
  status?: "pending" | "accepted" | "revoked";
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt?: string;
  type?: "email" | "link";
  maxUses?: number;
  usedCount?: number;
  isMember?: boolean;
  isIntendedRecipient?: boolean;
  wasRemoved?: boolean;
  currentUserEmail?: string;
}

export interface SharedFile {
  _id?: string;
  url: string;
  publicId: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface WorkspaceContext {
  _id: string;
  workspaceId: string;
  instructions: string;
  knowledgeBase: string;
  sharedFiles: SharedFile[];
  updatedAt: string;
}

export interface ContradictionFinding {
  id: string;
  topic: string;
  earlierStatement: string;
  laterStatement: string;
  explanation: string;
}

export interface RepeatedTopicFinding {
  id: string;
  topic: string;
  count: number;
  explanation: string;
}

export interface UnresolvedItemFinding {
  id: string;
  text: string;
  category: "question" | "decision" | "task" | "requirement";
  status: "open" | "resolved" | "ignored";
  context?: string;
}

export interface OptimizationSummary {
  goal: string;
  importantContext: string[];
  decisions: string[];
  changedDecisions: string[];
  unresolvedItems: string[];
  importantRequirements: string[];
  optimizedAt?: string;
}

export interface WorkspaceAlignmentFinding {
  score: number;
  status: "Aligned" | "Partially Aligned" | "Divergent" | "Not Applicable";
  explanation: string;
  ownerGuidelinesFound: boolean;
  missingOwnerRequirements: string[];
  conflictsWithOwnerDirectives: string[];
}

export interface HealthMetrics {
  goalClarity: {
    score: number;
    status: string;
    explanation: string;
    goalShiftDetected: boolean;
    currentGoal?: string;
  };
  contextQuality: {
    score: number;
    status: string;
    explanation: string;
  };
  workspaceAlignment?: WorkspaceAlignmentFinding;
  repetitionCount: number;
  conflictCount: number;
  unresolvedCount: number;
}

export interface ConversationHealth {
  _id: string;
  chatId: string;
  branchId: string | null;
  messageCountAtAnalysis: number;
  metrics: HealthMetrics;
  findings: {
    contradictions: ContradictionFinding[];
    repeatedTopics: RepeatedTopicFinding[];
    unresolvedItems: UnresolvedItemFinding[];
  };
  optimizationSummary?: OptimizationSummary | null;
  analyzedAt: string;
  updatedAt: string;
}

export interface TeamMessageSender {
  _id: string;
  name: string;
  email?: string;
  profileImage?: string;
}

export interface TeamMessage {
  _id: string;
  workspaceId: string;
  senderId: TeamMessageSender | string | null;
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: MessageAttachment[];
  isAiResponse?: boolean;
  aiMetadata?: AIMetadata;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedImage {
  _id: string;
  userId: string;
  workspaceId?: string | null;
  title: string;
  prompt: string;
  url: string;
  publicId?: string | null;
  format: string;
  dimensions?: {
    width: number;
    height: number;
  };
  size: number;
  source: "generator" | "chat" | "upload";
  createdAt: string;
  updatedAt: string;
}


