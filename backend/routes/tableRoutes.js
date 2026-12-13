import { Router } from "express";
import { getPublicTables } from "../controllers/tableController.js";

const router = Router();
router.get("/", getPublicTables);

export default router;
