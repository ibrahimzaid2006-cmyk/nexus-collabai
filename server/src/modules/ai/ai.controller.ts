import { Request, Response } from "express";
import { z } from "zod";
import vm from "vm";
import { exec } from "child_process";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { assertChatAccess } from "../../middleware/workspaceAccess";
import { generateChatReply, isGroqModel } from "./ai.service";
import { getProvider } from "./providers/ProviderFactory";
import { ChatMessage } from "./providers/AIProvider";
import { env } from "../../config/env";

export const aiChatSchema = z.object({
  body: z.object({
    chatId: z.string().min(1),
    branchId: z.string().nullable().optional(),
    content: z.string().min(1).max(8000),
    imageUrls: z.array(z.string().url()).optional(),
  }),
});

export const guestChatSchema = z.object({
  body: z.object({
    message: z.string().min(1).max(8000),
    history: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string(),
        })
      )
      .optional(),
  }),
});

export const generateImageSchema = z.object({
  body: z.object({
    prompt: z.string().min(1).max(1000),
  }),
});

export const webSearchSchema = z.object({
  body: z.object({
    query: z.string().min(1).max(500),
  }),
});

export const runCodeSchema = z.object({
  body: z.object({
    language: z.enum(["javascript", "typescript", "python"]),
    code: z.string().min(1).max(10000),
  }),
});

/** Low-level endpoint that just asks the provider for a reply without
 * persisting anything — used for previews/testing. The main send-message
 * flow goes through POST /api/chats/:chatId/messages, which also saves
 * both sides of the exchange. */
export const aiChatHandler = asyncHandler(async (req: Request, res: Response) => {
  const { chatId, branchId, content, imageUrls, model } = req.body as {
    chatId: string;
    branchId?: string | null;
    content: string;
    imageUrls?: string[];
    model?: string;
  };
  await assertChatAccess(chatId, req.userId as string);

  const result = await generateChatReply({
    chatId,
    branchId: branchId ?? null,
    userMessage: { content, imageUrls },
    model,
  });
  res.json({ result });
});

/** Guest chat handler: allows unauthenticated visitors to try Nexus CollabAI */
export const guestChatHandler = asyncHandler(async (req: Request, res: Response) => {
  const { message, history = [], model } = req.body as {
    message: string;
    history?: { role: "user" | "assistant"; content: string }[];
    model?: string;
  };

  const context: ChatMessage[] = [
    {
      role: "system",
      content:
        "You are Nexus CollabAI, an intelligent AI assistant in an outer-space themed platform. " +
        "You are chatting with a guest user. Be helpful, concise, friendly, and format code in fenced code blocks.",
    },
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: message },
  ];

  const providerName = isGroqModel(model) ? "groq" : "gemini";
  const provider = getProvider(providerName);
  const result = await provider.generateResponse(context, { model });
  res.json({ reply: result.content, model: result.model, latencyMs: result.latencyMs });
});

/** Image generation handler */
export const generateImageHandler = asyncHandler(async (req: Request, res: Response) => {
  const { prompt } = req.body as { prompt: string };
  let imageUrl = "";

  if (env.geminiApiKey) {
    try {
      const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${env.geminiApiKey}`;
      const response = await fetch(imagenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: "1:1" },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        const b64 = data.predictions?.[0]?.bytesBase64Encoded;
        if (b64) {
          imageUrl = `data:image/jpeg;base64,${b64}`;
        }
      }
    } catch {
      // Fall through to fallback
    }
  }

  // Fallback to high-quality image generation service
  if (!imageUrl) {
    imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true`;
  }

  res.json({ imageUrl, prompt });
});

/** Web search handler */
export const webSearchHandler = asyncHandler(async (req: Request, res: Response) => {
  const { query } = req.body as { query: string };

  if (!env.geminiApiKey) {
    throw ApiError.internal("Gemini API key is not configured on the server");
  }

  const model = env.geminiModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.geminiApiKey}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `Search the web and provide a clear, factual, up-to-date answer for: ${query}` }],
          },
        ],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as any;
      const text =
        data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
      if (text) {
        res.json({ result: text, query });
        return;
      }
    }
  } catch {
    // Fall back to standard generation
  }

  // Fallback to standard prompt
  const fallbackRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `Provide accurate and comprehensive information about: ${query}` }],
        },
      ],
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    }),
  });

  const fbData = (await fallbackRes.json()) as any;
  const text =
    fbData.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "No results found.";
  res.json({ result: text, query });
});

