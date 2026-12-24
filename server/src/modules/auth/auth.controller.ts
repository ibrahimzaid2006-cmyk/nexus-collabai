import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { signSessionToken } from "../../utils/token";
import { SESSION_COOKIE_NAME } from "../../middleware/auth";
import { env } from "../../config/env";
import { User } from "../../models";
import { loginWithGoogleIdToken } from "./auth.service";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? ("none" as const) : ("lax" as const),
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: env.isProd ? ("none" as const) : ("lax" as const),
  path: "/",
};

function serializeSessionUser(user: {
  _id: unknown;
  name: string;
  email: string;
  profileImage?: string;
  bio?: string;
  preferences?: unknown;
}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    profileImage: user.profileImage,
    bio: user.bio,
    preferences: user.preferences,
  };
}

export const googleLogin = asyncHandler(async (req: Request, res: Response) => {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken) throw ApiError.badRequest("idToken is required");

  const user = await loginWithGoogleIdToken(idToken);
  const token = signSessionToken({ userId: user._id.toString() });

  res.cookie(SESSION_COOKIE_NAME, token, COOKIE_OPTIONS);
  res.status(200).json({ user: serializeSessionUser(user) });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  // Clear across path / with immediate expiration
  res.clearCookie(SESSION_COOKIE_NAME, CLEAR_COOKIE_OPTIONS);
  res.cookie(SESSION_COOKIE_NAME, "", {
    ...CLEAR_COOKIE_OPTIONS,
    expires: new Date(0),
    maxAge: 0,
  });
  res.status(200).json({ message: "Logged out" });
});

export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) throw ApiError.unauthorized("Session user no longer exists");
  res.status(200).json({ user: serializeSessionUser(user) });
});
