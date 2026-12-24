import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../utils/validate";
import { aiRateLimiter, imageRateLimiter } from "../../middleware/rateLimiter";
import {
  aiChatHandler,
  aiChatSchema,
  guestChatHandler,
  guestChatSchema,
  generateImageHandler,
  generateImageSchema,
  downloadProxyHandler,
  webSearchHandler,
  webSearchSchema,
  runCodeHandler,
  runCodeSchema,
} from "./ai.controller";
import { enhancePromptHandler, enhancePromptSchema } from "../prompt/prompt.controller";

const router = Router();

// Guest AI chat does NOT require authentication, but is rate-limited
router.post("/guest", aiRateLimiter, validate(guestChatSchema), guestChatHandler);

// Public download proxy for reliable image downloads (handles cross-origin images)
router.get("/download-proxy", downloadProxyHandler);

// The remaining AI routes require user authentication
router.use(requireAuth, aiRateLimiter);

router.post("/chat", validate(aiChatSchema), aiChatHandler);
router.post("/enhance-prompt", validate(enhancePromptSchema), enhancePromptHandler);
router.post("/generate-image", validate(generateImageSchema), imageRateLimiter, generateImageHandler);
router.post("/web-search", validate(webSearchSchema), webSearchHandler);
router.post("/run-code", validate(runCodeSchema), runCodeHandler);

export default router;
