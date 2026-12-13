import { SiteContent } from "../models/SiteContent.js";
import { MenuItem } from "../models/MenuItem.js";
import { Category } from "../models/Category.js";
import { Table } from "../models/Table.js";
import { Settings } from "../models/Settings.js";
import { Offer } from "../models/Offer.js";
import { galleryImages } from "../data/gallery.js";
import { menuItems, categories } from "../data/menu.js";
import { photographyNote, restaurant } from "../data/restaurant.js";
import { testimonials } from "../data/testimonials.js";

const defaultTables = [
  {
    tableCode: "T1",
    name: "Window Alcove · Table 1",
    tableTypeId: "two_seater",
    capacity: 2,
    price: 1100,
    zone: "Window",
    description: "Intimate candlelit table beside the tall dining-room windows.",
  },
  {
    tableCode: "T2",
    name: "Velvet Corner · Table 2",
    tableTypeId: "two_seater",
    capacity: 2,
    price: 1100,
    zone: "Main Dining",
    description: "Quiet two-top tucked into a curved banquette.",
  },
  {
    tableCode: "T3",
    name: "Garden Banquette · Table 3",
    tableTypeId: "three_seater",
    capacity: 3,
    price: 1600,
    zone: "Garden Terrace",
    description: "Warm timber table overlooking the lantern-lit courtyard.",
  },
  {
    tableCode: "T4",
    name: "Grand Dining · Table 4",
    tableTypeId: "four_seater",
    capacity: 4,
    price: 2100,
    zone: "Main Dining",
    description: "Our signature linen-draped table in the heart of the room.",
  },
  {
    tableCode: "T5",
    name: "Sommelier Gallery · Table 5",
    tableTypeId: "four_seater",
    capacity: 4,
    price: 2100,
    zone: "Wine Gallery",
    description: "Positioned near the glass cellar with warm brass lighting.",
  },
  {
    tableCode: "T6",
    name: "Chef's Salon · Table 6",
    tableTypeId: "six_seater",
    capacity: 6,
    price: 3100,
    zone: "Private Salon",
    description: "Spacious table designed for celebrations and tasting menus.",
  },
  {
    tableCode: "T7",
    name: "Private Dining Suite · Table 7",
    tableTypeId: "eight_seater",
    capacity: 8,
    price: 4200,
    zone: "Private Salon",
    description: "Semi-private suite for family dinners and milestone evenings.",
  },
];

const defaultOffers = [
  {
    title: "Welcome Tasting Privilege",
    subtitle: "10% off online orders above ₹1,500",
    description: "Enjoy 10% savings (up to ₹400) on all online takeaway and delivery orders over ₹1,500 when you apply code LUMIERE10 at checkout.",
    code: "LUMIERE10",
    discountType: "percent",
    discountValue: 10,
    minOrderAmount: 1500,
    maxDiscount: 400,
    badge: "Online Orders",
    isActive: true,
  },
  {
    title: "Evening Feast Privilege",
    subtitle: "Flat ₹350 off curated family orders",
    description: "Order ₹2,500 or more from our signature mains, Italian, and Indian collections and save a flat ₹350 with code FEAST350.",
    code: "FEAST350",
    discountType: "flat",
    discountValue: 350,
    minOrderAmount: 2500,
    maxDiscount: 350,
    badge: "Limited Time",
    isActive: true,
  },
  {
    title: "Chef's Sommelier Table Experience",
    subtitle: "Complimentary artisanal dessert pairing",
    description: "Reserve the Chef's Salon or Private Dining Suite for 4+ guests and receive a complimentary seasonal dessert flight curated by our pastry kitchen.",
    code: "CHEFSTABLE",
    discountType: "experience",
    discountValue: 0,
    minOrderAmount: 0,
    maxDiscount: 0,
    badge: "Dine-In Exclusive",
    isActive: true,
  },
];

export async function seedSiteContent() {
  const contentResult = await SiteContent.updateOne(
    { key: "primary" },
    {
      $setOnInsert: {
        restaurant,
        galleryImages,
        testimonials,
        categories,
        photographyNote,
      },
    },
    { upsert: true }
  );

  const menuResult = await MenuItem.bulkWrite(
    menuItems.map((item) => ({
      updateOne: {
        filter: { slug: item.slug },
        update: {
          $setOnInsert: {
            ...item,
            isAvailable: true,
            isFeatured: item.badge === "Chef's Special",
            isPopular: item.badge === "Popular",
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );

  await Category.bulkWrite(
    categories.map((cat, index) => ({
      updateOne: {
        filter: { slug: cat.id },
        update: {
          $setOnInsert: {
            slug: cat.id,
            label: cat.label,
            description: `${cat.label} curated by the LUMIÈRE kitchen.`,
            displayOrder: index + 1,
            isActive: true,
          },
        },
        upsert: true,
      },
    })),
    { ordered: false }
  );

  await Table.bulkWrite(
    defaultTables.map((table) => ({
      updateOne: {
        filter: { tableCode: table.tableCode },
        update: { $setOnInsert: table },
        upsert: true,
      },
    })),
    { ordered: false }
  );

  await Settings.updateOne(
    { key: "primary" },
    {
      $setOnInsert: {
        key: "primary",
        restaurantName: restaurant.name,
        tagline: restaurant.tagline,
        phoneDisplay: restaurant.phoneDisplay,
        email: restaurant.email,
        addressLines: restaurant.address?.lines || [],
        hoursNote: restaurant.hoursNote,
        openingTime: "11:00",
        closingTime: "22:00",
        slotIntervalMinutes: 30,
        taxPercent: Number(process.env.TAX_PERCENT) || 5,
        deliveryFee: 0,
        freeDeliveryThreshold: 1000,
        acceptReservations: true,
        acceptOnlineOrders: true,
        currency: "INR",
        announcement: "",
      },
    },
    { upsert: true }
  );

  await Offer.bulkWrite(
    defaultOffers.map((offer) => ({
      updateOne: {
        filter: { code: offer.code },
        update: { $setOnInsert: offer },
        upsert: true,
      },
    })),
    { ordered: false }
  );

  return {
    contentInserted: contentResult.upsertedCount === 1,
    menuInserted: menuResult.upsertedCount,
  };
}
