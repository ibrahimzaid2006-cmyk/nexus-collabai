import { Chat, Workspace, WorkspaceMember, WorkspaceRole } from "../models";
import { ApiError } from "../utils/ApiError";
import { Types } from "mongoose";

const ROLE_RANK: Record<WorkspaceRole, number> = { member: 0, admin: 1, owner: 2 };

/** Central place for the "Authenticated? -> Workspace member? -> Allowed
 * role? -> Access resource" chain described in the README's security model. */
export async function assertWorkspaceAccess(
  workspaceId: string | Types.ObjectId,
  userId: string,
  minRole: WorkspaceRole = "member"
) {
  if (!workspaceId || !Types.ObjectId.isValid(String(workspaceId))) {
    throw ApiError.badRequest("Invalid workspace ID");
  }
  const membership = await WorkspaceMember.findOne({ workspaceId, userId });
  if (!membership) {
    throw ApiError.forbidden("You are not a member of this workspace");
  }
  if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) {
    throw ApiError.forbidden(`Requires ${minRole} role or higher`);
  }
  return membership;
}

/** Resolves a chat's workspace and checks the caller is a member of it,
 * so every chat/message/branch endpoint gets the same authorization path. */
export async function assertChatAccess(chatId: string | Types.ObjectId, userId: string, minRole: WorkspaceRole = "member") {
  if (!chatId || !Types.ObjectId.isValid(String(chatId))) {
    throw ApiError.badRequest("Invalid chat ID");
  }
  const chat = await Chat.findById(chatId);
  if (!chat) throw ApiError.notFound("Chat not found");
  const membership = await assertWorkspaceAccess(chat.workspaceId, userId, minRole);
  return { chat, membership };
}

export async function assertChatOwnership(chatId: string | Types.ObjectId, userId: string) {
  if (!chatId || !Types.ObjectId.isValid(String(chatId))) {
    throw ApiError.badRequest("Invalid chat ID");
  }
  const chat = await Chat.findById(chatId);
  if (!chat) throw ApiError.notFound("Chat not found");
  const membership = await assertWorkspaceAccess(chat.workspaceId, userId);
  const workspace = await Workspace.findById(chat.workspaceId);
  if (!workspace) throw ApiError.notFound("Workspace not found");
  if (workspace.type === "collaborative" && chat.createdBy.toString() !== userId) {
    throw ApiError.forbidden("You can only access your own chats in this workspace");
  }
  return { chat, membership, workspace };
}
