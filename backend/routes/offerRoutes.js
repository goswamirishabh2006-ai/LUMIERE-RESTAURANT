import { Router } from "express";
import { getPublicOffers, validateOfferCode } from "../controllers/offerController.js";

const router = Router();
router.get("/", getPublicOffers);
router.post("/validate", validateOfferCode);

export default router;
