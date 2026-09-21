import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../utils/validate";
import { getMe, updateMe, updateProfileSchema, updatePreferences, updatePreferencesSchema } from "./users.controller";

const router = Router();

router.use(requireAuth);
router.get("/me", getMe);
router.patch("/me", validate(updateProfileSchema), updateMe);
router.patch("/me/preferences", validate(updatePreferencesSchema), updatePreferences);

export default router;
