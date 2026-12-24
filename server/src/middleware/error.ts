import { NextFunction, Request, Response } from "express";
import multer from "multer";
import { ApiError } from "../utils/ApiError";
import { logger } from "../config/logger";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ApiError) {
    if (err.statusCode >= 500) logger.error({ err }, "Unhandled API error");
    res.status(err.statusCode).json({ message: err.message, details: err.details });
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ message: "File exceeds the maximum allowed upload size." });
      return;
    }
    res.status(400).json({ message: err.message || "Invalid file upload." });
    return;
  }

  logger.error({ err }, "Unexpected error");
  res.status(500).json({ message: "Something went wrong" });
}
