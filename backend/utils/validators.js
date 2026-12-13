import { body, param } from "express-validator";
import { validationResult } from "express-validator";
import { CONTACT_STATUSES, MENU_CATEGORIES, ORDER_STATUSES, ORDER_TYPES, PAYMENT_METHODS, RESERVATION_STATUSES } from "./constants.js";
import { isValidPhone } from "./phone.js";

export function validate(rules) {
  return async (req, res, next) => {
    await Promise.all(rules.map((rule) => rule.run(req)));
    const result = validationResult(req);
    if (result.isEmpty()) return next();
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: result.array().map((error) => ({ field: error.path, message: error.msg })),
    });
  };
}

const emailRule = (field) => body(field).trim().toLowerCase().isEmail().withMessage("Enter a valid email address");

const phoneRule = (field) =>
  body(field)
    .trim()
    .custom((value) => isValidPhone(value))
    .withMessage("Enter a phone number with 10 to 15 digits");

const passwordRule = body("password")
  .isString()
  .isLength({ min: 8, max: 72 })
  .withMessage("Password must be 8 to 72 characters")
  .matches(/[A-Za-z]/)
  .withMessage("Password must include a letter")
  .matches(/[0-9]/)
  .withMessage("Password must include a number");

export const loginRules = [emailRule("email"), body("password").isString().notEmpty().withMessage("Enter your password")];

export const registerRules = [
  body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Enter your name"),
  emailRule("email"),
  phoneRule("phone"),
  passwordRule,
];

export const passwordChangeRules = [
  body("currentPassword").isString().notEmpty().withMessage("Enter your current password"),
  body("newPassword")
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage("Password must be 8 to 72 characters")
    .matches(/[A-Za-z]/)
    .withMessage("Password must include a letter")
    .matches(/[0-9]/)
    .withMessage("Password must include a number"),
];

export const profileRules = [
  body("name").optional().trim().isLength({ min: 2, max: 80 }).withMessage("Enter your name"),
  body("email").optional().trim().toLowerCase().isEmail().withMessage("Enter a valid email address"),
  body("phone").optional().trim().custom((value) => isValidPhone(value)).withMessage("Enter a phone number with 10 to 15 digits"),
];

const menuFieldRules = [
  body("name").trim().isLength({ min: 2, max: 120 }).withMessage("Enter the dish name"),
  body("description").trim().isLength({ min: 10, max: 2000 }).withMessage("Enter a description of at least 10 characters"),
  body("summary").optional().isString().isLength({ max: 300 }).withMessage("Keep the menu summary under 300 characters"),
  body("alt").optional().isString().isLength({ max: 300 }).withMessage("Keep image text under 300 characters"),
  body("notes").optional().isArray({ max: 10 }).withMessage("Add no more than 10 menu notes"),
  body("notes.*").optional().isString().trim().isLength({ max: 60 }).withMessage("Keep each menu note under 60 characters"),
  body("price").isFloat({ min: 0, max: 100000 }).withMessage("Enter a valid price in rupees"),
  body("category").trim().toLowerCase().isLength({ min: 2, max: 40 }).withMessage("Choose a valid menu category"),
  body("image").optional({ values: "falsy" }).isString().isLength({ max: 500 }),
  body("isAvailable").optional().isBoolean().withMessage("Availability must be true or false"),
  body("isFeatured").optional().isBoolean().withMessage("Featured must be true or false"),
  body("isPopular").optional().isBoolean().withMessage("Popular must be true or false"),
];

export const menuRules = menuFieldRules;

export const menuUpdateRules = [
  body("name").optional().trim().isLength({ min: 2, max: 120 }).withMessage("Enter the dish name"),
  body("description").optional().trim().isLength({ min: 10, max: 2000 }).withMessage("Enter a description of at least 10 characters"),
  body("summary").optional().isString().isLength({ max: 300 }).withMessage("Keep the menu summary under 300 characters"),
  body("alt").optional().isString().isLength({ max: 300 }).withMessage("Keep image text under 300 characters"),
  body("notes").optional().isArray({ max: 10 }).withMessage("Add no more than 10 menu notes"),
  body("notes.*").optional().isString().trim().isLength({ max: 60 }).withMessage("Keep each menu note under 60 characters"),
  body("price").optional().isFloat({ min: 0, max: 100000 }).withMessage("Enter a valid price in rupees"),
  body("category").optional().trim().toLowerCase().isLength({ min: 2, max: 40 }).withMessage("Choose a valid menu category"),
  body("image").optional({ values: "falsy" }).isString().isLength({ max: 500 }),
  body("isAvailable").optional().isBoolean().withMessage("Availability must be true or false"),
  body("isFeatured").optional().isBoolean().withMessage("Featured must be true or false"),
  body("isPopular").optional().isBoolean().withMessage("Popular must be true or false"),
];

