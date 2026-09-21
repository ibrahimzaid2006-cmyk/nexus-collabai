import { Router } from "express";
import { validate } from "../../utils/validate";
import { createBranch, createBranchSchema, listBranches } from "./branch.controller";

// Mounted at /api/chats/:chatId/branches
const router = Router({ mergeParams: true });

router.post("/", validate(createBranchSchema), createBranch);
router.get("/", listBranches);

export default router;
