/**
 * Model-Aware Token Budgeting and Estimation
 * Distinguishes context window, max output tokens, and Tokens Per Minute (TPM) limits.
 */

export interface ModelLimitConfig {
  provider: "gemini" | "groq";
  model: string;
  maxContextTokens: number;
  maxOutputTokens: number;
  tpmLimit?: number;
  safeRequestLimit: number;
  maxDocumentTokens: number;
  maxHistoryTokens: number;
}

// Configurable model budgets with environment variable overrides
const GROQ_TPM_LIMIT = process.env.GROQ_TPM_LIMIT ? Number(process.env.GROQ_TPM_LIMIT) : 8000;
const GROQ_SAFE_CEILING = process.env.GROQ_SAFE_REQUEST_LIMIT
  ? Number(process.env.GROQ_SAFE_REQUEST_LIMIT)
  : Math.min(6000, GROQ_TPM_LIMIT - 1500);

export const MODEL_CONFIGS: Record<string, ModelLimitConfig> = {
  "openai/gpt-oss-20b": {
    provider: "groq",
    model: "openai/gpt-oss-20b",
    maxContextTokens: 131072, // Model context window
    maxOutputTokens: 2048,
    tpmLimit: GROQ_TPM_LIMIT, // Account TPM limit (8,000 on on-demand tier)
    safeRequestLimit: GROQ_SAFE_CEILING, // Safe single-request ceiling
    maxDocumentTokens: 2500, // Budget for retrieved document chunks
    maxHistoryTokens: 2000, // Budget for past chat history
  },
  "llama-3.1-8b-instant": {
    provider: "groq",
    model: "llama-3.1-8b-instant",
    maxContextTokens: 131072,
    maxOutputTokens: 2048,
    tpmLimit: GROQ_TPM_LIMIT,
    safeRequestLimit: GROQ_SAFE_CEILING,
    maxDocumentTokens: 2500,
    maxHistoryTokens: 2000,
  },
  "gemini-3.6-flash": {
    provider: "gemini",
    model: "gemini-3.6-flash",
    maxContextTokens: 1048576, // 1M context window
    maxOutputTokens: 4096,
    tpmLimit: 4000000,
    safeRequestLimit: 120000, // Generous single-request ceiling
    maxDocumentTokens: 35000,
    maxHistoryTokens: 25000,
  },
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

export function getModelLimits(model?: string): ModelLimitConfig {
  if (!model) {
    return MODEL_CONFIGS["gemini-3.6-flash"];
  }

  if (MODEL_CONFIGS[model]) {
    return MODEL_CONFIGS[model];
  }

  if (isGroqModel(model)) {
    return {
      provider: "groq",
      model,
      maxContextTokens: 131072,
      maxOutputTokens: 2048,
      tpmLimit: GROQ_TPM_LIMIT,
      safeRequestLimit: GROQ_SAFE_CEILING,
      maxDocumentTokens: 2500,
      maxHistoryTokens: 2000,
    };
  }

  return MODEL_CONFIGS["gemini-3.6-flash"];
}

/**
 * Conservative token count estimation:
 * 1 token ~= 3.5 characters for mixed natural language, formatting, and code.
 * Adds safety padding to avoid inadvertent boundary violations.
 */
export function estimateTokenCount(text?: string | null): number {
  if (!text) return 0;
  return Math.ceil(text.length / 3.5);
}

/**
 * Estimates token consumption for a single chat message, including formatting overhead.
 */
export function estimateMessageTokens(message: {
  role: string;
  content: string;
  imageUrls?: string[];
  attachments?: { url?: string; mimeType?: string; extractedText?: string }[];
}): number {
  let count = estimateTokenCount(message.content) + 4; // 4 tokens per-message role & delimiter overhead
  if (message.imageUrls?.length) {
    count += message.imageUrls.length * 258; // Standard image token footprint
  }
  if (message.attachments) {
    for (const a of message.attachments) {
      if (a.mimeType?.startsWith("image/")) {
        count += 258;
      }
      if (a.extractedText) {
        count += estimateTokenCount(a.extractedText);
      }
    }
  }
  return count;
}
