import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { User } from "../../models";

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Name cannot be empty").max(80).optional(),
    bio: z.string().trim().max(300).optional(),
  }),
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) throw ApiError.notFound("User not found");
  res.json({ user });
});

export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const { name, bio } = req.body as { name?: string; bio?: string };
  const user = await User.findByIdAndUpdate(req.userId, { $set: { ...(name && { name }), ...(bio !== undefined && { bio }) } }, { new: true });
  if (!user) throw ApiError.notFound("User not found");
  res.json({ user });
});

export const updatePreferencesSchema = z.object({
  body: z.object({
    theme: z.enum(["dark", "light", "system"]).optional(),
    notifications: z.object({
      email: z.boolean().optional(),
      inApp: z.boolean().optional(),
    }).optional(),
    language: z.string().max(10).optional(),
    defaultModel: z.string().max(60).optional(),
  }),
});

export const updatePreferences = asyncHandler(async (req: Request, res: Response) => {
  const updates: Record<string, unknown> = {};
  const body = req.body;
  if (body.theme) updates["preferences.theme"] = body.theme;
  if (body.notifications?.email !== undefined) updates["preferences.notifications.email"] = body.notifications.email;
  if (body.notifications?.inApp !== undefined) updates["preferences.notifications.inApp"] = body.notifications.inApp;
  if (body.language) updates["preferences.language"] = body.language;
  if (body.defaultModel) updates["preferences.defaultModel"] = body.defaultModel;

  const user = await User.findByIdAndUpdate(req.userId, { $set: updates }, { new: true });
  if (!user) throw ApiError.notFound("User not found");
  res.json({ user });
});
