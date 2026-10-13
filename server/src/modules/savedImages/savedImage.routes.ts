import { Router } from "express";
import { requireAuth } from "../../middleware/auth";
import { validate } from "../../utils/validate";
import {
  saveImageHandler,
  saveImageSchema,
  listSavedImagesHandler,
  listSavedImagesSchema,
  deleteSavedImageHandler,
  getSavedImageByIdHandler,
} from "./savedImage.controller";

const router = Router();

router.use(requireAuth);

router.post("/", validate(saveImageSchema), saveImageHandler);
router.get("/", validate(listSavedImagesSchema), listSavedImagesHandler);
router.get("/:id", getSavedImageByIdHandler);
router.delete("/:id", deleteSavedImageHandler);

export default router;

