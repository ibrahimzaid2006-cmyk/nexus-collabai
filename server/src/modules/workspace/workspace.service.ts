import { Workspace, WorkspaceMember, WorkspaceContext } from "../../models";

export async function createPersonalWorkspace(userId: string) {
  const workspace = await Workspace.create({ name: "Personal", ownerId: userId, type: "personal" });
  await WorkspaceMember.create({ workspaceId: workspace._id, userId, role: "owner" });
  await WorkspaceContext.create({ workspaceId: workspace._id }).catch(() => {});
  return workspace;
}

export async function listWorkspacesForUser(userId: string) {
  let memberships = await WorkspaceMember.find({ userId }).lean();
  let workspaceIds = memberships.map((m) => m.workspaceId);
  let workspaces = await Workspace.find({ _id: { $in: workspaceIds } }).sort({ updatedAt: -1 }).lean();

  // Self-heal: clean orphaned memberships where the referenced workspace no longer exists
  const existingWsIdSet = new Set(workspaces.map((w) => String(w._id)));
  const orphanedMemberIds = memberships
    .filter((m) => !existingWsIdSet.has(String(m.workspaceId)))
    .map((m) => m._id);
  if (orphanedMemberIds.length > 0) {
    await WorkspaceMember.deleteMany({ _id: { $in: orphanedMemberIds } }).catch(() => {});
    memberships = memberships.filter((m) => existingWsIdSet.has(String(m.workspaceId)));
  }

  // Ensure every user always has a Personal workspace
  let personalWorkspace = workspaces.find((w) => w.type === "personal");
  if (!personalWorkspace) {
    await createPersonalWorkspace(userId);
    memberships = await WorkspaceMember.find({ userId }).lean();
    workspaceIds = memberships.map((m) => m.workspaceId);
    workspaces = await Workspace.find({ _id: { $in: workspaceIds } }).sort({ updatedAt: -1 }).lean();
  }

  const roleByWorkspace = new Map(memberships.map((m) => [String(m.workspaceId), m.role]));

  // Calculate actual member count for each workspace
  const memberCounts = await WorkspaceMember.aggregate([
    { $match: { workspaceId: { $in: workspaceIds } } },
    { $group: { _id: "$workspaceId", count: { $sum: 1 } } },
  ]);
  const countByWorkspace = new Map(memberCounts.map((c) => [String(c._id), c.count as number]));

  return workspaces.map((w) => ({
    ...w,
    myRole: roleByWorkspace.get(String(w._id)) ?? "owner",
    memberCount: countByWorkspace.get(String(w._id)) ?? 1,
  }));
}
