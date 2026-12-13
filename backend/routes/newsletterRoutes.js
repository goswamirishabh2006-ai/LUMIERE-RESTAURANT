import { Router } from "express";
import { subscribe } from "../controllers/newsletterController.js";
import { newsletterRules, validate } from "../utils/validators.js";

const router = Router();

router.post("/subscribe", validate(newsletterRules), subscribe);

export default router;
