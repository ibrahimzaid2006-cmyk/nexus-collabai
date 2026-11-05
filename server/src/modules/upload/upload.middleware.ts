import multer from "multer";
import { ApiError } from "../../utils/ApiError";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"]);
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB

const BLOCKED_FILE_EXTENSIONS = new Set([
  ".exe",
  ".bat",
  ".cmd",
  ".vbs",
  ".ps1",
  ".com",
  ".scr",
  ".msi",
  ".dll",
  ".jar",
  ".iso",
  ".bin",
]);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype) && !file.mimetype.startsWith("image/")) {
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

export const multiFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 10 },
  fileFilter: (_req, file, cb) => {
    const ext = "." + (file.originalname.split(".").pop() || "").toLowerCase();
    if (BLOCKED_FILE_EXTENSIONS.has(ext)) {
      cb(ApiError.badRequest(`File type '${ext}' is not permitted for security reasons`));
      return;
    }
    cb(null, true);
  },
});
