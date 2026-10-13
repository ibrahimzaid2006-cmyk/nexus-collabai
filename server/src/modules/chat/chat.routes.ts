import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../utils/validate";
import { aiRateLimiter } from "../../middleware/rateLimiter";
import {
  createChat,
  createChatSchema,
  createMessage,
  createMessageSchema,
  deleteChat,
  getChat,
  listChats,
  listMessages,
  updateChat,
  updateChatSchema,
} from "./chat.controller";
import branchRouter from "../branch/branch.routes";
import healthRouter from "../health/health.routes";

const router = Router();
router.use(requireAuth);

router.post("/", validate(createChatSchema), createChat);
router.get("/", listChats);
router.get("/:chatId", getChat);
router.patch("/:chatId", validate(updateChatSchema), updateChat);
router.delete("/:chatId", deleteChat);

router.get("/:chatId/messages", listMessages);
router.post("/:chatId/messages", aiRateLimiter, validate(createMessageSchema), createMessage);

router.use("/:chatId/branches", branchRouter);
router.use("/:chatId/health", healthRouter);

export default router;
