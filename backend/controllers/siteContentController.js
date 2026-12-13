import { SiteContent } from "../models/SiteContent.js";
import { MenuItem } from "../models/MenuItem.js";
import { Category } from "../models/Category.js";
import { Settings } from "../models/Settings.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { MENU_CATEGORIES } from "../utils/constants.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireText(value, field, max = 500) {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new AppError(`${field} must be a non-empty string of at most ${max} characters`, 400);
  }
}

function requireTextArray(value, field, maxItems, maxLength) {
  if (!Array.isArray(value) || value.length > maxItems) throw new AppError(`${field} must be an array`, 400);
  value.forEach((entry, index) => requireText(entry, `${field}[${index}]`, maxLength));
}

function requireSafeUrl(value, field, { allowLocal = false, allowEmpty = false } = {}) {
  if (allowEmpty && value === "") return;
  let valid = false;
  if (typeof value === "string" && allowLocal && /^\/images\/[A-Za-z0-9._/-]+$/.test(value) && !value.includes("..")) {
    valid = true;
  } else if (typeof value === "string") {
    try {
      const url = new URL(value);
      valid = url.protocol === "https:" && Boolean(url.hostname);
    } catch {
      valid = false;
    }
  }
  if (!valid) throw new AppError(`${field} must be an HTTPS URL${allowLocal ? " or local image path" : ""}`, 400);
}

function validateSiteContent(input) {
  if (!isRecord(input) || !isRecord(input.restaurant)) throw new AppError("Restaurant content is required", 400);
  const { restaurant, galleryImages, testimonials, categories, photographyNote } = input;

  for (const [field, max] of [
    ["name", 100], ["tagline", 100], ["establishedLabel", 120], ["summary", 1000],
    ["aboutLead", 2000], ["phoneDisplay", 40], ["phoneHref", 50], ["email", 120],
    ["hoursNote", 300],
  ]) {
    requireText(restaurant[field], `restaurant.${field}`, max);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(restaurant.email)) {
    throw new AppError("restaurant.email must be a valid email address", 400);
  }
  if (!/^tel:\+?[0-9(). -]+$/.test(restaurant.phoneHref)) {
    throw new AppError("restaurant.phoneHref must be a telephone link", 400);
  }
  requireTextArray(restaurant.aboutMore, "restaurant.aboutMore", 20, 2000);
  if (!Array.isArray(restaurant.philosophy) || restaurant.philosophy.length > 20) {
    throw new AppError("restaurant.philosophy must be an array", 400);
  }
  restaurant.philosophy.forEach((item, index) => {
    if (!isRecord(item)) throw new AppError(`restaurant.philosophy[${index}] is invalid`, 400);
    requireText(item.title, `restaurant.philosophy[${index}].title`, 120);
    requireText(item.text, `restaurant.philosophy[${index}].text`, 1000);
  });
  if (!isRecord(restaurant.chef)) throw new AppError("restaurant.chef is required", 400);
  for (const field of ["name", "role", "note", "bio"]) requireText(restaurant.chef[field], `restaurant.chef.${field}`, 1000);
  if (!isRecord(restaurant.address)) throw new AppError("restaurant.address is required", 400);
  requireTextArray(restaurant.address.lines, "restaurant.address.lines", 8, 200);
  requireText(restaurant.address.note, "restaurant.address.note", 500);
  if (!Array.isArray(restaurant.hours) || restaurant.hours.length > 14) {
    throw new AppError("restaurant.hours must be an array", 400);
  }
  restaurant.hours.forEach((item, index) => {
    if (!isRecord(item)) throw new AppError(`restaurant.hours[${index}] is invalid`, 400);
    requireText(item.days, `restaurant.hours[${index}].days`, 100);
    requireText(item.time, `restaurant.hours[${index}].time`, 100);
  });
  if (!Array.isArray(restaurant.socials) || restaurant.socials.length > 10) {
    throw new AppError("restaurant.socials must be an array", 400);
  }
  restaurant.socials.forEach((item, index) => {
    if (!isRecord(item)) throw new AppError(`restaurant.socials[${index}] is invalid`, 400);
    requireText(item.id, `restaurant.socials[${index}].id`, 50);
    requireText(item.label, `restaurant.socials[${index}].label`, 80);
    requireSafeUrl(item.url, `restaurant.socials[${index}].url`, { allowEmpty: true });
  });
  if (!Array.isArray(restaurant.features) || restaurant.features.length > 20) {
    throw new AppError("restaurant.features must be an array", 400);
  }
  restaurant.features.forEach((item, index) => {
    if (!isRecord(item)) throw new AppError(`restaurant.features[${index}] is invalid`, 400);
    requireText(item.title, `restaurant.features[${index}].title`, 120);
    requireText(item.text, `restaurant.features[${index}].text`, 1000);
    requireText(item.icon, `restaurant.features[${index}].icon`, 50);
  });
  if (typeof restaurant.mapEmbedUrl !== "string" || restaurant.mapEmbedUrl.length > 1000) {
    throw new AppError("restaurant.mapEmbedUrl must be a string of at most 1000 characters", 400);
  }
  requireSafeUrl(restaurant.mapEmbedUrl, "restaurant.mapEmbedUrl", { allowEmpty: true });
  if (!Array.isArray(galleryImages) || galleryImages.length > 60) throw new AppError("galleryImages must be an array", 400);
  galleryImages.forEach((image, index) => {
    if (!isRecord(image)) throw new AppError(`galleryImages[${index}] is invalid`, 400);
    requireSafeUrl(image.src, `galleryImages[${index}].src`, { allowLocal: true });
    requireText(image.alt, `galleryImages[${index}].alt`, 300);
    requireText(image.caption, `galleryImages[${index}].caption`, 120);
    if (!["wide", "tall", "regular"].includes(image.span)) throw new AppError(`galleryImages[${index}].span is invalid`, 400);
  });
  if (!Array.isArray(testimonials) || testimonials.length > 60) throw new AppError("testimonials must be an array", 400);
  testimonials.forEach((item, index) => {
    if (!isRecord(item)) throw new AppError(`testimonials[${index}] is invalid`, 400);
    requireText(item.name, `testimonials[${index}].name`, 100);
    requireText(item.initials, `testimonials[${index}].initials`, 5);
    requireText(item.text, `testimonials[${index}].text`, 1000);
    if (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 5) {
      throw new AppError(`testimonials[${index}].rating must be between 1 and 5`, 400);
    }
  });
  if (!Array.isArray(categories) || categories.length !== MENU_CATEGORIES.length) {
    throw new AppError("All menu categories must be provided", 400);
  }
  const categoryIds = new Set();
  categories.forEach((category, index) => {
    if (!isRecord(category) || !MENU_CATEGORIES.includes(category.id) || categoryIds.has(category.id)) {
      throw new AppError(`categories[${index}] is invalid`, 400);
    }
    categoryIds.add(category.id);
    requireText(category.label, `categories[${index}].label`, 100);
  });
  requireText(photographyNote, "photographyNote", 1000);
}

