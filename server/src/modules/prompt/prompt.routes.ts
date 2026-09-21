import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { aiRateLimiter } from "../../middleware/rateLimiter";
import { enhancePromptHandler } from "./prompt.controller";

const router = Router();
router.use(requireAuth);
router.post("/enhance", aiRateLimiter, enhancePromptHandler);

export default router;
