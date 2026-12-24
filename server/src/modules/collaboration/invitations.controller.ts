import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { env } from "../../config/env";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import {
  acceptInvitation,
  createInvitation,
  createLinkInvitation,
  getInvitationByToken,
  revokeInvitation,
} from "./invitations.service";
import { Invitation } from "../../models";
import { getIO } from "../../sockets";

export const createInvitationSchema = z.object({
  body: z.object({
    email: z.string().email("A valid recipient email address is required"),
    role: z.enum(["admin", "member"]).default("member"),
  }),
});

export const createLinkInvitationSchema = z.object({
  body: z.object({
    email: z.string().email("A valid recipient email address is required"),
    role: z.enum(["admin", "member"]).default("member"),
  }),
});

export const createInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  await assertWorkspaceAccess(req.params.workspaceId, req.userId as string, "admin");
  const { email, role } = req.body as { email: string; role: "admin" | "member" };

  const { invitation, rawToken } = await createInvitation(
    req.params.workspaceId,
    req.userId as string,
    email,
    role
  );
  const inviteUrl = `${env.clientUrl}/invite/${rawToken}`;

  res.status(201).json({ invitation, inviteUrl });
});

export const createLinkInvite = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");
  const { email, role } = req.body as { email: string; role?: "admin" | "member" };

  const { rawToken, invitation } = await createLinkInvitation(
    workspaceId,
    req.userId as string,
    email,
    role ?? "member"
  );
  const inviteUrl = `${env.clientUrl}/invite/${rawToken}`;
  res.status(201).json({ inviteUrl, rawToken, invitation });
});

export const listInvitations = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");
  const invitations = await Invitation.find({
    workspaceId,
    status: "pending",
    expiresAt: { $gt: new Date() },
  })
    .populate("invitedBy", "name email")
    .sort({ createdAt: -1 });

  res.json({ invitations });
});

export const revokeInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  const { workspaceId, invitationId } = req.params;
  await assertWorkspaceAccess(workspaceId, req.userId as string, "admin");
  const result = await revokeInvitation(workspaceId, invitationId, req.userId as string);
  res.json(result);
});

export const getInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  const invitation = await getInvitationByToken(req.params.token, req.userId);
  res.json({ invitation });
});

export const acceptInvitationHandler = asyncHandler(async (req: Request, res: Response) => {
  const { workspace, alreadyMember } = await acceptInvitation(req.params.token, req.userId as string);
  if (workspace && !alreadyMember) {
    getIO().to(`workspace:${workspace._id}`).emit("member:joined", { userId: req.userId });
  }
  res.json({ workspace, alreadyMember });
});

export const declineInvitationHandler = asyncHandler(async (_req: Request, res: Response) => {
  res.status(501).json({
    message: "Declining invitations is not currently supported",
  });
});
