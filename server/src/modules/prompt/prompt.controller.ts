import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { enhancePrompt } from "./prompt.service";

export const enhancePromptSchema = z.object({
  body: z.object({
    prompt: z.string().trim().min(1, "Prompt cannot be empty").max(25000),
    model: z.string().trim().min(1).max(60).optional(),
    provider: z.enum(["gemini", "groq"]).optional(),
  }),
});

export const enhancePromptHandler = asyncHandler(async (req: Request, res: Response) => {
  const { prompt, model, provider } = req.body as {
    prompt: string;
    model?: string;
    provider?: string;
  };
  const enhancedPrompt = await enhancePrompt(prompt, { model, provider });
  res.json({ original: prompt, enhancedPrompt });
});
