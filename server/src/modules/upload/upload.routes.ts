import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { imageUpload, fileUpload, multiFileUpload } from "./upload.middleware";
import {
  uploadImageHandler,
  uploadFileHandler,
  uploadMultipleFilesHandler,
} from "./upload.controller";

const router = Router();
router.use(requireAuth);

router.post("/image", imageUpload.single("image"), uploadImageHandler);
router.post("/file", fileUpload.single("file"), uploadFileHandler);
router.post("/files", multiFileUpload.array("files", 10), uploadMultipleFilesHandler);

export default router;
