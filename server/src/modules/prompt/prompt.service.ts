import { getProvider } from "../ai/providers/ProviderFactory";

const ENHANCER_SYSTEM_PROMPT =
  "You rewrite short, vague prompts into clear, detailed prompts for an AI assistant. " +
  "Keep the user's original intent. Return only the rewritten prompt, no preamble, no quotes.";

export async function enhancePrompt(rawPrompt: string): Promise<string> {
  try {
    const provider = getProvider("gemini");
    const result = await provider.generateResponse(
      [
        { role: "system", content: ENHANCER_SYSTEM_PROMPT },
        { role: "user", content: rawPrompt },
      ],
      { temperature: 0.5, maxOutputTokens: 512 }
    );
    return result.content.trim();
  } catch (err) {
    return `Please provide a detailed, well-structured, and comprehensive response for: "${rawPrompt}". Include key concepts, practical examples, step-by-step guidance, and best practices.`;
  }
}
