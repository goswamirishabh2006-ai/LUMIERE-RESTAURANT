import { Review } from "../models/Review.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";

const publicFields = "customerName rating review createdAt";

export const createReview = asyncHandler(async (req, res) => {
  const review = await Review.create({
    user: req.user._id,
    customerName: req.user.name,
    rating: Number(req.body.rating),
    review: req.body.review.trim(),
    isApproved: false,
  });
  sendSuccess(res, "Review submitted and waiting for approval", { review }, 201);
});

export const getApprovedReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = { isApproved: true };
  const [reviews, total] = await Promise.all([
    Review.find(filter).select(publicFields).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments(filter),
  ]);
  sendSuccess(res, "Approved reviews", { reviews, page, limit, total });
});

export const getMyReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = { user: req.user._id };
  const [reviews, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments(filter),
  ]);
  sendSuccess(res, "Your reviews", { reviews, page, limit, total });
});

export const getReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = req.role === "admin" ? {} : { isApproved: true };
  const query = Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit);
  if (req.role !== "admin") query.select(publicFields);
  const [reviews, total] = await Promise.all([query, Review.countDocuments(filter)]);
  sendSuccess(res, req.role === "admin" ? "Reviews" : "Approved reviews", { reviews, page, limit, total });
});

export const approveReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(req.params.id, { isApproved: true }, { new: true });
  if (!review) throw new AppError("Review not found", 404);
  sendSuccess(res, "Review approved", { review });
});

export const updateReviewStatus = asyncHandler(async (req, res) => {
  const isApproved = Boolean(req.body.isApproved);
  const review = await Review.findByIdAndUpdate(req.params.id, { isApproved }, { new: true });
  if (!review) throw new AppError("Review not found", 404);
  sendSuccess(res, isApproved ? "Review approved" : "Review hidden", { review });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) throw new AppError("Review not found", 404);
  sendSuccess(res, "Review deleted");
});
