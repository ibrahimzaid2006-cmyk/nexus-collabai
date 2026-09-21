import { Router } from "express";
import { validate } from "../../utils/validate";
import { createInvitationHandler, createInvitationSchema, createLinkInvite, listInvitations } from "./invitations.controller";

const router = Router({ mergeParams: true });
router.get("/", listInvitations);
router.post("/", validate(createInvitationSchema), createInvitationHandler);
router.post("/link", createLinkInvite);

export default router;