export const reservationRules = [
  body("customerName").optional(),
  body("name").optional(),
  body("email").trim().toLowerCase().isEmail().withMessage("Enter a valid email address"),
  body("phone").trim().custom((value) => isValidPhone(value)).withMessage("Enter a phone number with 10 to 15 digits"),
  body("reservationDate").optional(),
  body("date").optional(),
  body("reservationTime").optional(),
  body("time").optional(),
  body("numberOfGuests").optional(),
  body("guests").optional(),
  body("specialRequests").optional().isString().isLength({ max: 400 }).withMessage("Keep special requests under 400 characters"),
  body("notes").optional().isString().isLength({ max: 400 }).withMessage("Keep special requests under 400 characters"),
];

export const reservationCheckoutRules = [
  ...reservationRules,
  body("tableId").optional().isMongoId().withMessage("Invalid table id"),
  body("tableTypeId").optional().isString().trim().matches(/^[a-z0-9][a-z0-9_-]{1,39}$/).withMessage("Choose a valid table type"),
];

export const bookingCheckoutSessionRules = [
  body("bookingId").isMongoId().withMessage("Invalid booking id"),
  body("paymentToken").isHexadecimal().isLength({ min: 64, max: 64 }).withMessage("Invalid booking payment authorization"),
];

export const cancelCheckoutSessionRules = [
  body("paymentId").isMongoId().withMessage("Invalid payment id"),
  body("cancelToken").isHexadecimal().isLength({ min: 64, max: 64 }).withMessage("Invalid checkout cancellation token"),
];

export const stripeSessionIdParam = [
  param("sessionId").matches(/^cs_test_[A-Za-z0-9_]+$/).withMessage("Invalid Stripe Test Checkout Session id"),
];

export const reservationStatusRules = [
  param("id").isMongoId().withMessage("Invalid reservation id"),
  body("status").isIn(RESERVATION_STATUSES).withMessage("Choose a valid reservation status"),
  body("statusReason").optional().isString().isLength({ max: 300 }).withMessage("Keep reason under 300 characters"),
];

export const orderRules = [
  body("customerName").trim().isLength({ min: 2, max: 80 }).withMessage("Enter the name for the order"),
  phoneRule("phone"),
  body("orderType").isIn(ORDER_TYPES).withMessage("Choose Dine In, Takeaway, or Delivery"),
  body("paymentMethod").isIn(PAYMENT_METHODS).withMessage("Choose a valid payment method"),
  body("deliveryAddress").optional().isString().isLength({ max: 300 }),
  body("items").isArray({ min: 1, max: 30 }).withMessage("Add between 1 and 30 items"),
  body("items.*.menuItemId").optional().isMongoId(),
  body("items.*.menuItem").optional().isMongoId(),
  body("items.*.quantity").isInt({ min: 1, max: 20 }).withMessage("Quantity must be from 1 to 20"),
];

export const createPaymentOrderRules = [
  body("orderId").optional().isMongoId().withMessage("Invalid order id"),
  body("customerName").optional().trim().isLength({ min: 2, max: 80 }),
  body("email").optional().trim().isEmail().withMessage("Enter a valid email address"),
  body("phone").optional().trim().custom((value) => isValidPhone(value)).withMessage("Enter a phone number with 10 to 15 digits"),
  body("orderType").optional().isIn(ORDER_TYPES),
  body("deliveryAddress").optional().isString().isLength({ max: 300 }),
  body("items").optional().isArray({ min: 1, max: 30 }),
  body("items.*.quantity").optional().isInt({ min: 1, max: 20 }),
];

export const contactRules = [
  body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Enter your name"),
  emailRule("email"),
  body("subject").trim().isLength({ min: 3, max: 120 }).withMessage("Add a short subject"),
  body("message").trim().isLength({ min: 10, max: 800 }).withMessage("Write a message between 10 and 800 characters"),
];

export const contactStatusRules = [
  param("id").isMongoId().withMessage("Invalid message id"),
  body("status").isIn(CONTACT_STATUSES).withMessage("Choose a valid message status"),
];

