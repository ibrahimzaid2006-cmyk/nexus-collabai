import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { imageUpload, fileUpload } from "./upload.middleware";
import { uploadImageHandler, uploadFileHandler } from "./upload.controller";

const router = Router();
router.use(requireAuth);

router.post("/image", imageUpload.single("image"), uploadImageHandler);
router.post("/file", fileUpload.single("file"), uploadFileHandler);

export default router;
