import { Router } from "express";
import {
  cancelCheckoutSession,
  createBookingCheckoutSession,
  getCheckoutSession,
  stripeWebhook,
} from "../controllers/stripeController.js";
import {
  bookingCheckoutSessionRules,
  cancelCheckoutSessionRules,
  stripeSessionIdParam,
  validate,
} from "../utils/validators.js";

const router = Router();

router.post("/create-checkout-session", validate(bookingCheckoutSessionRules), createBookingCheckoutSession);
router.get("/session/:sessionId", validate(stripeSessionIdParam), getCheckoutSession);
router.post("/cancel-checkout-session", validate(cancelCheckoutSessionRules), cancelCheckoutSession);

export default router;

export const stripeWebhookRouter = Router();
stripeWebhookRouter.post("/", stripeWebhook);
