import { Router } from "express";
import { validate } from "../../utils/validate";
import {
  createInvitationHandler,
  createInvitationSchema,
  createLinkInvite,
  createLinkInvitationSchema,
  listInvitations,
  revokeInvitationHandler,
} from "./invitations.controller";

const router = Router({ mergeParams: true });
router.get("/", listInvitations);
router.post("/", validate(createInvitationSchema), createInvitationHandler);
router.post("/link", validate(createLinkInvitationSchema), createLinkInvite);
router.delete("/:invitationId", revokeInvitationHandler);

export default router;
