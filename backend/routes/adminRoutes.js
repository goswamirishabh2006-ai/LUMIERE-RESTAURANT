import { Router } from "express";
import {
  dashboard,
  listOrders,
  listPayments,
  listUsers,
  orderStatistics,
  recordCounterPayment,
  updateOrderStatus,
  updateUser,
} from "../controllers/adminController.js";
import { listSubscribers } from "../controllers/newsletterController.js";
import { refundPayment } from "../controllers/stripeController.js";
import { getAdminSiteContent, updateSiteContent } from "../controllers/siteContentController.js";
import { approveReview, deleteReview, getReviews, updateReviewStatus } from "../controllers/reviewController.js";
import { adminListCategories, createCategory, deleteCategory, updateCategory } from "../controllers/categoryController.js";
import { adminListTables, createTable, deleteTable, updateTable } from "../controllers/tableController.js";
import { adminListOffers, createOffer, deleteOffer, updateOffer } from "../controllers/offerController.js";
import { getAdminSettings, updateAdminSettings } from "../controllers/settingsController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  adminUserUpdateRules,
  categoryRules,
  manualPaymentRules,
  mongoIdParam,
  offerRules,
  orderStatusRules,
  refundRules,
  siteContentUpdateRules,
  tableRules,
  tableUpdateRules,
  validate,
} from "../utils/validators.js";

const router = Router();

router.use(protect, requireAdmin);

router.get("/dashboard", dashboard);
router.get("/settings", getAdminSettings);
router.put("/settings", updateAdminSettings);
router.get("/site-content", getAdminSiteContent);
router.put("/site-content", validate(siteContentUpdateRules), updateSiteContent);

router.get("/categories", adminListCategories);
router.post("/categories", validate(categoryRules), createCategory);
router.put("/categories/:id", validate(mongoIdParam), updateCategory);
router.delete("/categories/:id", validate(mongoIdParam), deleteCategory);

router.get("/tables", adminListTables);
router.post("/tables", validate(tableRules), createTable);
router.put("/tables/:id", validate(tableUpdateRules), updateTable);
router.delete("/tables/:id", validate(mongoIdParam), deleteTable);

router.get("/offers", adminListOffers);
router.post("/offers", validate(offerRules), createOffer);
router.put("/offers/:id", validate(mongoIdParam), updateOffer);
router.delete("/offers/:id", validate(mongoIdParam), deleteOffer);

router.get("/users", listUsers);
router.put("/users/:id", validate(adminUserUpdateRules), updateUser);
router.get("/orders/statistics", orderStatistics);
router.get("/orders", listOrders);
router.put("/orders/:id/status", validate(orderStatusRules), updateOrderStatus);
router.put("/orders/:id/payment-status", validate(manualPaymentRules), recordCounterPayment);
router.get("/payments", listPayments);
router.post("/payments/:id/refund", validate(refundRules), refundPayment);
router.get("/reviews", getReviews);
router.put("/reviews/:id/approve", validate(mongoIdParam), approveReview);
router.put("/reviews/:id/status", validate(mongoIdParam), updateReviewStatus);
router.delete("/reviews/:id", validate(mongoIdParam), deleteReview);
router.get("/newsletter", listSubscribers);

export default router;
