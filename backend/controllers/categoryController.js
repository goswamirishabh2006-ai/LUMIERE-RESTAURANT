import { Category } from "../models/Category.js";
import { MenuItem } from "../models/MenuItem.js";
import { SiteContent } from "../models/SiteContent.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { slugify } from "../utils/slug.js";

async function syncSiteContentCategories() {
  const active = await Category.find({ isActive: true }).sort({ displayOrder: 1, label: 1 }).lean();
  if (!active.length) return;
  await SiteContent.updateOne(
    { key: "primary" },
    { $set: { categories: active.map(({ slug, label }) => ({ id: slug, label })) } }
  );
}

export const getCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ displayOrder: 1, label: 1 });
  sendSuccess(res, "Categories", { categories });
});

export const adminListCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find().sort({ displayOrder: 1, label: 1 });
  const counts = await MenuItem.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  const enriched = categories.map((cat) => ({
    ...cat.toObject(),
    itemCount: countMap[cat.slug] || 0,
  }));
  sendSuccess(res, "Categories", { categories: enriched });
});

export const createCategory = asyncHandler(async (req, res) => {
  const label = String(req.body.label || "").trim();
  const rawSlug = req.body.slug ? slugify(req.body.slug) : slugify(label);
  if (!rawSlug || rawSlug.length < 2) throw new AppError("Category slug must be at least 2 characters", 400);

  const existing = await Category.findOne({ slug: rawSlug });
  if (existing) throw new AppError("A category with this slug already exists", 409);

  const count = await Category.countDocuments();
  const category = await Category.create({
    slug: rawSlug,
    label,
    description: String(req.body.description || "").trim(),
    displayOrder: req.body.displayOrder !== undefined ? Number(req.body.displayOrder) : count + 1,
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
  });
  await syncSiteContentCategories();
  sendSuccess(res, "Category created", { category }, 201);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError("Category not found", 404);

  if (req.body.label !== undefined) category.label = String(req.body.label).trim();
  if (req.body.description !== undefined) category.description = String(req.body.description).trim();
  if (req.body.displayOrder !== undefined) category.displayOrder = Number(req.body.displayOrder);
  if (req.body.isActive !== undefined) category.isActive = Boolean(req.body.isActive);

  await category.save();
  await syncSiteContentCategories();
  sendSuccess(res, "Category updated", { category });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError("Category not found", 404);

  const itemCount = await MenuItem.countDocuments({ category: category.slug });
  if (itemCount > 0) {
    throw new AppError(
      `Cannot delete "${category.label}" while ${itemCount} menu item(s) belong to it. Reassign or delete those dishes first.`,
      409
    );
  }
  await category.deleteOne();
  await syncSiteContentCategories();
  sendSuccess(res, "Category deleted");
});
