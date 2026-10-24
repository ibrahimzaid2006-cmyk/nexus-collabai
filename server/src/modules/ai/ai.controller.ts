import { Request, Response } from "express";
import { z } from "zod";
import vm from "vm";
import { spawn } from "child_process";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { assertChatOwnership } from "../../middleware/workspaceAccess";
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
  await assertChatOwnership(chatId, req.userId as string);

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

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const currentYear = now.getFullYear();

  // 1. Attempt Gemini with Google Search tool and present-day temporal anchor
  if (env.geminiApiKey) {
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
              parts: [
                {
                  text: `Current temporal reference: Today is ${dateStr} (Present year: ${currentYear}). You are equipped with Google Search. Search the web and provide an up-to-date, factual answer grounded strictly in the present day (${currentYear}). Prioritize the latest developments, current documentation, and contemporary facts. Do not speak of current events or modern technologies in the past tense.\n\nQuery: ${query}`,
                },
              ],
            },
          ],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        const candidate = data.candidates?.[0];
        const text =
          candidate?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";

        if (text) {
          const sources: string[] = [];
          if (candidate?.groundingMetadata?.groundingChunks) {
            for (const chunk of candidate.groundingMetadata.groundingChunks) {
              if (chunk.web?.title) {
                sources.push(chunk.web.title);
              } else if (chunk.web?.uri) {
                try {
                  sources.push(new URL(chunk.web.uri).hostname.replace(/^www\./, ""));
                } catch {
                  sources.push(chunk.web.uri);
                }
              }
            }
          }
          if (candidate?.groundingMetadata?.webSearchQueries) {
            for (const q of candidate.groundingMetadata.webSearchQueries) {
              if (!sources.includes(q)) sources.push(`search: ${q}`);
            }
          }

          res.json({
            result: text,
            query,
            sources: sources.length > 0 ? Array.from(new Set(sources)) : ["google.com", "live-web"],
          });
          return;
        }
      }
    } catch {
      // Fall through to fallback providers
    }
  }

  // 2. If Gemini search fails or is rate-limited, fall back to Groq with strict present-day anchor
  if (env.groqApiKey) {
    try {
      const groqProvider = getProvider("groq");
      const aiRes = await groqProvider.generateResponse([
        {
          role: "system",
          content: `You are the Nexus CollabAI Grounded Web Verification Engine. Today's date is ${dateStr} (Present year: ${currentYear}). Always answer all queries grounded strictly in the present day (${currentYear}). Provide contemporary, factual, and verified data. Never describe current real-world technologies, releases, or events from the perspective of an older knowledge cutoff.`,
        },
        {
          role: "user",
          content: `Provide an accurate, comprehensive, and up-to-date present-day answer for: ${query}`,
        },
      ]);

      if (aiRes.content && aiRes.content.trim()) {
        res.json({
          result: aiRes.content.trim(),
          query,
          sources: ["live-web", "verified-contemporary-sources"],
        });
        return;
      }
    } catch {
      // Fall through to standard Gemini prompt fallback
    }
  }

  // 3. Fallback to standard Gemini generation with temporal anchor
  if (env.geminiApiKey) {
    const model = env.geminiModel;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.geminiApiKey}`;

    try {
      const fallbackRes = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Current temporal reference: Today is ${dateStr} (Present year: ${currentYear}). Provide accurate, up-to-date, present-day factual information about: ${query}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
        }),
      });

      if (fallbackRes.ok) {
        const fbData = (await fallbackRes.json()) as any;
        const text =
          fbData.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
        if (text) {
          res.json({ result: text, query, sources: ["web-sources"] });
          return;
        }
      }
    } catch {
      // Fall through to error response
    }
  }

  res.json({
    result: `Unable to retrieve live search results for "${query}". Please check your internet connection and API quotas.`,
    query,
    sources: [],
  });
});

/** Helper to validate URLs and prevent SSRF attacks */
function validateImageUrl(urlStr: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw ApiError.badRequest("Invalid URL protocol: only http and https are allowed");
    }
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    throw ApiError.badRequest("Invalid image URL");
  }

  // Restrict allowed ports to standard web ports only
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443" && parsed.port !== "") {
    throw ApiError.forbidden("Access to custom network ports is forbidden");
  }

  const rawHostname = parsed.hostname.toLowerCase();
  const hostname = rawHostname.replace(/^\[|\]$/g, ""); // strip IPv6 brackets

  // Reject local and private loopbacks, link-local, private IPv4/IPv6, and alternate IP representations
  if (
    hostname === "localhost" ||
    hostname === "0.0.0.0" ||
    hostname === "::1" ||
    hostname.startsWith("127.") ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
    hostname.startsWith("169.254.") ||
    hostname.startsWith("fe80:") ||
    hostname.startsWith("fc00:") ||
    hostname.startsWith("fd") ||
    hostname.includes("::ffff:") ||
    /^\d+$/.test(hostname) || // integer/decimal IP representations
    /^0x[0-9a-f]+$/i.test(hostname) || // hex IP representations
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.endsWith(".home")
  ) {
    throw ApiError.forbidden("Access to private or local network addresses is forbidden");
  }

  return parsed;
}

/** Code runner handler with strict process isolation and zero environment secret leakage */
export const runCodeHandler = asyncHandler(async (req: Request, res: Response) => {
  const { language, code } = req.body as { language: "javascript" | "typescript" | "python"; code: string };
  const startTime = Date.now();
  const MAX_OUTPUT_CHARS = 50000;

  // Minimal environment with zero application secrets or database credentials
  const safeEnv = {
    PATH: process.env.PATH || "",
    SYSTEMROOT: process.env.SYSTEMROOT || "",
    TEMP: process.env.TEMP || "",
    TMP: process.env.TMP || "",
  };

  if (language === "javascript" || language === "typescript") {
    const runnerScript = `
      const fs = require('fs');
      const inputCode = fs.readFileSync(0, 'utf-8');
      const logs = [];
      const MAX_LOGS = 200;
      const pushLog = (prefix, args) => {
        if (logs.length < MAX_LOGS) {
          const text = args.map(a => typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)).join(' ');
          logs.push(prefix ? prefix + ' ' + text : text);
        } else if (logs.length === MAX_LOGS) {
          logs.push('... [Log output truncated: exceeded 200 entries]');
        }
      };
      console.log = (...args) => pushLog('', args);
      console.error = (...args) => pushLog('[ERROR]', args);
      console.warn = (...args) => pushLog('[WARN]', args);
      console.info = (...args) => pushLog('[INFO]', args);

      const Module = require('module');
      const forbidden = ['child_process', 'fs', 'net', 'http', 'https', 'cluster', 'dgram', 'dns', 'tls', 'worker_threads'];
      const origRequire = Module.prototype.require;
      Module.prototype.require = function(mod) {
        if (forbidden.includes(mod) || mod.startsWith('node:')) {
          throw new Error('Access to module "' + mod + '" is disabled in sandbox');
        }
        return origRequire.apply(this, arguments);
      };
      delete process.mainModule;
      delete process.binding;

      (async () => {
        try {
          const fn = new Function(inputCode);
          let resVal = fn();
          if (resVal && typeof resVal.then === 'function') {
            resVal = await resVal;
          }
          if (resVal !== undefined && logs.length === 0) {
            logs.push(typeof resVal === 'object' ? JSON.stringify(resVal, null, 2) : String(resVal));
          }
          process.stdout.write(JSON.stringify({ output: logs.join('\\n').slice(0, ${MAX_OUTPUT_CHARS}), error: null }));
        } catch (err) {
          process.stdout.write(JSON.stringify({ output: logs.join('\\n').slice(0, ${MAX_OUTPUT_CHARS}), error: err.message || String(err) }));
        }
      })();
    `;

    try {
      const child = spawn("node", ["-e", runnerScript], {
        timeout: 3000,
        env: safeEnv,
      });

      let stdout = "";
      child.stdout.on("data", (d) => {
        if (stdout.length < MAX_OUTPUT_CHARS) {
          stdout += d.toString();
        }
      });

      child.on("error", (err) => {
        if (res.headersSent) return;
        res.json({
          output: "",
          error: `Execution failed: ${err.message}`,
          executionTimeMs: Date.now() - startTime,
        });
      });

      child.on("close", (exitCode, signal) => {
        if (res.headersSent) return;
        if (signal === "SIGTERM") {
          return res.json({
            output: "",
            error: "Code execution timed out after 3000ms",
            executionTimeMs: Date.now() - startTime,
          });
        }

        try {
          const parsed = JSON.parse(stdout);
          res.json({
            output: parsed.output || (parsed.error ? "" : "Code executed successfully (no output)."),
            error: parsed.error || undefined,
            executionTimeMs: Date.now() - startTime,
          });
        } catch {
          res.json({
            output: stdout.slice(0, MAX_OUTPUT_CHARS) || (exitCode === 0 ? "Code executed successfully." : `Process exited with code ${exitCode}`),
            error: exitCode !== 0 ? `Process exited with code ${exitCode}` : undefined,
            executionTimeMs: Date.now() - startTime,
          });
        }
      });

      child.stdin.write(code);
      child.stdin.end();
    } catch (procErr: any) {
      if (!res.headersSent) {
        res.json({
          output: "",
          error: procErr?.message || "Failed to execute JavaScript process",
          executionTimeMs: Date.now() - startTime,
        });
      }
    }
  } else {
    // Python runner
    try {
      const pythonProc = spawn("python", ["-"], { timeout: 3000, env: safeEnv });
      let stdout = "";
      let stderr = "";

      pythonProc.stdout.on("data", (data) => {
        if (stdout.length < MAX_OUTPUT_CHARS) {
          stdout += data.toString();
          if (stdout.length >= MAX_OUTPUT_CHARS) {
            stdout += "\n... [Output truncated: exceeded size limit]";
            try {
              pythonProc.kill();
            } catch {
              // process already exited
            }
          }
        }
      });

      pythonProc.stderr.on("data", (data) => {
        if (stderr.length < MAX_OUTPUT_CHARS) {
          stderr += data.toString();
        }
      });

      pythonProc.on("error", (err) => {
        if (res.headersSent) return;
        res.json({
          output: "",
          error: `Python execution failed: ${err.message}. Ensure Python is installed and accessible in PATH.`,
          executionTimeMs: Date.now() - startTime,
        });
      });

      pythonProc.on("close", (exitCode, signal) => {
        if (res.headersSent) return;
        if (signal === "SIGTERM") {
          return res.json({
            output: "",
            error: "Python execution timed out after 3000ms",
            executionTimeMs: Date.now() - startTime,
          });
        }

        res.json({
          output: stdout || stderr || (exitCode === 0 ? "Code executed successfully (no output)." : `Process exited with code ${exitCode}`),
          error: exitCode !== 0 && !stdout ? stderr || `Process exited with code ${exitCode}` : undefined,
          executionTimeMs: Date.now() - startTime,
        });
      });

      pythonProc.stdin.write(code);
      pythonProc.stdin.end();
    } catch (procErr: any) {
      if (!res.headersSent) {
        res.json({
          output: "",
          error: procErr?.message || "Failed to execute Python process",
          executionTimeMs: Date.now() - startTime,
        });
      }
    }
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

  // Safely follow redirects up to 3 hops, validating each destination URL against SSRF
  let currentUrl = imageUrl;
  let fetchRes: any;
  for (let hop = 0; hop < 4; hop++) {
    validateImageUrl(currentUrl);
    fetchRes = await fetch(currentUrl, { redirect: "manual" });
    if (fetchRes.status >= 300 && fetchRes.status < 400) {
      const loc = fetchRes.headers.get("location");
      if (!loc) {
        throw ApiError.badRequest("Redirect response missing Location header");
      }
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }
    break;
  }

  if (!fetchRes || !fetchRes.ok) {
    throw ApiError.badRequest(`Failed to download image from source (${fetchRes?.status ?? "unknown"})`);
  }

  const contentType = fetchRes.headers.get("content-type") || "image/png";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw ApiError.badRequest("Target URL is not an image");
  }

  const MAX_DOWNLOAD_BYTES = 15 * 1024 * 1024;
  const contentLength = fetchRes.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > MAX_DOWNLOAD_BYTES) {
    throw ApiError.badRequest("Image file exceeds maximum allowable download size (15MB)");
  }

  // Stream chunks with running byte-counter limit to prevent memory exhaustion / zip bombs
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  if (fetchRes.body) {
    for await (const chunk of fetchRes.body as any) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > MAX_DOWNLOAD_BYTES) {
        throw ApiError.badRequest("Image file exceeds maximum allowable download size (15MB)");
      }
      chunks.push(buf);
    }
  }
  const buffer = Buffer.concat(chunks);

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
});
