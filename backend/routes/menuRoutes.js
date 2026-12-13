import { Router } from "express";
import {
  createMenuItem,
  deleteMenuItem,
  getByCategory,
  getFeatured,
  getMenu,
  getMenuItem,
  getPopular,
  updateMenuItem,
} from "../controllers/menuController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import { optionalAuth, protect } from "../middleware/authMiddleware.js";
import { coerceMenuFields, uploadMenuImage } from "../middleware/uploadMiddleware.js";
import { menuRules, menuUpdateRules, mongoIdParam, validate } from "../utils/validators.js";

const router = Router();

router.get("/", optionalAuth, getMenu);
router.get("/featured", optionalAuth, getFeatured);
router.get("/popular", optionalAuth, getPopular);
router.get("/category/:category", optionalAuth, getByCategory);
router.get("/:id", optionalAuth, getMenuItem);
router.post("/", protect, requireAdmin, uploadMenuImage, coerceMenuFields, validate(menuRules), createMenuItem);
router.put(
  "/:id",
  protect,
  requireAdmin,
  uploadMenuImage,
  coerceMenuFields,
  validate(mongoIdParam),
  validate(menuUpdateRules),
  updateMenuItem
);
router.delete("/:id", protect, requireAdmin, validate(mongoIdParam), deleteMenuItem);

export default router;
