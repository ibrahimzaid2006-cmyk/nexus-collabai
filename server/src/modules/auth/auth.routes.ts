import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { authRateLimiter } from "../../middleware/rateLimiter";
import { getCurrentUser, googleLogin, logout } from "./auth.controller";

const router = Router();

router.post("/google", authRateLimiter, googleLogin);
router.post("/logout", logout);
router.get("/me", requireAuth, getCurrentUser);

export default router;
