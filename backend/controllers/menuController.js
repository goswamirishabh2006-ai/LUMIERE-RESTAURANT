import { deleteMenuImage, uploadMenuImage } from "../config/cloudinary.js";
import { Category } from "../models/Category.js";
import { MenuItem } from "../models/MenuItem.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";
import { slugify } from "../utils/slug.js";
import { MENU_CATEGORIES } from "../utils/constants.js";

function availabilityFilter(req) {
  if (req.query.includeUnavailable === "true") return {};
  return { isAvailable: true };
}

async function assertValidCategory(categorySlug) {
  const slug = String(categorySlug || "").trim().toLowerCase();
  if (MENU_CATEGORIES.includes(slug)) return slug;
  const exists = await Category.exists({ slug });
  if (!exists) throw new AppError("Choose a valid menu category", 400);
  return slug;
}

async function uniqueSlug(name, ignoreId) {
  const base = slugify(name);
  let slug = base;
  let suffix = 2;
  const filter = ignoreId ? { _id: { $ne: ignoreId } } : {};
  while (await MenuItem.exists({ ...filter, slug })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

async function imageFromRequest(req) {
  if (req.file) return uploadMenuImage(req.file.buffer);
  if (typeof req.body.image === "string" && req.body.image.trim()) {
    return { url: req.body.image.trim(), publicId: "" };
  }
  return null;
}

export const getMenu = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = { ...availabilityFilter(req) };
  if (req.query.category) filter.category = String(req.query.category).toLowerCase();
  if (req.query.q) {
    const term = String(req.query.q).slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: term, $options: "i" };
  }
  const [items, total] = await Promise.all([
    MenuItem.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    MenuItem.countDocuments(filter),
  ]);
  sendSuccess(res, "Menu", { items, page, limit, total });
});

export const getFeatured = asyncHandler(async (req, res) => {
  const items = await MenuItem.find({ ...availabilityFilter(req), isFeatured: true }).sort({ name: 1 });
  sendSuccess(res, "Featured dishes", { items });
});

export const getPopular = asyncHandler(async (req, res) => {
  const items = await MenuItem.find({ ...availabilityFilter(req), isPopular: true }).sort({ name: 1 });
  sendSuccess(res, "Popular dishes", { items });
});

export const getByCategory = asyncHandler(async (req, res) => {
  const category = String(req.params.category || "").toLowerCase();
  const known = MENU_CATEGORIES.includes(category) || await Category.exists({ slug: category });
  if (!known) throw new AppError("Unknown menu category", 404);
  const items = await MenuItem.find({ ...availabilityFilter(req), category }).sort({ name: 1 });
  sendSuccess(res, "Menu category", { category, items });
});

export const getMenuItem = asyncHandler(async (req, res) => {
  const item = /^[a-f\d]{24}$/i.test(req.params.id)
    ? await MenuItem.findOne({ _id: req.params.id })
    : await MenuItem.findOne({ slug: req.params.id.toLowerCase() });
  if (!item) throw new AppError("Menu item not found", 404);
  sendSuccess(res, "Menu item", { item });
});

export const createMenuItem = asyncHandler(async (req, res) => {
  const category = await assertValidCategory(req.body.category);
  const image = await imageFromRequest(req);
  const item = await MenuItem.create({
    name: req.body.name.trim(),
    slug: await uniqueSlug(req.body.name),
    description: req.body.description.trim(),
    summary: req.body.summary?.trim() || req.body.description.trim().slice(0, 300),
    alt: req.body.alt?.trim() || req.body.name.trim(),
    notes: Array.isArray(req.body.notes) ? req.body.notes.map((note) => note.trim()) : [],
    price: Number(req.body.price),
    category,
    image: image?.url || "",
    imagePublicId: image?.publicId || "",
    isAvailable: req.body.isAvailable !== undefined ? Boolean(req.body.isAvailable) : true,
    isFeatured: Boolean(req.body.isFeatured),
    isPopular: Boolean(req.body.isPopular),
  });
  sendSuccess(res, "Menu item created", { item }, 201);
});

export const updateMenuItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id).select("+imagePublicId");
  if (!item) throw new AppError("Menu item not found", 404);
  const previousPublicId = item.imagePublicId;

  if (req.body.name) {
    item.name = req.body.name.trim();
    item.slug = await uniqueSlug(req.body.name, item._id);
  }
  if (req.body.description) item.description = req.body.description.trim();
  if (req.body.summary !== undefined) item.summary = req.body.summary.trim();
  if (req.body.alt !== undefined) item.alt = req.body.alt.trim();
  if (req.body.notes !== undefined) item.notes = req.body.notes.map((note) => note.trim());
  if (req.body.price !== undefined) item.price = Number(req.body.price);
  if (req.body.category) item.category = await assertValidCategory(req.body.category);
  if (req.body.isAvailable !== undefined) item.isAvailable = Boolean(req.body.isAvailable);
  if (req.body.isFeatured !== undefined) item.isFeatured = Boolean(req.body.isFeatured);
  if (req.body.isPopular !== undefined) item.isPopular = Boolean(req.body.isPopular);

  const image = await imageFromRequest(req);
  if (image) {
    item.image = image.url;
    item.imagePublicId = image.publicId || "";
  }
  await item.save();
  if (image?.publicId && previousPublicId && previousPublicId !== image.publicId) {
    await deleteMenuImage(previousPublicId);
  }
  sendSuccess(res, "Menu item updated", { item });
});

export const deleteMenuItem = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.id).select("+imagePublicId");
  if (!item) throw new AppError("Menu item not found", 404);
  if (item.imagePublicId) await deleteMenuImage(item.imagePublicId);
  await item.deleteOne();
  sendSuccess(res, "Menu item deleted");
});
