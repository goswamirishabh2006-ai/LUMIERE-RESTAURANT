import { Router } from "express";
import {
  createContactMessage,
  deleteContactMessage,
  getContactMessages,
  updateContactStatus,
} from "../controllers/contactController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import { contactRules, contactStatusRules, mongoIdParam, validate } from "../utils/validators.js";

const router = Router();

router.post("/", validate(contactRules), createContactMessage);
router.get("/", protect, requireAdmin, getContactMessages);
router.put("/:id/status", protect, requireAdmin, validate(contactStatusRules), updateContactStatus);
router.delete("/:id", protect, requireAdmin, validate(mongoIdParam), deleteContactMessage);

export default router;
