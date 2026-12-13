import { Router } from "express";
import { createReview, getApprovedReviews, getMyReviews, getReviews } from "../controllers/reviewController.js";
import { optionalAuth, protect } from "../middleware/authMiddleware.js";
import { reviewRules, validate } from "../utils/validators.js";

const router = Router();

router.post("/", protect, validate(reviewRules), createReview);
router.get("/approved", getApprovedReviews);
router.get("/my-reviews", protect, getMyReviews);
router.get("/", optionalAuth, getReviews);

export default router;
