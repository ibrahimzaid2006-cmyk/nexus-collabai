import { Types } from "mongoose";
import { SavedImage, ISavedImage, WorkspaceMember } from "../../models";
import { cloudinary } from "../../config/cloudinary";
import { logger } from "../../config/logger";
import { ApiError } from "../../utils/ApiError";

export interface SaveImageParams {
  userId: string;
  workspaceId?: string | null;
  imageUrl: string;
  prompt: string;
  title?: string;
  source?: "generator" | "chat" | "upload";
  dimensions?: { width: number; height: number };
  format?: string;
  size?: number;
}

/**
 * Saves an AI-generated image to the user's permanent library.
 * Persists remote or base64 images to Cloudinary for permanent storage,
 * and creates a MongoDB record with full metadata.
 */
export async function saveImage(params: SaveImageParams): Promise<{
  savedImage: ISavedImage;
  alreadySaved: boolean;
}> {
  const {
    userId,
    workspaceId,
    imageUrl,
    prompt,
    title,
    source = "generator",
    dimensions,
    format,
  } = params;

  const cleanPrompt = prompt?.trim() || "AI Generated Image";
  const cleanTitle =
    title?.trim() ||
    (cleanPrompt.length > 50 ? `${cleanPrompt.slice(0, 47)}...` : cleanPrompt);

  // 1. Prevent accidental duplicate saves: check if this user already saved this URL
  const existing = await SavedImage.findOne({
    userId: new Types.ObjectId(userId),
    url: imageUrl,
  });

  if (existing) {
    logger.info({ imageId: existing._id }, "Image already saved in user library");
    return { savedImage: existing, alreadySaved: true };
  }

  let finalUrl = imageUrl;
  let publicId: string | undefined = undefined;
  let finalFormat = format || "png";
  let finalWidth = dimensions?.width || 768;
  let finalHeight = dimensions?.height || 768;
  let fileSize = params.size || 0;

  // 2. Persist to Cloudinary if it's a data URI or external URL
  try {
    const isCloudinaryAlready = imageUrl.includes("res.cloudinary.com");
    if (!isCloudinaryAlready) {
      const uploadRes = await cloudinary.uploader.upload(imageUrl, {
        folder: "nexus-collabai-generated",
        resource_type: "image",
      });

      if (uploadRes?.secure_url) {
        finalUrl = uploadRes.secure_url;
        publicId = uploadRes.public_id;
        finalFormat = uploadRes.format || finalFormat;
        finalWidth = uploadRes.width || finalWidth;
        finalHeight = uploadRes.height || finalHeight;
        fileSize = uploadRes.bytes || 0;
      }
    }
  } catch (cloudErr: any) {
    logger.warn(
      { err: cloudErr?.message },
      "Could not upload image to Cloudinary; falling back to original URL"
    );
    // If it's a base64 data URI and format is present in header:
    if (imageUrl.startsWith("data:image/")) {
      const mime = imageUrl.slice(11, imageUrl.indexOf(";"));
      if (mime) finalFormat = mime;
    }
  }

  // 3. Persist record to MongoDB
  const savedDoc = await SavedImage.create({
    userId: new Types.ObjectId(userId),
    workspaceId: workspaceId ? new Types.ObjectId(workspaceId) : null,
    title: cleanTitle,
    prompt: cleanPrompt,
    url: finalUrl,
    publicId: publicId || null,
    format: finalFormat,
    dimensions: {
      width: finalWidth,
      height: finalHeight,
    },
    size: fileSize,
    source,
  });

  return { savedImage: savedDoc, alreadySaved: false };
}

/**
 * Lists saved images for a user or workspace with optional search filtering
 */
export async function listSavedImages(params: {
  userId: string;
  workspaceId?: string | null;
  search?: string;
  limit?: number;
  page?: number;
}) {
  const { userId, workspaceId, search, limit = 50, page = 1 } = params;

  const query: any = {};

  if (workspaceId) {
    if (!Types.ObjectId.isValid(workspaceId)) {
      throw ApiError.badRequest("Invalid workspace ID");
    }
    // Include this workspace's images plus the current user's own global (workspaceId: null) images
    // (e.g., images saved directly from /tools without a workspaceId route param).
    query.$and = [
      {
        $or: [
          { workspaceId: new Types.ObjectId(workspaceId) },
          { userId: new Types.ObjectId(userId), workspaceId: null },
        ],
      },
    ];
  } else {
    query.userId = new Types.ObjectId(userId);
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
    const searchRegex = new RegExp(escaped, "i");
    if (query.$and) {
      query.$and.push({ $or: [{ prompt: searchRegex }, { title: searchRegex }] });
    } else {
      query.$or = [{ prompt: searchRegex }, { title: searchRegex }];
    }
  }

  const skip = (Math.max(1, page) - 1) * limit;

  const [images, totalCount] = await Promise.all([
    SavedImage.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SavedImage.countDocuments(query),
  ]);

  return {
    images,
    totalCount,
    hasMore: skip + images.length < totalCount,
  };
}

/**
 * Deletes a saved image from the user's library and Cloudinary
 */
export async function deleteSavedImage(imageId: string, userId: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(imageId)) {
    throw ApiError.badRequest("Invalid image ID");
  }
  const image = await SavedImage.findById(imageId);
  if (!image) {
    throw ApiError.notFound("Saved image not found");
  }

  // Verify ownership or workspace admin access
  const isOwner = image.userId.toString() === userId;
  if (!isOwner && image.workspaceId) {
    const membership = await WorkspaceMember.findOne({
      workspaceId: image.workspaceId,
      userId,
    });
    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      throw ApiError.forbidden("You do not have permission to delete this image");
    }
  } else if (!isOwner) {
    throw ApiError.forbidden("You do not have permission to delete this image");
  }

  // Delete from Cloudinary if stored there
  if (image.publicId) {
    try {
      await cloudinary.uploader.destroy(image.publicId);
    } catch (err: any) {
      logger.warn({ err: err?.message, publicId: image.publicId }, "Could not destroy Cloudinary asset");
    }
  }

  await SavedImage.findByIdAndDelete(imageId);
  return true;
}

/**
 * Gets a single saved image by ID
 */
export async function getSavedImageById(imageId: string, userId: string) {
  if (!Types.ObjectId.isValid(imageId)) {
    throw ApiError.badRequest("Invalid image ID");
  }
  const image = await SavedImage.findById(imageId).lean();
  if (!image) throw ApiError.notFound("Saved image not found");

  if (image.userId.toString() !== userId) {
    if (image.workspaceId) {
      const membership = await WorkspaceMember.findOne({
        workspaceId: image.workspaceId,
        userId,
      });
      if (!membership) {
        throw ApiError.forbidden("Access denied to this image");
      }
    } else {
      throw ApiError.forbidden("Access denied to this image");
    }
  }

  return image;
}
