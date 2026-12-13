import { Router } from "express";
import {
  adminLogin,
  changePassword,
  getProfile,
  login,
  logout,
  register,
  updateProfile,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  loginRules,
  passwordChangeRules,
  profileRules,
  registerRules,
  validate,
} from "../utils/validators.js";

const router = Router();

router.post("/register", validate(registerRules), register);
router.post("/login", validate(loginRules), login);
router.post("/admin/login", validate(loginRules), adminLogin);
router.post("/logout", protect, logout);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, validate(profileRules), updateProfile);
router.put("/change-password", protect, validate(passwordChangeRules), changePassword);

export default router;
