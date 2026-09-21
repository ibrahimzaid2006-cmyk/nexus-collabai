import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { env } from "../../config/env";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import { acceptInvitation, createInvitation, createLinkInvitation, getInvitationByToken } from "./invitations.service";
import { getIO } from "../../sockets";

export const createInvitationSchema = z.object({
  body: z.object({
    email: z.string().email(),
    role: z.enum(["admin", "member"]).default("member"),
  }),
});

export const createInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");
  const { email, role } = req.body as { email: string; role: "admin" | "member" };

  const { invitation, rawToken } = await createInvitation(req.params.workspaceId, req.userId as string, email, role);
  const inviteUrl = `${env.clientUrl}/invite/${rawToken}`;

  res.status(201).json({ invitation, inviteUrl });
});

export const createLinkInvite = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");
  const { role } = req.body as { role?: "admin" | "member" };
  
  const { rawToken } = await createLinkInvitation(workspaceId, req.userId as string, role ?? "member");
  const inviteUrl = `${env.clientUrl}/invite/${rawToken}`;
  res.status(201).json({ inviteUrl, rawToken });
});

import { Invitation } from "../../models";
export const listInvitations = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");
  const invitations = await Invitation.find({ workspaceId, acceptedAt: null });
  res.json({ invitations });
});

export const getInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  const invitation = await getInvitationByToken(req.params.token);
  res.json({ invitation });
});

export const acceptInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  const { workspace } = await acceptInvitation(req.params.token, req.userId as string);
  if (workspace) {
    getIO().to(`workspace:${workspace._id}`).emit("member:joined", { userId: req.userId });
  }
  res.json({ workspace });
});

export const declineInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  // Declining simply means we do not accept it; no state change is required
  // beyond letting the token expire naturally, so this is a no-op ack.
  res.json({ message: "Invitation declined" });
});
