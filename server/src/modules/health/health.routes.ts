import { Router } from "express";
import { validate } from "../../utils/validate";
import { aiRateLimiter } from "../../middleware/rateLimiter";
import {
  getHealth,
  analyzeHealth,
  optimizeHealth,
  updateFindingItem,
  analyzeHealthSchema,
  optimizeHealthSchema,
  updateItemSchema,
} from "./health.controller";

// Mounted at /api/chats/:chatId/health
const router = Router({ mergeParams: true });

router.get("/", getHealth);
router.post("/analyze", aiRateLimiter, validate(analyzeHealthSchema), analyzeHealth);
router.post("/optimize", aiRateLimiter, validate(optimizeHealthSchema), optimizeHealth);
router.patch("/items/:itemId", validate(updateItemSchema), updateFindingItem);

export default router;
