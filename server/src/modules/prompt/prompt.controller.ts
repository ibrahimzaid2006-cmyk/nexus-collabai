import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { enhancePrompt } from "./prompt.service";

export const enhancePromptSchema = z.object({
  body: z.object({ prompt: z.string().min(1).max(4000) }),
});

export const enhancePromptHandler = asyncHandler(async (req: Request, res: Response) => {
  const { prompt } = req.body as { prompt: string };
  const enhancedPrompt = await enhancePrompt(prompt);
  res.json({ original: prompt, enhancedPrompt });
});
