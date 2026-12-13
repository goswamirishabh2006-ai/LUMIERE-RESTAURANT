import { Newsletter } from "../models/Newsletter.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";

export const subscribe = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const existing = await Newsletter.findOne({ email });
  if (existing?.isActive) throw new AppError("This email is already subscribed", 409);
  if (existing) {
    existing.isActive = true;
    existing.subscribedAt = new Date();
    await existing.save();
    return sendSuccess(res, "Subscription reactivated", { subscription: existing });
  }
  const subscription = await Newsletter.create({ email, isActive: true, subscribedAt: new Date() });
  sendSuccess(res, "Subscribed", { subscription }, 201);
});

export const listSubscribers = asyncHandler(async (_req, res) => {
  const subscribers = await Newsletter.find().sort({ subscribedAt: -1 }).limit(500);
  sendSuccess(res, "Newsletter subscribers", { subscribers, total: subscribers.length });
});