export const getSiteContent = asyncHandler(async (_req, res) => {
  const [content, menuItems, activeCategories, settings] = await Promise.all([
    SiteContent.findOne({ key: "primary" }).lean(),
    MenuItem.find().sort({ createdAt: 1, _id: 1 }).lean(),
    Category.find({ isActive: true }).sort({ displayOrder: 1, label: 1 }).lean(),
    Settings.findOne({ key: "primary" }).lean(),
  ]);

  if (!content) throw new AppError("Site content has not been seeded", 503);

  const categoriesList = activeCategories.length
    ? activeCategories.map((cat) => ({ id: cat.slug, label: cat.label, description: cat.description }))
    : content.categories;

  sendSuccess(res, "Site content", {
    restaurant: content.restaurant,
    galleryImages: content.galleryImages,
    testimonials: content.testimonials,
    categories: categoriesList,
    photographyNote: content.photographyNote,
    menuItems,
    settings: settings || null,
  });
});

export const getAdminSiteContent = asyncHandler(async (_req, res) => {
  const content = await SiteContent.findOne({ key: "primary" }).lean();
  if (!content) throw new AppError("Site content has not been seeded", 503);
  sendSuccess(res, "Site content", { content });
});

export const updateSiteContent = asyncHandler(async (req, res) => {
  validateSiteContent(req.body);
  const content = await SiteContent.findOneAndUpdate(
    { key: "primary" },
    {
      $set: {
        restaurant: req.body.restaurant,
        galleryImages: req.body.galleryImages,
        testimonials: req.body.testimonials,
        categories: req.body.categories,
        photographyNote: req.body.photographyNote,
      },
    },
    { new: true, runValidators: true }
  );
  if (!content) throw new AppError("Site content has not been seeded", 503);
  sendSuccess(res, "Site content updated", { content });
});
