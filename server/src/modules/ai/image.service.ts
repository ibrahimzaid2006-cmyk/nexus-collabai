import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { ApiError } from "../../utils/ApiError";

export interface GenerateImageResult {
  imageUrl: string;
  prompt: string;
  provider: "cloudflare" | "pollinations";
}

/**
 * Checks whether a Cloudflare error is eligible for fallback to Pollinations AI.
 * Eligible: timeout, quota exhaustion (429), server errors (5xx), network disconnects,
 * or service unavailability.
 */
export function isEligibleForFallback(error: any): boolean {
  if (!error) return false;

  const status = error.status || error.statusCode;
  const message = String(error.message || "").toLowerCase();
  const name = String(error.name || "");

  // Timeout errors
  if (name === "AbortError" || name === "TimeoutError" || message.includes("timeout") || message.includes("timed out")) {
    return true;
  }

  // Quota / rate limit errors
  if (
    status === 429 ||
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("neuron") ||
    message.includes("capacity") ||
    message.includes("too many requests")
  ) {
    return true;
  }

  // Transient server / gateway errors
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  // Network connection errors
  if (
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("enotfound") ||
    message.includes("fetch failed") ||
    message.includes("network error")
  ) {
    return true;
  }

  // Unconfigured / credentials issue / routing / upstream model lookup failure
  if (
    message.includes("missing cloudflare credentials") ||
    message.includes("object identifier") ||
    message.includes("could not route") ||
    status === 401 ||
    status === 403 ||
    status === 404
  ) {
    return true;
  }

  return false;
}

/**
 * Generates an image using Cloudflare Workers AI FLUX.1-schnell.
 * Endpoint: https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell
 */
export async function generateWithCloudflare(prompt: string): Promise<string> {
  const accountId = env.cloudflare.accountId;
  const apiToken = env.cloudflare.apiToken;
  const model = env.cloudflare.imageModel || "@cf/black-forest-labs/flux-1-schnell";

  if (!accountId || !apiToken) {
    throw new Error("Missing Cloudflare credentials in environment configuration");
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  const controller = new AbortController();
  const timeoutMs = 28000; // 28 second timeout for diffusion inference
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: prompt.trim(),
        steps: 4, // Recommended 4 diffusion steps for FLUX.1-schnell
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const contentType = response.headers.get("content-type") || "";

    if (!response.ok) {
      let errorDetail = `HTTP ${response.status} ${response.statusText}`;
      try {
        const errorJson = (await response.json()) as any;
        if (errorJson.errors && errorJson.errors.length > 0) {
          errorDetail = errorJson.errors.map((e: any) => e.message).join("; ");
        }
      } catch {
        // Non-JSON error body
      }

      const err: any = new Error(`Cloudflare FLUX.1-schnell error: ${errorDetail}`);
      err.status = response.status;
      throw err;
    }

    // Handle binary image response if received
    if (contentType.includes("image/") || contentType.includes("application/octet-stream")) {
      const arrayBuffer = await response.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      const mime = contentType.includes("image/png") ? "image/png" : "image/jpeg";
      return `data:${mime};base64,${base64}`;
    }

    // Standard Cloudflare Workers AI JSON response
    const data = (await response.json()) as any;

    if (data.success === false) {
      const msg = data.errors?.map((e: any) => e.message).join("; ") || "Unknown Cloudflare AI error";
      const err: any = new Error(`Cloudflare AI error: ${msg}`);
      err.status = response.status;
      throw err;
    }

    const base64Image = data.result?.image;
    if (!base64Image || typeof base64Image !== "string") {
      throw new Error("Cloudflare did not return a valid base64 image payload");
    }

    // Format as standard data URI expected by client and Cloudinary uploader
    if (base64Image.startsWith("data:image/")) {
      return base64Image;
    }

    return `data:image/jpeg;base64,${base64Image}`;
  } catch (error: any) {
    clearTimeout(timeoutId);
    throw error;
  }
}

/**
 * Fallback image generation using existing Pollinations AI provider.
 * Verifies service availability via lightweight HEAD request before returning URL.
 */
export async function generateWithPollinations(prompt: string): Promise<string> {
  const cleanPrompt = encodeURIComponent(prompt.trim());
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=768&height=768&nologo=true`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000); // 12 second verification timeout

  try {
    const headRes = await fetch(pollinationsUrl, {
      method: "HEAD",
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!headRes.ok && headRes.status >= 500) {
      const serverErr: any = new Error(`Pollinations AI service error: HTTP ${headRes.status}`);
      serverErr.isUpstream5xx = true;
      throw serverErr;
    }

    return pollinationsUrl;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error?.isUpstream5xx) {
      throw error;
    }
    // If HEAD request timed out or was blocked, but error is not an explicit 5xx, return the constructed URL
    if (error.name === "AbortError" || error.code === "ECONNREFUSED") {
      logger.warn({ err: error.message }, "Pollinations verification probe failed, returning direct URL");
      return pollinationsUrl;
    }
    logger.warn({ err: error.message }, "Pollinations verification error");
    return pollinationsUrl;
  }
}

/**
 * Primary image generation orchestrator:
 * 1. Validates prompt.
 * 2. Attempts Cloudflare Workers AI FLUX.1-schnell (primary).
 * 3. On eligible error (timeout, quota exhaustion, 5xx), falls back to Pollinations AI.
 * 4. If both providers fail, returns descriptive error.
 */
export async function generateImage(prompt: string): Promise<GenerateImageResult> {
  if (!prompt || !prompt.trim()) {
    throw ApiError.badRequest("Image prompt cannot be empty");
  }

  const trimmedPrompt = prompt.trim();
  if (trimmedPrompt.length > 1000) {
    throw ApiError.badRequest("Image prompt cannot exceed 1000 characters");
  }

  // 1. Primary Attempt: Cloudflare FLUX.1-schnell
  try {
    logger.info("Attempting primary image generation via Cloudflare FLUX.1-schnell");
    const imageUrl = await generateWithCloudflare(trimmedPrompt);
    logger.info("Successfully generated image via Cloudflare FLUX.1-schnell");
    return {
      imageUrl,
      prompt: trimmedPrompt,
      provider: "cloudflare",
    };
  } catch (cfError: any) {
    logger.warn(
      {
        message: cfError.message,
        status: cfError.status,
      },
      "Cloudflare FLUX.1-schnell generation failed"
    );

    // 2. Check eligibility for fallback
    if (!isEligibleForFallback(cfError)) {
      // If error is not eligible for fallback (e.g. invalid input format), don't fallback
      throw ApiError.badRequest(cfError.message || "Failed to generate image with Cloudflare");
    }

    // 3. Fallback Attempt: Pollinations AI
    try {
      logger.info("Triggering fallback image generation via Pollinations AI");
      const fallbackUrl = await generateWithPollinations(trimmedPrompt);
      logger.info("Successfully generated fallback image via Pollinations AI");
      return {
        imageUrl: fallbackUrl,
        prompt: trimmedPrompt,
        provider: "pollinations",
      };
    } catch (pollinationsError: any) {
      logger.error(
        {
          cfError: cfError.message,
          pollinationsError: pollinationsError.message,
        },
        "Both image generation providers failed"
      );

      throw ApiError.serviceUnavailable(
        "Both primary (Cloudflare FLUX.1-schnell) and fallback (Pollinations AI) image generation providers failed. Please try again later."
      );
    }
  }
}
