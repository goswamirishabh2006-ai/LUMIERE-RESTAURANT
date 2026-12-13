import { Router } from "express";
import {
  cancelReservation,
  checkTableAvailability,
  createReservation,
  createReservationCheckout,
  deleteReservation,
  getMyReservations,
  getReservationTableOptions,
  getReservation,
  getReservations,
  lookupReservation,
  updateReservationStatus,
} from "../controllers/reservationController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import { optionalAuth, protect } from "../middleware/authMiddleware.js";
import {
  mongoIdParam,
  reservationCheckoutRules,
  reservationStatusRules,
  validate,
} from "../utils/validators.js";

const router = Router();

router.get("/table-options", getReservationTableOptions);
router.get("/availability", checkTableAvailability);
router.get("/my-reservations", protect, getMyReservations);
router.get("/lookup", lookupReservation);
router.post("/", optionalAuth, validate(reservationCheckoutRules), createReservation);
router.post("/checkout", optionalAuth, validate(reservationCheckoutRules), createReservationCheckout);
router.put("/:id/cancel", optionalAuth, validate(mongoIdParam), cancelReservation);
router.get("/", protect, requireAdmin, getReservations);
router.get("/:id", protect, requireAdmin, validate(mongoIdParam), getReservation);
router.put("/:id/status", protect, requireAdmin, validate(reservationStatusRules), updateReservationStatus);
router.delete("/:id", protect, requireAdmin, validate(mongoIdParam), deleteReservation);

export default router;
