import rateLimit from "express-rate-limit";
import { env } from "../config/env";

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

// AI calls are more expensive, so they get a tighter budget.
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many AI requests, slow down a little." },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

// Image generation rate limit to protect Cloudflare Free plan quotas
export const imageRateLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 24-hour sliding window
  limit: env.dailyImageLimit || 5,
  keyGenerator: (req) => {
    return (req as any).userId ? `user_${(req as any).userId}` : req.ip || "unknown";
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: `Daily image generation limit reached (${env.dailyImageLimit || 5} images per day). Please try again tomorrow.`,
  },
});
