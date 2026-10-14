import { Router } from "express";
import { requireAuth, optionalAuth } from "../../middleware/auth";
import {
  acceptInvitationHandler,
  declineInvitationHandler,
  getInvitationHandler,
} from "./invitations.controller";

// Mounted at /api/invitations — looked up by token
const router = Router();

router.get("/:token", optionalAuth, getInvitationHandler);
router.post("/:token/accept", requireAuth, acceptInvitationHandler);
router.post("/:token/decline", requireAuth, declineInvitationHandler);

export default router;
