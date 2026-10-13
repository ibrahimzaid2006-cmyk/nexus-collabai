import { Router } from "express";
import { validate } from "../../utils/validate";
import { apiRateLimiter } from "../../middleware/rateLimiter";
import {
  listMessages,
  sendMessage,
  listTeamMessagesSchema,
  createTeamMessageSchema,
} from "./teamChat.controller";

// Mounted at /api/workspaces/:workspaceId/team-chat
const router = Router({ mergeParams: true });

router.get("/messages", validate(listTeamMessagesSchema), listMessages);
router.post("/messages", apiRateLimiter, validate(createTeamMessageSchema), sendMessage);

export default router;

