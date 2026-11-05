export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  imageUrls?: string[];
  attachments?: { url: string; mimeType?: string }[];
}

export interface AIOptions {
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AIResponse {
  content: string;
  provider: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  finishReason?: string;
  fallbackFrom?: string;
  isFallback?: boolean;
}

/**
 * Every AI vendor integration implements this single interface. Business
 * logic (chat service, prompt service) only ever talks to AIProvider, so
 * swapping Gemini for Grok/OpenAI later means adding one class, not
 * touching controllers or services.
 */
export interface AIProvider {
  readonly name: string;
  generateResponse(messages: ChatMessage[], options?: AIOptions): Promise<AIResponse>;
}
