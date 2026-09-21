import { Router } from "express";
import { validate } from "../../utils/validate";
import { listMembers, removeMember, updateMemberRole, updateMemberRoleSchema } from "./members.controller";

const router = Router({ mergeParams: true });

router.get("/", listMembers);
router.patch("/:userId", validate(updateMemberRoleSchema), updateMemberRole);
router.delete("/:userId", removeMember);

export default router;
