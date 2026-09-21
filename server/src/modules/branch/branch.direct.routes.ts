import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { deleteBranch, getBranch } from "./branch.controller";

// Mounted at /api/branches — direct lookups by branchId, per the README's
// GET/DELETE /api/branches/:branchId routes.
const router = Router();
router.use(requireAuth);
router.get("/:branchId", getBranch);
router.delete("/:branchId", deleteBranch);

export default router;
