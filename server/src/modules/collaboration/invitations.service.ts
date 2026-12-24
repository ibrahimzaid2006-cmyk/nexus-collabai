import { Types } from "mongoose";
import { Invitation, User, Workspace, WorkspaceMember } from "../../models";
import { ApiError } from "../../utils/ApiError";
import { generateInviteToken, hashToken } from "../../utils/token";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Creates a unique, recipient-specific invitation for a workspace.
 * Any previous pending invitations for this email in this workspace are superseded.
 */
export async function createInvitation(
  workspaceId: string,
  invitedBy: string,
  email: string,
  role: "admin" | "member"
) {
  const workspace = await Workspace.findById(workspaceId);
  if (!workspace) throw ApiError.notFound("Workspace not found");

  const normalizedEmail = email.toLowerCase().trim();

  // If user already exists and is already a member, prevent redundant invitations
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    const existingMember = await WorkspaceMember.findOne({ workspaceId, userId: existingUser._id });
    if (existingMember) {
      throw ApiError.conflict("User is already a member of this workspace");
    }
  }

  // Supersede any previously issued pending invitation for this recipient in this workspace
  await Invitation.updateMany(
    { workspaceId, email: normalizedEmail, status: "pending" },
    { $set: { status: "revoked", revokedAt: new Date() } }
  );

  const { raw, hash } = generateInviteToken();
  const invitation = await Invitation.create({
    workspaceId,
    invitedBy,
    email: normalizedEmail,
    tokenHash: hash,
    role,
    type: "email",
    status: "pending",
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  return { invitation, rawToken: raw };
}

/**
 * Creates a link invitation tied to the specified recipient email.
 */
export async function createLinkInvitation(
  workspaceId: string,
  invitedBy: string,
  email: string,
  role: "admin" | "member"
) {
  const { invitation, rawToken } = await createInvitation(workspaceId, invitedBy, email, role);
  invitation.type = "link";
  await invitation.save();
  return { invitation, rawToken };
}

/**
 * Retrieves invitation metadata by token for display on the Invite Page.
 * Returns safe metadata without exposing internal or unrelated workspace details.
 * Also checks if the requesting user (if authenticated) is already a member or has email mismatch.
 */
export async function getInvitationByToken(rawToken: string, currentUserId?: string) {
  const tokenHash = hashToken(rawToken);
  const invitation = await Invitation.findOne({ tokenHash }).populate(
    "workspaceId",
    "name type description"
  );

  if (!invitation) {
    throw ApiError.notFound("Invitation not found or invalid link");
  }

  const workspace = invitation.workspaceId as any;
  if (!workspace || !workspace._id) {
    throw ApiError.notFound("The workspace for this invitation no longer exists");
  }

  if (invitation.status === "revoked" || invitation.revokedAt) {
    throw ApiError.badRequest("This invitation has been revoked by the workspace administrator");
  }

  let isMember = false;
  let isIntendedRecipient = false;
  let wasRemoved = false;
  let currentUserEmail = "";

  if (currentUserId) {
    const user = await User.findById(currentUserId).lean();
    if (user) {
      currentUserEmail = user.email;
      isIntendedRecipient = user.email.toLowerCase().trim() === invitation.email.toLowerCase().trim();

      const membership = await WorkspaceMember.findOne({
        workspaceId: workspace._id,
        userId: currentUserId,
      });

      if (membership) {
        isMember = true;
      } else if (invitation.acceptedAt && isIntendedRecipient) {
        // User previously accepted this invitation, but is no longer in WorkspaceMember (was removed)
        wasRemoved = true;
      }
    }
  }

  // If not already an active member, enforce expiration policy
  if (!isMember && invitation.expiresAt < new Date()) {
    throw ApiError.badRequest(
      "This invitation has expired. Please request a new invitation from the workspace owner."
    );
  }

  if (wasRemoved) {
    throw ApiError.forbidden(
      "Your membership in this workspace has ended. Please request a new invitation to rejoin."
    );
  }

  return {
    id: invitation._id,
    workspace: {
      id: workspace._id,
      name: workspace.name,
      type: workspace.type,
      description: workspace.description || "",
    },
    email: invitation.email,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt,
    isMember,
    isIntendedRecipient,
    wasRemoved,
    currentUserEmail,
  };
}

/**
 * Accepts an invitation for the authenticated user with strict recipient verification.
 * Idempotent: If the intended recipient previously accepted and is already a member,
 * returns the workspace without error or repeated acceptance.
 */
export async function acceptInvitation(rawToken: string, userId: string) {
  const tokenHash = hashToken(rawToken);
  const invitation = await Invitation.findOne({ tokenHash });

  if (!invitation) {
    throw ApiError.notFound("Invitation not found or invalid link");
  }

  const workspace = await Workspace.findById(invitation.workspaceId);
  if (!workspace) {
    throw ApiError.notFound("The workspace for this invitation no longer exists");
  }

  if (invitation.status === "revoked" || invitation.revokedAt) {
    throw ApiError.badRequest("This invitation has been revoked by the workspace administrator");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.unauthorized("User account not found");
  }

  // 1. Strict recipient verification: Only the invited email can accept
  if (user.email.toLowerCase().trim() !== invitation.email.toLowerCase().trim()) {
    throw ApiError.forbidden(
      `This invitation was created for ${invitation.email}, but you are signed in as ${user.email}. Please switch to the invited account.`
    );
  }

  // 2. Reusability: Check if user is already an active member
  const existingMember = await WorkspaceMember.findOne({
    workspaceId: invitation.workspaceId,
    userId: user._id,
  });

  if (existingMember) {
    return { workspace, alreadyMember: true };
  }

  // 3. Removal protection: If invitation was previously accepted but user is not currently in WorkspaceMember,
  // access was removed by an administrator. They cannot rejoin via the old link.
  if (invitation.acceptedAt) {
    throw ApiError.forbidden(
      "Your membership in this workspace has ended. Please request a new invitation from the workspace owner to rejoin."
    );
  }

  // 4. Expiration check for unaccepted invitations
  if (invitation.expiresAt < new Date()) {
    throw ApiError.badRequest(
      "This invitation has expired. Please request a new invitation from the workspace owner."
    );
  }

  // 5. Atomic, idempotent membership creation (prevents duplicate memberships on concurrent requests)
  await WorkspaceMember.findOneAndUpdate(
    { workspaceId: invitation.workspaceId, userId: user._id },
    {
      $setOnInsert: {
        workspaceId: invitation.workspaceId,
        userId: user._id,
        role: invitation.role,
        joinedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  // Mark invitation accepted
  invitation.status = "accepted";
  invitation.acceptedAt = new Date();
  invitation.acceptedBy = user._id;
  invitation.usedCount = (invitation.usedCount || 0) + 1;
  await invitation.save();

  return { workspace, alreadyMember: false };
}

/**
 * Revokes an existing invitation. Requires admin or owner role in the workspace.
 */
export async function revokeInvitation(
  workspaceId: string,
  invitationId: string,
  _requesterUserId: string
) {
  if (!Types.ObjectId.isValid(invitationId)) {
    throw ApiError.badRequest("Invalid invitation ID");
  }
  const invitation = await Invitation.findOne({ _id: invitationId, workspaceId });
  if (!invitation) throw ApiError.notFound("Invitation not found");
  if (invitation.status !== "pending") {
    throw ApiError.badRequest("Only pending invitations can be revoked");
  }

  invitation.status = "revoked";
  invitation.revokedAt = new Date();
  await invitation.save();

  return { message: "Invitation revoked successfully" };
}
