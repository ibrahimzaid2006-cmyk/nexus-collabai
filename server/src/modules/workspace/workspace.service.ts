import { Workspace, WorkspaceMember } from "../../models";

export async function createPersonalWorkspace(userId: string) {
  const workspace = await Workspace.create({ name: "Personal", ownerId: userId, type: "personal" });
  await WorkspaceMember.create({ workspaceId: workspace._id, userId, role: "owner" });
  return workspace;
}

export async function listWorkspacesForUser(userId: string) {
  const memberships = await WorkspaceMember.find({ userId }).lean();
  const workspaceIds = memberships.map((m) => m.workspaceId);
  const workspaces = await Workspace.find({ _id: { $in: workspaceIds } }).sort({ updatedAt: -1 }).lean();

  const roleByWorkspace = new Map(memberships.map((m) => [String(m.workspaceId), m.role]));
  return workspaces.map((w) => ({ ...w, myRole: roleByWorkspace.get(String(w._id)) }));
}
