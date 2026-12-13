import { Settings } from "../models/Settings.js";
import { SiteContent } from "../models/SiteContent.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const getPublicSettings = asyncHandler(async (_req, res) => {
  const settings = await Settings.findOne({ key: "primary" }).lean();
  if (!settings) throw new AppError("Restaurant settings have not been seeded", 503);
  sendSuccess(res, "Settings", { settings });
});

export const getAdminSettings = asyncHandler(async (_req, res) => {
  const settings = await Settings.findOne({ key: "primary" }).lean();
  if (!settings) throw new AppError("Restaurant settings have not been seeded", 503);
  sendSuccess(res, "Settings", { settings });
});

export const updateAdminSettings = asyncHandler(async (req, res) => {
  const updates = {};
  const textFields = [
    "restaurantName",
    "tagline",
    "phoneDisplay",
    "email",
    "hoursNote",
    "openingTime",
    "closingTime",
    "announcement",
  ];
  for (const field of textFields) {
    if (req.body[field] !== undefined) updates[field] = String(req.body[field]).trim();
  }
  if (updates.email) updates.email = updates.email.toLowerCase();
  if (Array.isArray(req.body.addressLines)) {
    updates.addressLines = req.body.addressLines.map((line) => String(line).trim()).filter(Boolean);
  }
  for (const numField of ["slotIntervalMinutes", "taxPercent", "deliveryFee", "freeDeliveryThreshold"]) {
    if (req.body[numField] !== undefined) updates[numField] = Number(req.body[numField]);
  }
  for (const boolField of ["acceptReservations", "acceptOnlineOrders"]) {
    if (req.body[boolField] !== undefined) updates[boolField] = Boolean(req.body[boolField]);
  }

  const settings = await Settings.findOneAndUpdate(
    { key: "primary" },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!settings) throw new AppError("Restaurant settings have not been seeded", 503);

  const siteSync = {};
  if (updates.restaurantName) siteSync["restaurant.name"] = updates.restaurantName;
  if (updates.tagline) siteSync["restaurant.tagline"] = updates.tagline;
  if (updates.phoneDisplay) {
    siteSync["restaurant.phoneDisplay"] = updates.phoneDisplay;
    siteSync["restaurant.phoneHref"] = `tel:${updates.phoneDisplay.replace(/[^+\d]/g, "")}`;
  }
  if (updates.email) siteSync["restaurant.email"] = updates.email;
  if (updates.hoursNote) siteSync["restaurant.hoursNote"] = updates.hoursNote;
  if (updates.addressLines?.length) siteSync["restaurant.address.lines"] = updates.addressLines;

  if (Object.keys(siteSync).length) {
    await SiteContent.updateOne({ key: "primary" }, { $set: siteSync });
  }

  sendSuccess(res, "Restaurant settings updated", { settings });
});
