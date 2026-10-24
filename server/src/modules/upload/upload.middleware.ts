import multer from "multer";
import { ApiError } from "../../utils/ApiError";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8MB
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20MB

const BLOCKED_FILE_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".sh",
  ".vbs",
  ".ps1",
  ".com",
  ".scr",
  ".msi",
  ".dll",
  ".jar",
]);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(ApiError.badRequest(`Unsupported image type: ${file.mimetype}`));
      return;
    }
    cb(null, true);
  },
});

export const fileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = "." + (file.originalname.split(".").pop() || "").toLowerCase();
    if (BLOCKED_FILE_EXTENSIONS.has(ext)) {
      cb(ApiError.badRequest(`File type '${ext}' is not permitted for security reasons`));
      return;
    }
    cb(null, true);
  },
});
