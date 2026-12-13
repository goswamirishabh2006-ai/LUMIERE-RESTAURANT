import { Router } from "express";
import { createOrderCheckoutSession, getMyPayments } from "../controllers/stripeController.js";
import { optionalAuth, protect } from "../middleware/authMiddleware.js";
import { createPaymentOrderRules, validate } from "../utils/validators.js";

const router = Router();

router.post("/create-order", optionalAuth, validate(createPaymentOrderRules), createOrderCheckoutSession);
router.get("/my-payments", protect, getMyPayments);

export default router;
