import { Offer } from "../models/Offer.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { paiseToRupees, rupeesToPaise } from "../utils/money.js";

export function computeOfferDiscount(offer, subtotalRupees) {
  if (!offer || !offer.isActive) {
    throw new AppError("This offer code is not active", 400);
  }
  if (offer.validUntil && new Date(offer.validUntil) < new Date()) {
    throw new AppError("This offer has expired", 400);
  }
  if (offer.discountType === "experience") {
    throw new AppError("This privilege applies to dine-in table reservations, not online food checkout", 400);
  }
  if (subtotalRupees < (offer.minOrderAmount || 0)) {
    throw new AppError(`Minimum order amount of ₹${offer.minOrderAmount} is required for ${offer.code}`, 400);
  }
  const subtotalPaise = rupeesToPaise(subtotalRupees);
  let discountPaise = 0;
  if (offer.discountType === "percent") {
    discountPaise = Math.round((subtotalPaise * Number(offer.discountValue || 0)) / 100);
    if (offer.maxDiscount > 0) {
      discountPaise = Math.min(discountPaise, rupeesToPaise(offer.maxDiscount));
    }
  } else if (offer.discountType === "flat") {
    discountPaise = rupeesToPaise(offer.discountValue || 0);
  }
  discountPaise = Math.min(discountPaise, Math.max(0, subtotalPaise - 100));
  return paiseToRupees(discountPaise);
}

export const getPublicOffers = asyncHandler(async (_req, res) => {
  const now = new Date();
  const offers = await Offer.find({
    isActive: true,
    $or: [{ validUntil: { $exists: false } }, { validUntil: null }, { validUntil: { $gte: now } }],
  }).sort({ createdAt: -1 });
  sendSuccess(res, "Offers", { offers });
});

export const validateOfferCode = asyncHandler(async (req, res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);
  if (!code) throw new AppError("Enter a promo code", 400);

  const offer = await Offer.findOne({ code });
  if (!offer) throw new AppError("Promo code not found", 404);

  const discountAmount = computeOfferDiscount(offer, subtotal);
  sendSuccess(res, `Code ${offer.code} applied`, {
    offer,
    discountAmount,
  });
});

export const adminListOffers = asyncHandler(async (_req, res) => {
  const offers = await Offer.find().sort({ createdAt: -1 });
  sendSuccess(res, "Offers", { offers });
});

export const createOffer = asyncHandler(async (req, res) => {
  const code = req.body.code ? String(req.body.code).trim().toUpperCase() : undefined;
  if (code) {
    const existing = await Offer.findOne({ code });
    if (existing) throw new AppError("An offer with this promo code already exists", 409);
  }
  const offer = await Offer.create({
    title: String(req.body.title).trim(),
    subtitle: String(req.body.subtitle || "").trim(),
    description: String(req.body.description).trim(),
    ...(code ? { code } : {}),
    discountType: req.body.discountType || "percent",
    discountValue: Number(req.body.discountValue || 0),
    minOrderAmount: Number(req.body.minOrderAmount || 0),
    maxDiscount: Number(req.body.maxDiscount || 0),
    badge: String(req.body.badge || "").trim(),
    validUntil: req.body.validUntil ? new Date(req.body.validUntil) : undefined,
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
  });
  sendSuccess(res, "Offer created", { offer }, 201);
});

export const updateOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findById(req.params.id);
  if (!offer) throw new AppError("Offer not found", 404);

  if (req.body.code !== undefined) {
    const code = String(req.body.code).trim().toUpperCase();
    if (code) {
      const dup = await Offer.findOne({ code, _id: { $ne: offer._id } });
      if (dup) throw new AppError("Another offer already uses this code", 409);
      offer.code = code;
    } else {
      offer.code = undefined;
    }
  }
  for (const field of ["title", "subtitle", "description", "badge", "discountType"]) {
    if (req.body[field] !== undefined) offer[field] = String(req.body[field]).trim();
  }
  for (const field of ["discountValue", "minOrderAmount", "maxDiscount"]) {
    if (req.body[field] !== undefined) offer[field] = Number(req.body[field]);
  }
  if (req.body.validUntil !== undefined) {
    offer.validUntil = req.body.validUntil ? new Date(req.body.validUntil) : undefined;
  }
  if (req.body.isActive !== undefined) offer.isActive = Boolean(req.body.isActive);

  await offer.save();
  sendSuccess(res, "Offer updated", { offer });
});

export const deleteOffer = asyncHandler(async (req, res) => {
  const offer = await Offer.findByIdAndDelete(req.params.id);
  if (!offer) throw new AppError("Offer not found", 404);
  sendSuccess(res, "Offer deleted");
});
