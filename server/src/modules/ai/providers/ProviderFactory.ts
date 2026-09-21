import { AIProvider } from "./AIProvider";
import { GeminiProvider } from "./GeminiProvider";
import { GroqProvider } from "./GroqProvider";

const providers: Record<string, AIProvider> = {
  gemini: new GeminiProvider(),
  groq: new GroqProvider(),
  // grok: new GrokProvider(),          // future
  // openai: new OpenAIProvider(),      // future
};

export function getProvider(name = "gemini"): AIProvider {
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown AI provider: ${name}`);
  }
  return provider;
}
