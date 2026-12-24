import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { aiRateLimiter } from "../../middleware/rateLimiter";
import { validate } from "../../utils/validate";
import { enhancePromptHandler, enhancePromptSchema } from "./prompt.controller";

const router = Router();
router.use(requireAuth);
router.post("/enhance", aiRateLimiter, validate(enhancePromptSchema), enhancePromptHandler);

export default router;
