import { Router } from "express";
import multer from "multer";
import { requireAuth } from "../middleware/auth";
import {
  parseLeads,
  scheduleBatch,
  listScheduled,
  listSent,
} from "../controllers/emailController";

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

router.use(requireAuth);

router.post("/parse-leads", upload.single("file"), parseLeads);
router.post("/schedule", scheduleBatch);
router.get("/scheduled", listScheduled);
router.get("/sent", listSent);

export default router;
