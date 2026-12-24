import { Request, Response } from "express";
import { Types } from "mongoose";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/ApiError";
import { Attachment } from "../../models";
import { uploadImageBuffer, uploadFileBuffer } from "./upload.service";
import { extractDocumentContent } from "./documentExtractor";
import { chunkDocument, IDocumentChunk } from "../ai/context/documentRetrieval";

function normalizeFilename(raw: string): string {
  try {
    const decoded = Buffer.from(raw, "latin1").toString("utf8");
    if (!decoded.includes("\uFFFD") && decoded !== raw) {
      return decoded;
    }
  } catch {
    // Fall back to raw filename
  }
  return raw;
}

function parseOptionalChatId(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  if (!Types.ObjectId.isValid(raw)) {
    throw ApiError.badRequest("Invalid chatId");
  }
  return raw;
}

export const uploadImageHandler = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) throw ApiError.badRequest("No image file provided (field name: image)");
  const chatId = parseOptionalChatId((req.body as { chatId?: string }).chatId);
  const originalName = normalizeFilename(file.originalname);

  const { url, publicId } = await uploadImageBuffer(file.buffer, "nexus-collabai", file.mimetype);

  const attachment = await Attachment.create({
    userId: req.userId,
    chatId,
    messageId: null,
    name: originalName,
    url,
    publicId,
    mimeType: file.mimetype,
    size: file.size,
    status: "processed",
  });

  res.status(201).json({ attachment });
});

export const uploadFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const file = req.file;
  if (!file) throw ApiError.badRequest("No file provided (field name: file)");
  const chatId = parseOptionalChatId((req.body as { chatId?: string }).chatId);
  const originalName = normalizeFilename(file.originalname);

  const isImage = file.mimetype.startsWith("image/");
  let url: string;
  let publicId: string;
  let extractedText: string | undefined;
  let chunks: IDocumentChunk[] | undefined;
  let status: "processed" | "scanned_or_empty" | "error" = "processed";

  if (isImage) {
    const uploadRes = await uploadImageBuffer(file.buffer, "nexus-collabai", file.mimetype);
    url = uploadRes.url;
    publicId = uploadRes.publicId;
  } else {
    // Extract document contents and metadata
    const extraction = await extractDocumentContent(file.buffer, originalName, file.mimetype);
    extractedText = extraction.text;
    status = extraction.status;
    if (extractedText && status === "processed") {
      chunks = chunkDocument(extractedText, originalName, file.mimetype);
    }

    const uploadRes = await uploadFileBuffer(file.buffer, "nexus-collabai-files", file.mimetype);
    url = uploadRes.url;
    publicId = uploadRes.publicId;
  }

  const attachment = await Attachment.create({
    userId: req.userId,
    chatId,
    messageId: null,
    name: originalName,
    url,
    publicId,
    mimeType: file.mimetype,
    size: file.size,
    extractedText,
    chunks,
    status,
  });

  res.status(201).json({ attachment });
});

export const uploadMultipleFilesHandler = asyncHandler(async (req: Request, res: Response) => {
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files || files.length === 0) {
    throw ApiError.badRequest("No files provided (field name: files)");
  }
  const chatId = parseOptionalChatId((req.body as { chatId?: string }).chatId);

  const attachments = await Promise.all(
    files.map(async (file) => {
      const originalName = normalizeFilename(file.originalname);
      const isImage = file.mimetype.startsWith("image/");
      let url: string;
      let publicId: string;
      let extractedText: string | undefined;
      let chunks: IDocumentChunk[] | undefined;
      let status: "processed" | "scanned_or_empty" | "error" = "processed";

      if (isImage) {
        const uploadRes = await uploadImageBuffer(file.buffer, "nexus-collabai", file.mimetype);
        url = uploadRes.url;
        publicId = uploadRes.publicId;
      } else {
        const extraction = await extractDocumentContent(file.buffer, originalName, file.mimetype);
        extractedText = extraction.text;
        status = extraction.status;
        if (extractedText && status === "processed") {
          chunks = chunkDocument(extractedText, originalName, file.mimetype);
        }

        const uploadRes = await uploadFileBuffer(file.buffer, "nexus-collabai-files", file.mimetype);
        url = uploadRes.url;
        publicId = uploadRes.publicId;
      }

      const attachment = await Attachment.create({
        userId: req.userId,
        chatId,
        messageId: null,
        name: originalName,
        url,
        publicId,
        mimeType: file.mimetype,
        size: file.size,
        extractedText,
        chunks,
        status,
      });

      return attachment;
    })
  );

  res.status(201).json({ attachments });
});
