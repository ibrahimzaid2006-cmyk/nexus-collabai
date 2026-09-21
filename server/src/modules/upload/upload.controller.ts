import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { Attachment } from "../../models";
import { uploadImageBuffer, uploadFileBuffer } from "./upload.service";

export const uploadImageHandler = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) throw ApiError.badRequest("No image file provided (field name: image)");

  const { url, publicId } = await uploadImageBuffer(file.buffer);

  const attachment = await Attachment.create({
    userId: req.userId,
    chatId: (req.body as { chatId?: string }).chatId ?? null,
    messageId: null,
    url,
    publicId,
    mimeType: file.mimetype,
    size: file.size,
  });

  res.status(201).json({ attachment });
});

export const uploadFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) throw ApiError.badRequest("No file provided (field name: file)");

  const { url, publicId } = await uploadFileBuffer(file.buffer);

  const attachment = await Attachment.create({
    userId: req.userId,
    chatId: (req.body as { chatId?: string }).chatId ?? null,
    messageId: null,
    url,
    publicId,
    mimeType: file.mimetype,
    size: file.size,
  });

  res.status(201).json({ attachment });
});
