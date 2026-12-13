import { Router } from "express";
import { cancelOrder, createOrder, getMyOrders, getOrder, trackOrder } from "../controllers/orderController.js";
import { optionalAuth, protect } from "../middleware/authMiddleware.js";
import { mongoIdParam, orderRules, validate } from "../utils/validators.js";

const router = Router();

router.post("/", optionalAuth, validate(orderRules), createOrder);
router.get("/my-orders", protect, getMyOrders);
router.get("/track", optionalAuth, trackOrder);
router.put("/:id/cancel", optionalAuth, validate(mongoIdParam), cancelOrder);
router.get("/:id", optionalAuth, validate(mongoIdParam), getOrder);

export default router;