export const newsletterRules = [emailRule("email")];

export const reviewRules = [
  body("rating").isInt({ min: 1, max: 5 }).withMessage("Rating must be a whole number from 1 to 5"),
  body("review").trim().isLength({ min: 10, max: 800 }).withMessage("Write a review between 10 and 800 characters"),
];

export const orderStatusRules = [
  param("id").isMongoId().withMessage("Invalid order id"),
  body("orderStatus").isIn(ORDER_STATUSES).withMessage("Choose a valid order status"),
];

export const manualPaymentRules = [
  param("id").isMongoId().withMessage("Invalid order id"),
  body("paymentStatus").isIn(["Paid", "Failed"]).withMessage("Choose Paid or Failed"),
];

export const siteContentUpdateRules = [
  body("restaurant").isObject({ strict: true }).withMessage("Restaurant content must be an object"),
  body("galleryImages").isArray({ max: 60 }).withMessage("Gallery must contain at most 60 items"),
  body("testimonials").isArray({ max: 60 }).withMessage("Testimonials must contain at most 60 items"),
  body("categories").isArray({ min: MENU_CATEGORIES.length, max: MENU_CATEGORIES.length }).withMessage("Provide all menu categories"),
  body("photographyNote").isString().isLength({ max: 1000 }).withMessage("Photography note is too long"),
];

export const refundRules = [
  param("id").isMongoId().withMessage("Invalid payment id"),
  body("amount").optional().matches(/^\d+(\.\d{1,2})?$/).withMessage("Enter a refund amount in rupees with up to 2 decimal places"),
];

export const categoryRules = [
  body("label").trim().isLength({ min: 2, max: 80 }).withMessage("Enter category label"),
  body("slug").optional().trim().isLength({ min: 2, max: 40 }).withMessage("Enter category slug"),
  body("description").optional().isString().isLength({ max: 300 }),
  body("displayOrder").optional().isInt({ min: 0, max: 1000 }),
  body("isActive").optional().isBoolean(),
];

export const tableRules = [
  body("tableCode").trim().isLength({ min: 1, max: 20 }).withMessage("Enter a table code"),
  body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Enter a table name"),
  body("capacity").isInt({ min: 1, max: 12 }).withMessage("Capacity must be from 1 to 12"),
  body("price").isFloat({ min: 1, max: 1000000 }).withMessage("Enter a positive booking tariff"),
  body("zone").optional().trim().isLength({ max: 60 }),
  body("description").optional().isString().isLength({ max: 300 }),
  body("isActive").optional().isBoolean(),
];

export const tableUpdateRules = [
  param("id").isMongoId().withMessage("Invalid table id"),
  body("tableCode").optional().trim().isLength({ min: 1, max: 20 }),
  body("name").optional().trim().isLength({ min: 2, max: 80 }),
  body("capacity").optional().isInt({ min: 1, max: 12 }),
  body("price").optional().isFloat({ min: 1, max: 1000000 }),
  body("zone").optional().trim().isLength({ max: 60 }),
  body("description").optional().isString().isLength({ max: 300 }),
  body("isActive").optional().isBoolean(),
];

export const offerRules = [
  body("title").trim().isLength({ min: 3, max: 120 }).withMessage("Enter offer title"),
  body("subtitle").optional().isString().isLength({ max: 200 }),
  body("description").trim().isLength({ min: 10, max: 800 }).withMessage("Enter offer description"),
  body("code").optional({ values: "falsy" }).trim().isLength({ min: 3, max: 30 }),
  body("discountType").optional().isIn(["percent", "flat", "experience"]),
  body("discountValue").optional().isFloat({ min: 0, max: 100000 }),
  body("minOrderAmount").optional().isFloat({ min: 0, max: 100000 }),
  body("maxDiscount").optional().isFloat({ min: 0, max: 100000 }),
  body("badge").optional().isString().isLength({ max: 50 }),
  body("isActive").optional().isBoolean(),
];

export const adminUserUpdateRules = [
  param("id").isMongoId().withMessage("Invalid user id"),
  body("name").optional().trim().isLength({ min: 2, max: 80 }).withMessage("Enter customer name"),
  body("phone").optional().trim().custom((value) => isValidPhone(value)).withMessage("Enter a phone number with 10 to 15 digits"),
  body("notes").optional().isString().isLength({ max: 300 }),
  body("isActive").optional().isBoolean(),
];

export const mongoIdParam = [param("id").isMongoId().withMessage("Invalid id")];
