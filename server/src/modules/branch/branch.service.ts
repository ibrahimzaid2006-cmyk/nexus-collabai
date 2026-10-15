import { Branch } from "../../models";

export interface BranchNode {
  branch: unknown;
  children: BranchNode[];
}

/** Builds the branch tree for a chat (main conversation is the implicit
 * root; every Branch document points at its parentBranchId or null). */
export async function getBranchTree(chatId: string, userId?: string) {
  const filter: Record<string, unknown> = { chatId };
  if (userId) filter.createdBy = userId;
  const branches = await Branch.find(filter).sort({ createdAt: 1 }).lean();

  const branchIdSet = new Set(branches.map((b) => String(b._id)));
  const byParent = new Map<string, typeof branches>();
  for (const b of branches) {
    const parentIdStr = b.parentBranchId ? String(b.parentBranchId) : null;
    const key = parentIdStr && branchIdSet.has(parentIdStr) ? parentIdStr : "root";
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(b);
  }

  function build(parentKey: string): BranchNode[] {
    return (byParent.get(parentKey) ?? []).map((branch) => ({
      branch,
      children: build(String(branch._id)),
    }));
  }

  return build("root");
}
