import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { acceptInvitationHandler, declineInvitationHandler, getInvitationHandler } from "./invitations.controller";

// Mounted at /api/invitations — separate from the workspace-scoped
// creation route because these are looked up by token, not workspaceId.
const router = Router();

router.get("/:token", getInvitationHandler);
router.post("/:token/accept", requireAuth, acceptInvitationHandler);
router.post("/:token/decline", requireAuth, declineInvitationHandler);

export default router;
