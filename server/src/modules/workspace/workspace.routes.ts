import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../utils/validate";
import {
  createWorkspace,
  createWorkspaceSchema,
  deleteWorkspace,
  getWorkspace,
  listWorkspaces,
  updateWorkspace,
  updateWorkspaceSchema,
} from "./workspace.controller";
import membersRouter from "../collaboration/members.routes";
import invitationsRouter from "../collaboration/invitations.routes";
import contextRouter from "./context.routes";
import teamChatRouter from "../teamChat/teamChat.routes";

const router = Router();
router.use(requireAuth);

router.post("/", validate(createWorkspaceSchema), createWorkspace);
router.get("/", listWorkspaces);
router.get("/:workspaceId", getWorkspace);
router.patch("/:workspaceId", validate(updateWorkspaceSchema), updateWorkspace);
router.delete("/:workspaceId", deleteWorkspace);

router.use("/:workspaceId/members", membersRouter);
router.use("/:workspaceId/invitations", invitationsRouter);
router.use("/:workspaceId/context", contextRouter);
router.use("/:workspaceId/team-chat", teamChatRouter);

export default router;