/** Code runner handler */
export const runCodeHandler = asyncHandler(async (req: Request, res: Response) => {
  const { language, code } = req.body as { language: "javascript" | "typescript" | "python"; code: string };
  const startTime = Date.now();

  if (language === "javascript" || language === "typescript") {
    const logs: string[] = [];

    const customConsole = {
      log: (...args: any[]) =>
        logs.push(args.map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a))).join(" ")),
      error: (...args: any[]) =>
        logs.push("[ERROR] " + args.map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a))).join(" ")),
      warn: (...args: any[]) =>
        logs.push("[WARN] " + args.map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a))).join(" ")),
      info: (...args: any[]) =>
        logs.push(args.map((a) => (typeof a === "object" ? JSON.stringify(a, null, 2) : String(a))).join(" ")),
    };

    const context = vm.createContext({
      console: customConsole,
      setTimeout,
      clearTimeout,
      Math,
      Date,
      JSON,
      Array,
      Object,
      String,
      Number,
      Boolean,
      RegExp,
      Map,
      Set,
      Promise,
    });

    try {
      const script = new vm.Script(code);
      const evalResult = script.runInContext(context, { timeout: 3000 });
      if (evalResult !== undefined && logs.length === 0) {
        logs.push(typeof evalResult === "object" ? JSON.stringify(evalResult, null, 2) : String(evalResult));
      }
      res.json({
        output: logs.join("\n"),
        executionTimeMs: Date.now() - startTime,
      });
    } catch (err: any) {
      res.json({
        output: logs.join("\n"),
        error: err.message || String(err),
        executionTimeMs: Date.now() - startTime,
      });
    }
  } else {
    // Python runner
    const escaped = code.replace(/"/g, '\\"');
    exec(`python -c "${escaped}"`, { timeout: 3000 }, (error, stdout, stderr) => {
      res.json({
        output: stdout || stderr || (error ? error.message : "Code executed successfully (no output)."),
        error: error ? error.message : undefined,
        executionTimeMs: Date.now() - startTime,
      });
    });
  }
});

/** Download proxy handler for reliable cross-origin image downloads */
export const downloadProxyHandler = asyncHandler(async (req: Request, res: Response) => {
  const imageUrl = req.query.url as string;
  const requestedFilename = (req.query.filename as string) || "nexus-generated-image";

  if (!imageUrl) {
    throw ApiError.badRequest("Image URL is required");
  }

  // Sanitize filename
  let cleanFilename = requestedFilename.replace(/[^a-zA-Z0-9_\-\.]/g, "_").slice(0, 100);

  // If it's a data URI
  if (imageUrl.startsWith("data:image/")) {
    const matches = imageUrl.match(/^data:image\/([a-zA-Z0-9\+\-]+);base64,(.+)$/);
    if (!matches) {
      throw ApiError.badRequest("Invalid data URI format");
    }
    const ext = matches[1].replace("+xml", "");
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, "base64");

    if (!cleanFilename.includes(".")) {
      cleanFilename = `${cleanFilename}.${ext}`;
    }

    res.setHeader("Content-Disposition", `attachment; filename="${cleanFilename}"`);
    res.setHeader("Content-Type", `image/${ext}`);
    res.setHeader("Content-Length", buffer.length);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(buffer);
    return;
  }

  // Validate URL protocol
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw ApiError.badRequest("Invalid URL protocol");
    }
  } catch {
    throw ApiError.badRequest("Invalid image URL");
  }

  try {
    const fetchRes = await fetch(imageUrl);
    if (!fetchRes.ok) {
      throw ApiError.badRequest(`Failed to download image from source (${fetchRes.status})`);
    }

    const contentType = fetchRes.headers.get("content-type") || "image/png";
    const arrayBuffer = await fetchRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let ext = "png";
    if (contentType.includes("jpeg") || contentType.includes("jpg")) ext = "jpg";
    else if (contentType.includes("webp")) ext = "webp";
    else if (contentType.includes("gif")) ext = "gif";
    else if (contentType.includes("svg")) ext = "svg";

    if (!cleanFilename.includes(".")) {
      cleanFilename = `${cleanFilename}.${ext}`;
    }

    res.setHeader("Content-Disposition", `attachment; filename="${cleanFilename}"`);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", buffer.length);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(buffer);
  } catch (err: any) {
    if (err instanceof ApiError) throw err;
    throw ApiError.internal(`Failed to download image: ${err?.message || "Unknown error"}`);
  }
});

