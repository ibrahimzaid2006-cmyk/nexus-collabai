import { Request, Response } from "express";
import { z } from "zod";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { assertWorkspaceAccess } from "../../middleware/workspaceAccess";
import * as savedImageService from "./savedImage.service";

export const saveImageSchema = z.object({
  body: z.object({
    imageUrl: z.string().trim().min(1, "Image URL is required"),
    prompt: z.string().trim().min(1, "Prompt is required"),
    title: z.string().trim().optional(),
    workspaceId: z.string().nullable().optional(),
    source: z.enum(["generator", "chat", "upload"]).optional(),
    dimensions: z
      .object({
        width: z.number().positive(),
        height: z.number().positive(),
      })
      .optional(),
    format: z.string().trim().optional(),
    size: z.number().nonnegative().optional(),
  }),
});

export const listSavedImagesSchema = z.object({
  query: z
    .object({
      workspaceId: z.string().optional(),
      search: z.string().optional(),
      page: z.string().optional(),
      limit: z.string().optional(),
    })
    .optional(),
});

/**
 * POST /api/saved-images
 * Save an AI-generated image to user library and permanent storage
 */
export const saveImageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    throw ApiError.unauthorized("Authentication required to save images");
  }

  if (req.body.workspaceId) {
    await assertWorkspaceAccess(req.body.workspaceId, userId);
  }

  const result = await savedImageService.saveImage({
    userId,
    ...req.body,
  });

  res.status(result.alreadySaved ? 200 : 201).json({
    success: true,
    savedImage: result.savedImage,
    alreadySaved: result.alreadySaved,
    message: result.alreadySaved ? "Image already in your library" : "Image saved to library",
  });
});

/**
 * GET /api/saved-images
 * List saved images for current user (or workspace)
 */
export const listSavedImagesHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    throw ApiError.unauthorized("Authentication required to view library");
  }

  const { workspaceId, search, page, limit } = req.query as {
    workspaceId?: string;
    search?: string;
    page?: string;
    limit?: string;
  };

  if (workspaceId) {
    await assertWorkspaceAccess(workspaceId, userId);
  }

  const parsedPage = page ? parseInt(page, 10) : 1;
  const parsedLimit = limit ? parseInt(limit, 10) : 50;

  const result = await savedImageService.listSavedImages({
    userId,
    workspaceId: workspaceId || undefined,
    search: search || undefined,
    page: isNaN(parsedPage) ? 1 : parsedPage,
    limit: isNaN(parsedLimit) ? 50 : Math.min(parsedLimit, 100),
  });

  res.json({
    success: true,
    images: result.images,
    totalCount: result.totalCount,
    hasMore: result.hasMore,
  });
});

/**
 * DELETE /api/saved-images/:id
 * Delete a saved image from user library and Cloudinary
 */
export const deleteSavedImageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    throw ApiError.unauthorized("Authentication required");
  }

  const { id } = req.params;
  await savedImageService.deleteSavedImage(id, userId);

  res.json({
    success: true,
    message: "Image removed from library",
  });
});

/**
 * GET /api/saved-images/:id
 * Get a single saved image by ID
 */
export const getSavedImageByIdHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.userId;
  if (!userId) {
    throw ApiError.unauthorized("Authentication required");
  }

  const { id } = req.params;
  const image = await savedImageService.getSavedImageById(id, userId);

  res.json({
    success: true,
    image,
  });
});
