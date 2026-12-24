import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { ApiError } from "../../../utils/ApiError";
import {
  AIOptions,
  AIProvider,
  AIResponse,
  ChatMessage,
} from "./AIProvider";

const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

const SUPPORTED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

interface CachedImage {
  mime_type: string;
  data: string;
}

const MAX_IMAGE_CACHE_ENTRIES = 100;
const imageCache = new Map<string, CachedImage>();

function cacheImage(url: string, img: CachedImage) {
  if (imageCache.size >= MAX_IMAGE_CACHE_ENTRIES) {
    const firstKey = imageCache.keys().next().value;
    if (firstKey) imageCache.delete(firstKey);
  }
  imageCache.set(url, img);
}

/**
 * Detects image MIME type from binary magic bytes, response header, or URL extension.
 */
function detectMimeType(
  buffer: Buffer,
  headerContentType?: string | null,
  url?: string,
  preferredMime?: string
): string {
  // 1. Preferred MIME if valid
  if (preferredMime && SUPPORTED_IMAGE_MIMES.has(preferredMime.toLowerCase())) {
    return preferredMime.toLowerCase();
  }

  // 2. Binary magic bytes
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 6 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return "image/gif";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    return "image/heic";
  }

  // 3. HTTP Header Content-Type
  if (headerContentType) {
    const cleanHeader = headerContentType.split(";")[0].trim().toLowerCase();
    if (SUPPORTED_IMAGE_MIMES.has(cleanHeader)) {
      return cleanHeader;
    }
  }

  // 4. File extension from URL
  if (url) {
    try {
      const pathname = new URL(url).pathname.toLowerCase();
      if (pathname.endsWith(".png")) return "image/png";
      if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
      if (pathname.endsWith(".webp")) return "image/webp";
      if (pathname.endsWith(".gif")) return "image/gif";
      if (pathname.endsWith(".heic")) return "image/heic";
      if (pathname.endsWith(".heif")) return "image/heif";
    } catch {
      // ignore
    }
  }

  return "image/jpeg";
}

/**
 * Downloads a remote image (e.g. from Cloudinary) and converts it to Gemini inline_data.
 */
async function fetchImageAsInlineData(
  url: string,
  preferredMime?: string
): Promise<CachedImage | null> {
  if (!url || typeof url !== "string") return null;

  const cached = imageCache.get(url);
  if (cached) return cached;

  try {
    if (url.startsWith("data:")) {
      const match = url.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        const mime = match[1].toLowerCase();
        const mime_type = SUPPORTED_IMAGE_MIMES.has(mime) ? mime : "image/jpeg";
        const item = { mime_type, data: match[2] };
        cacheImage(url, item);
        return item;
      }
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000); // 12s timeout
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      logger.warn({ url, status: res.status }, "Failed to fetch image for Gemini inline data");
      return null;
    }

    const contentType = res.headers.get("content-type");
    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0) {
      logger.warn({ url }, "Downloaded image buffer is empty for Gemini inline data");
      return null;
    }

    const mime_type = detectMimeType(buffer, contentType, url, preferredMime);
    const data = buffer.toString("base64");
    const item = { mime_type, data };
    cacheImage(url, item);
    return item;
  } catch (err) {
    logger.warn({ err: (err as Error).message, url }, "Error downloading image for Gemini");
    return null;
  }
}

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

/**
 * Maps our internal role names to Gemini's "user" / "model" roles,
 * downloads image attachments to inline_data, and ensures proper formatting.
 */
async function toGeminiPayload(messages: ChatMessage[]) {
  const systemParts = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .filter((c) => Boolean(c && c.trim()));

  const rawContents: GeminiContent[] = [];

  for (const m of messages) {
    if (m.role === "system") continue;

    const parts: GeminiPart[] = [];
    if (m.content && m.content.trim()) {
      parts.push({ text: m.content });
    }

    // Collect URLs from imageUrls and attachments
    const urls: { url: string; mimeType?: string }[] = [];
    if (m.attachments?.length) {
      for (const att of m.attachments) {
        if (att.url) urls.push({ url: att.url, mimeType: att.mimeType });
      }
    } else if (m.imageUrls?.length) {
      for (const url of m.imageUrls) {
        if (url) urls.push({ url });
      }
    }

    if (urls.length > 0) {
      const inlineItems = await Promise.all(
        urls.map((item) => fetchImageAsInlineData(item.url, item.mimeType))
      );
      for (const inlineItem of inlineItems) {
        if (inlineItem) {
          parts.push({
            inline_data: {
              mime_type: inlineItem.mime_type,
              data: inlineItem.data,
            },
          });
        }
      }
    }

    // Ensure every content has at least one valid part
    if (parts.length === 0) {
      parts.push({ text: m.content || " " });
    }

    const role: "user" | "model" = m.role === "assistant" ? "model" : "user";
    rawContents.push({ role, parts });
  }

  // Ensure Gemini role alternation and that first content is "user"
  const contents: GeminiContent[] = [];
  for (const content of rawContents) {
    if (contents.length === 0) {
      if (content.role !== "user") continue; // Drop leading model messages
      contents.push(content);
    } else {
      const last = contents[contents.length - 1];
      if (last.role === content.role) {
        // Merge parts to maintain strict role alternation
        last.parts.push(...content.parts);
      } else {
        contents.push(content);
      }
    }
  }

  return {
    contents,
    systemInstruction: systemParts.length
      ? {
          role: "system",
          parts: [
            {
              text: systemParts.join("\n\n"),
            },
          ],
        }
      : undefined,
  };
}

