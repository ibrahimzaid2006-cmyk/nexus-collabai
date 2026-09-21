import { Invitation, Workspace, WorkspaceMember } from "../../models";
import { ApiError } from "../../utils/ApiError";
import { generateInviteToken, hashToken } from "../../utils/token";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvitation(workspaceId: string, invitedBy: string, email: string, role: "admin" | "member") {
  const { raw, hash } = generateInviteToken();
  const invitation = await Invitation.create({
    workspaceId,
    invitedBy,
    email: email.toLowerCase(),
    tokenHash: hash,
    role,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });
  // The raw token is returned exactly once, to be turned into a /invite/<token> link.
  return { invitation, rawToken: raw };
}

export async function createLinkInvitation(workspaceId: string, invitedBy: string, role: "admin" | "member") {
  const { raw, hash } = generateInviteToken();
  const invitation = await Invitation.create({
    workspaceId,
    invitedBy,
    type: "link",
    tokenHash: hash,
    role,
    maxUses: 1,
    usedCount: 0,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });
  return { invitation, rawToken: raw };
}

export async function getInvitationByToken(rawToken: string) {
  const invitation = await Invitation.findOne({ tokenHash: hashToken(rawToken) }).populate(
    "workspaceId",
    "name type"
  );
  if (!invitation) throw ApiError.notFound("Invitation not found");
  if (invitation.acceptedAt || (invitation.type === "link" && invitation.usedCount >= invitation.maxUses)) {
    throw ApiError.conflict("Invitation has been fully used");
  }
  if (invitation.expiresAt < new Date()) throw ApiError.conflict("Invitation has expired");
  return invitation;
}

export async function acceptInvitation(rawToken: string, userId: string) {
  const invitation = await getInvitationByToken(rawToken);

  if (invitation.type === "link" && invitation.usedCount >= invitation.maxUses) {
    throw ApiError.conflict("Invitation has been fully used");
  }

  const existing = await WorkspaceMember.findOne({ workspaceId: invitation.workspaceId, userId });
  if (!existing) {
    await WorkspaceMember.create({ workspaceId: invitation.workspaceId, userId, role: invitation.role });
  }
  
  invitation.usedCount = (invitation.usedCount || 0) + 1;
  if (invitation.usedCount >= invitation.maxUses || invitation.type === "email") {
    invitation.acceptedAt = new Date();
  }
  await invitation.save();

  const workspace = await Workspace.findById(invitation.workspaceId);
  return { workspace };
}
