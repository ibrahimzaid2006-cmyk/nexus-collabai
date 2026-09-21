import { Router } from "express";
import { getContext, updateContext, addSharedFile, removeSharedFile } from "./context.controller";

const router = Router({ mergeParams: true });

router.get("/", getContext);
router.patch("/", updateContext);
router.post("/files", addSharedFile);
router.delete("/files/:fileId", removeSharedFile);

export default router;