export class GeminiProvider implements AIProvider {
  public readonly name = "gemini";

  async generateResponse(
    messages: ChatMessage[],
    options?: AIOptions
  ): Promise<AIResponse> {
    if (!env.geminiApiKey) {
      throw ApiError.internal(
        "Gemini API key is not configured on the server"
      );
    }

    // Use requested gemini model or fallback to server-configured Gemini model
    const model =
      options?.model && options.model.startsWith("gemini-")
        ? options.model
        : env.geminiModel;

    const url =
      `${GEMINI_API_BASE}/${model}:generateContent?key=${env.geminiApiKey}`;

    const { contents, systemInstruction } =
      await toGeminiPayload(messages);

    const timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS) || 30000;
    const started = Date.now();

    const makeRequest = async (payloadContents: GeminiContent[]) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: payloadContents,
            systemInstruction,
            generationConfig: {
              temperature: options?.temperature ?? 0.7,
              maxOutputTokens:
                options?.maxOutputTokens ?? 2048,
            },
          }),
        });
      } catch (fetchErr: any) {
        if (fetchErr?.name === "AbortError") {
          throw new ApiError(504, "Gemini request timed out");
        }
        throw fetchErr;
      } finally {
        clearTimeout(timer);
      }
    };

    let activeContents = contents;
    let response = await makeRequest(activeContents);

    if (!response.ok && (response.status === 503 || response.status === 429)) {
      let shouldRetry = true;
      let delayMs = 1500;
      if (response.status === 429) {
        try {
          const errText = await response.clone().text();
          // Fail fast on daily quota exhaustion instead of sleeping before fallback
          if (/PerDay|GenerateRequestsPerDay/i.test(errText)) {
            shouldRetry = false;
          } else {
            const errData = JSON.parse(errText) as any;
            const retryInfo = errData?.error?.details?.find(
              (d: any) => d?.["@type"]?.includes("RetryInfo")
            );
            if (retryInfo?.retryDelay) {
              const parsedSeconds = parseFloat(retryInfo.retryDelay);
              if (!isNaN(parsedSeconds) && parsedSeconds > 12) {
                shouldRetry = false;
              } else if (!isNaN(parsedSeconds) && parsedSeconds > 0) {
                delayMs = Math.ceil(parsedSeconds * 1000) + 500;
              }
            }
          }
        } catch {
          // fallback to default retry delay
        }
      }
      if (shouldRetry) {
        await new Promise((r) => setTimeout(r, delayMs));
        response = await makeRequest(activeContents);
      }
    }

    // Protection against poisoned conversation history:
    // If Gemini returns 400 (INVALID_ARGUMENT) and there are images in historical turns,
    // retry with historical images stripped so prior image failures do not break subsequent messages.
    if (!response.ok && response.status === 400 && activeContents.length > 1) {
      const hasHistoricalImages = activeContents.slice(0, -1).some((c) =>
        c.parts.some((p) => p.inline_data !== undefined)
      );

      if (hasHistoricalImages) {
        logger.warn(
          { model, status: response.status },
          "Gemini returned 400 with historical images; retrying with historical images stripped"
        );
        activeContents = activeContents.map((c, idx) => {
          if (idx < activeContents.length - 1) {
            const textParts = c.parts.filter((p) => p.text !== undefined);
            return {
              ...c,
              parts: textParts.length > 0 ? textParts : [{ text: " " }],
            };
          }
          return c;
        });
        response = await makeRequest(activeContents);
      }
    }

    const latencyMs = Date.now() - started;

    if (!response.ok) {
      const errBody = await response
        .text()
        .catch(() => "");

      const hasImages = activeContents.some((c) =>
        c.parts.some((p) => p.inline_data !== undefined)
      );
      const totalPartsCount = activeContents.reduce(
        (acc, c) => acc + c.parts.length,
        0
      );

      // Detailed diagnostic logging without exposing sensitive keys or tokens
      logger.error(
        {
          model,
          status: response.status,
          geminiErrorBody: errBody,
          hasImages,
          contentCount: activeContents.length,
          totalPartsCount,
        },
        "Gemini request failed"
      );

      throw new ApiError(
        502,
        "Gemini request failed",
        { status: response.status }
      );
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: {
          parts?: {
            text?: string;
          }[];
        };
        finishReason?: string;
      }[];
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";

    const finishReason = data.candidates?.[0]?.finishReason;
    if (!text.trim()) {
      logger.warn({ model, finishReason }, "Gemini returned an empty response");
      throw new ApiError(502, "Gemini returned an empty response");
    }
    if (finishReason === "MAX_TOKENS") {
      logger.warn(
        { model, outputTokens: data.usageMetadata?.candidatesTokenCount },
        "Gemini response was truncated due to maxOutputTokens limit"
      );
    }

    return {
      content: text,
      provider: this.name,
      model,
      inputTokens:
        data.usageMetadata?.promptTokenCount,
      outputTokens:
        data.usageMetadata?.candidatesTokenCount,
      latencyMs,
      finishReason,
    };
  }
}